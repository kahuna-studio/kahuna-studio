//! `kahuna-compiler live` as a long-running process: the instrument that is being played.
//!
//! No Tauri types in here, so everything can be tested without a window.

use crate::compiler::Compiler;
use crate::devices::SelectedDevices;
use serde::Serialize;
use serde_json::{Value, json};
use std::collections::VecDeque;
use std::hash::{DefaultHasher, Hash, Hasher};
use std::io::{BufRead, BufReader, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, ExitStatus, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;

/// How long a playing instrument gets to quit by itself before its processes are killed.
const QUIT_TIMEOUT: Duration = Duration::from_secs(2);
/// How long to wait for killed processes to be gone.
const KILL_TIMEOUT: Duration = Duration::from_secs(5);
/// How many of the last lines of stderr are searched for the reason of an exit.
const REMEMBERED_LINES: usize = 20;

/// What a run reports, in the order it happens. `Exited` is always the last event.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum LiveEvent {
    /// A line of stderr: the progress of the build, warnings, messages of the runtime.
    Output { line: String },
    /// The instrument is playing.
    Ready,
    /// The patch is playing.
    Applied,
    /// The patch was not accepted, one line per error.
    Rejected { error: String },
    /// Peak levels (1 = full scale) and MIDI activity at the devices since the previous one.
    Io { audio_in: f32, audio_out: f32, midi_in: bool, midi_out: bool },
    Exited { reason: String },
}

/// The one instrument that runs at a time. Runs are numbered by the caller, so that a late `stop`
/// cannot end a newer run.
#[derive(Default)]
pub struct LiveRuns {
    current: Mutex<Option<(u64, LiveProcess)>>,
}

impl LiveRuns {
    /// Stops the current run and starts the instrument on `devices`. Returns as soon as the compiler is started;
    /// everything else arrives in `on_event`.
    pub fn start(
        &self,
        run: u64,
        compiler: &Compiler,
        instrument: &Path,
        output_directory: &Path,
        devices: &SelectedDevices,
        on_event: impl Fn(LiveEvent) + Send + Sync + 'static,
    ) -> Result<(), String> {
        let mut current = self.lock();
        current.take();
        let command = compiler.live_command(instrument, output_directory, devices);
        let process = LiveProcess::spawn(command, on_event).map_err(|error| compiler.cannot_run(&error))?;
        *current = Some((run, process));
        Ok(())
    }

    /// Has the run `run` play `patch`, the text of a `patch.json`. The reply arrives as an event. Does
    /// nothing if the run is over.
    pub fn send_patch(&self, run: u64, patch: &str) -> Result<(), String> {
        let patch: Value = serde_json::from_str(patch).map_err(|error| format!("The patch is not JSON: {error}"))?;
        self.send(run, json!({ "type": "patch", "patch": patch }));
        Ok(())
    }

    /// Has the run `run` play its demo notes.
    pub fn play_demo(&self, run: u64) {
        self.send(run, json!({ "type": "demo" }));
    }

    pub fn stop(&self, run: u64) {
        let mut current = self.lock();
        if current.as_ref().is_some_and(|(current_run, _)| *current_run == run) {
            current.take();
        }
    }

    pub fn stop_all(&self) {
        self.lock().take();
    }

    fn send(&self, run: u64, request: Value) {
        if let Some((current_run, process)) = self.lock().as_ref()
            && *current_run == run
        {
            process.send(request.to_string());
        }
    }

    fn lock(&self) -> MutexGuard<'_, Option<(u64, LiveProcess)>> {
        self.current.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// Where the host of an instrument is built: one directory per instrument, so that only its first
/// build takes long, and nothing is written into the instrument.
pub fn output_directory(cache_directory: &Path, instrument: &Path) -> PathBuf {
    let mut hasher = DefaultHasher::new();
    instrument.hash(&mut hasher);
    cache_directory.join("live").join(format!("{:016x}", hasher.finish()))
}

/// The compiler with everything it starts (cargo while building, then the host). Dropping it stops
/// all of them.
struct LiveProcess {
    process_id: u32,
    /// The lines for the host's stdin, written by a thread of their own so that nobody waits for the host.
    requests: Option<Sender<String>>,
    playing: Arc<AtomicBool>,
    /// Disconnects once the compiler has exited and its output is read.
    ended: Receiver<()>,
}

impl LiveProcess {
    fn spawn(mut command: Command, on_event: impl Fn(LiveEvent) + Send + Sync + 'static) -> std::io::Result<Self> {
        command.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
        separate_process_tree(&mut command);

        let mut child = command.spawn()?;
        let process_id = child.id();
        let requests = child.stdin.take().map(write_lines);
        let playing = Arc::new(AtomicBool::new(false));
        let (ended_sender, ended) = mpsc::channel();

        let is_playing = Arc::clone(&playing);
        thread::spawn(move || {
            follow(child, &is_playing, Arc::new(on_event));
            drop(ended_sender);
        });
        Ok(Self { process_id, requests, playing, ended })
    }

    fn send(&self, request: String) {
        if let Some(requests) = &self.requests {
            // a host that is gone is reported by its exit
            let _ = requests.send(request);
        }
    }

    fn has_ended_within(&self, timeout: Duration) -> bool {
        self.ended.recv_timeout(timeout) == Err(RecvTimeoutError::Disconnected)
    }
}

impl Drop for LiveProcess {
    fn drop(&mut self) {
        // The host quits when its input ends. A build does not read it.
        drop(self.requests.take());
        let grace = if self.playing.load(Ordering::SeqCst) { QUIT_TIMEOUT } else { Duration::ZERO };
        if !self.has_ended_within(grace) {
            kill_process_tree(self.process_id);
            self.has_ended_within(KILL_TIMEOUT);
        }
    }
}

/// Writes what is sent to `stdin`, which is closed once the sender is dropped.
fn write_lines(mut stdin: ChildStdin) -> Sender<String> {
    let (sender, lines) = mpsc::channel::<String>();
    thread::spawn(move || {
        for line in lines {
            if writeln!(stdin, "{line}").and_then(|()| stdin.flush()).is_err() {
                break;
            }
        }
    });
    sender
}

/// Reports the output of the compiler until it has exited.
fn follow(mut child: Child, playing: &AtomicBool, on_event: Arc<impl Fn(LiveEvent) + Send + Sync + 'static>) {
    let stderr = child.stderr.take().expect("stderr is piped");
    let report_output = Arc::clone(&on_event);
    let errors = thread::spawn(move || {
        let mut last_lines = VecDeque::new();
        for line in lines(stderr) {
            last_lines.push_back(line.clone());
            if last_lines.len() > REMEMBERED_LINES {
                last_lines.pop_front();
            }
            report_output(LiveEvent::Output { line });
        }
        Vec::from(last_lines)
    });

    let stdout = child.stdout.take().expect("stdout is piped");
    for event in lines(stdout).filter_map(|line| reply_of(&line)) {
        if event == LiveEvent::Ready {
            playing.store(true, Ordering::SeqCst);
        }
        on_event(event);
    }

    let last_lines = errors.join().unwrap_or_default();
    let reason = exit_reason(child.wait(), &last_lines);
    on_event(LiveEvent::Exited { reason });
}

/// The lines of a stream, also those that are not UTF-8.
fn lines(stream: impl Read) -> impl Iterator<Item = String> {
    BufReader::new(stream)
        .split(b'\n')
        .map_while(Result::ok)
        .map(|line| String::from_utf8_lossy(&line).trim_end().to_string())
}

/// The event of a reply of the host (`docs/live.md` of the compiler).
fn reply_of(line: &str) -> Option<LiveEvent> {
    let reply: Value = serde_json::from_str(line).ok()?;
    match reply["type"].as_str()? {
        "ready" => Some(LiveEvent::Ready),
        "applied" => Some(LiveEvent::Applied),
        "rejected" => Some(LiveEvent::Rejected { error: reply["error"].as_str()?.to_string() }),
        "io" => io_of(&reply),
        _ => None,
    }
}

fn io_of(reply: &Value) -> Option<LiveEvent> {
    Some(LiveEvent::Io {
        audio_in: reply["audio_in"].as_f64()? as f32,
        audio_out: reply["audio_out"].as_f64()? as f32,
        midi_in: reply["midi_in"].as_bool()?,
        midi_out: reply["midi_out"].as_bool()?,
    })
}

/// The compiler's `Error: …`, which can continue over several lines, else how it exited.
fn exit_reason(status: std::io::Result<ExitStatus>, last_lines: &[String]) -> String {
    if let Some(start) = last_lines.iter().rposition(|line| line.starts_with("Error: ")) {
        return last_lines[start..].join("\n").trim_start_matches("Error: ").to_string();
    }
    match status {
        Ok(status) => format!("The Kahuna compiler stopped ({status})"),
        Err(error) => format!("Lost the Kahuna compiler: {error}"),
    }
}

/* Cargo and the host are children of the compiler, which killing it alone would leave running. */

#[cfg(unix)]
fn separate_process_tree(command: &mut Command) {
    use std::os::unix::process::CommandExt;
    command.process_group(0);
}

#[cfg(unix)]
fn kill_process_tree(process_id: u32) {
    // SAFETY: `kill` has no memory effects; a negative id names the process group made at the start.
    unsafe {
        libc::kill(-(process_id as libc::pid_t), libc::SIGKILL);
    }
}

#[cfg(windows)]
fn separate_process_tree(command: &mut Command) {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    command.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(windows)]
fn kill_process_tree(process_id: u32) {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    // nothing to do about a failure: the processes are gone already, or cannot be killed
    let _ = Command::new("taskkill")
        .args(["/T", "/F", "/PID", &process_id.to_string()])
        .creation_flags(CREATE_NO_WINDOW)
        .status();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_instrument_has_its_own_build_directory_in_the_cache() {
        let cache = Path::new("/cache");

        let first = output_directory(cache, Path::new("/instruments/first"));

        assert!(first.starts_with("/cache/live"));
        assert_eq!(first, output_directory(cache, Path::new("/instruments/first")));
        assert_ne!(first, output_directory(cache, Path::new("/instruments/second")));
    }

    #[test]
    fn a_compiler_that_is_not_there_is_named_with_the_variable_that_sets_it() {
        let compiler = Compiler::new("/nonexistent/kahuna-compiler");

        let error = LiveRuns::default()
            .start(1, &compiler, Path::new("/instrument"), Path::new("/output"), &SelectedDevices::default(), |_| {})
            .unwrap_err();

        assert!(error.contains("/nonexistent/kahuna-compiler") && error.contains("KAHUNA_COMPILER"), "{error}");
    }

    /// Needs a compiler with `live` and an audio output: `KAHUNA_COMPILER=... cargo test -- --ignored`.
    /// The first run takes minutes.
    #[test]
    #[ignore = "builds and plays with the Kahuna compiler"]
    fn the_compiler_plays_an_example() {
        let cache = std::env::temp_dir().join(format!("kahuna-studio-live-{}", std::process::id()));
        let instrument = PathBuf::from(crate::instruments::prepare_examples(&cache).unwrap().remove(0));
        let (sender, events) = mpsc::channel();
        let runs = LiveRuns::default();

        let output = output_directory(&cache, &instrument);
        runs.start(1, &Compiler::from_environment(), &instrument, &output, &SelectedDevices::default(), move |event| {
            let _ = sender.send(event);
        })
        .unwrap();
        let reply = || {
            events.iter().find(|event| matches!(event, LiveEvent::Applied | LiveEvent::Rejected { .. } | LiveEvent::Exited { .. }))
        };
        let applied = reply();
        runs.send_patch(1, &std::fs::read_to_string(instrument.join("patch.json")).unwrap()).unwrap();
        runs.play_demo(1);
        let changed = reply();
        runs.send_patch(1, r#"{"nodes":[{"id":"ghost_0","kind":"module","unit":"kahuna-std/ghost"}]}"#).unwrap();
        let rejected = reply();
        runs.stop(1);

        assert_eq!(applied, Some(LiveEvent::Applied));
        assert_eq!(changed, Some(LiveEvent::Applied));
        assert!(matches!(rejected, Some(LiveEvent::Rejected { .. })), "{rejected:?}");
        assert!(matches!(events.iter().last(), Some(LiveEvent::Exited { .. })));
        assert!(!instrument.join(".kahuna").exists());
        let _ = std::fs::remove_dir_all(&cache);
    }

    #[cfg(unix)]
    mod with_a_fake_compiler {
        use super::*;
        use crate::compiler::fake::FakeCompiler;

        const TIMEOUT: Duration = Duration::from_secs(10);

        #[test]
        fn reports_the_output_the_replies_and_the_exit() {
            let fake = FakeCompiler::new(
                "live",
                r#"echo "$@" >&2
                   echo '{"type":"ready","sample_rate":48000}'
                   echo '{"type":"rejected","error":"no such unit"}'
                   echo '{"type":"io","audio_in":0.0,"audio_out":0.5,"midi_in":true,"midi_out":false}'"#,
            );
            let (runs, events) = started(&fake);

            let events = until_exit(&events);
            runs.stop_all();

            assert!(events.contains(&LiveEvent::Output { line: "live /instrument --output-dir /output --audio-output=USB Audio --no-midi-input --no-midi-output".into() }));
            assert!(events.contains(&LiveEvent::Ready));
            assert!(events.contains(&LiveEvent::Rejected { error: "no such unit".into() }));
            assert!(events.contains(&LiveEvent::Io { audio_in: 0.0, audio_out: 0.5, midi_in: true, midi_out: false }));
        }

        #[test]
        fn a_failure_gives_the_error_of_the_compiler_as_the_reason() {
            let fake = FakeCompiler::new("live-failing", "echo Compiling >&2; echo 'Error: cargo build failed' >&2; exit 1");
            let (_runs, events) = started(&fake);

            let events = until_exit(&events);

            assert_eq!(events.last(), Some(&LiveEvent::Exited { reason: "cargo build failed".into() }));
        }

        #[test]
        fn stopping_a_playing_instrument_closes_its_input() {
            let fake = FakeCompiler::new(
                "live-playing",
                r#"echo '{"type":"ready","sample_rate":48000}'; cat >/dev/null; echo quit >&2"#,
            );
            let (runs, events) = started(&fake);
            assert_eq!(events.recv_timeout(TIMEOUT), Ok(LiveEvent::Ready));

            runs.stop(1);

            assert!(until_exit(&events).contains(&LiveEvent::Output { line: "quit".into() }));
        }

        #[test]
        fn stopping_a_build_ends_the_processes_the_compiler_started() {
            // the child holds the pipes open, so the exit is only reported once it is gone, too
            let fake = FakeCompiler::new("live-building", "echo building >&2; sleep 60 & wait");
            let (runs, events) = started(&fake);
            assert!(matches!(events.recv_timeout(TIMEOUT), Ok(LiveEvent::Output { .. })));

            runs.stop(1);

            assert!(matches!(until_exit(&events).last(), Some(LiveEvent::Exited { .. })));
        }

        #[test]
        fn requests_reach_the_host_in_order_one_per_line() {
            let fake = FakeCompiler::new(
                "live-requests",
                r#"echo '{"type":"ready","sample_rate":48000}'; while read -r line; do echo "$line" >&2; done"#,
            );
            let (runs, events) = started(&fake);
            assert_eq!(events.recv_timeout(TIMEOUT), Ok(LiveEvent::Ready));

            runs.send_patch(1, "{\n  \"nodes\": []\n}").unwrap();
            runs.play_demo(0);
            runs.play_demo(1);

            assert_eq!(
                events.recv_timeout(TIMEOUT),
                Ok(LiveEvent::Output { line: r#"{"patch":{"nodes":[]},"type":"patch"}"#.into() })
            );
            assert_eq!(events.recv_timeout(TIMEOUT), Ok(LiveEvent::Output { line: r#"{"type":"demo"}"#.into() }));
        }

        #[test]
        fn a_patch_that_is_no_json_is_not_sent() {
            assert!(LiveRuns::default().send_patch(1, "{").is_err());
        }

        #[test]
        fn a_late_stop_leaves_a_newer_run_alone() {
            let fake = FakeCompiler::new("live-newer", "echo building >&2; sleep 60");
            let (runs, events) = started(&fake);
            assert!(matches!(events.recv_timeout(TIMEOUT), Ok(LiveEvent::Output { .. })));

            runs.stop(0);

            assert_eq!(events.recv_timeout(Duration::from_millis(200)), Err(RecvTimeoutError::Timeout));
        }

        fn started(fake: &FakeCompiler) -> (LiveRuns, Receiver<LiveEvent>) {
            let (sender, events) = mpsc::channel();
            let runs = LiveRuns::default();
            let devices = SelectedDevices { audio_output: Some("USB Audio".into()), ..SelectedDevices::default() };
            runs.start(1, &fake.compiler(), Path::new("/instrument"), Path::new("/output"), &devices, move |event| {
                let _ = sender.send(event);
            })
            .unwrap();
            (runs, events)
        }

        fn until_exit(events: &Receiver<LiveEvent>) -> Vec<LiveEvent> {
            let mut received = Vec::new();
            while !matches!(received.last(), Some(LiveEvent::Exited { .. })) {
                received.push(events.recv_timeout(TIMEOUT).expect("the run does not end"));
            }
            received
        }
    }
}
