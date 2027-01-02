//! `kahuna-compiler build` as a cancellable process: the instrument that is being exported.
//!
//! No Tauri types in here, so everything can be tested without a window.

use crate::compiler::Compiler;
use crate::install::{Destination, install};
use crate::process::{exit_reason, kill_process_tree, lines, separate_process_tree};
use kahuna_compiler::pipeline::GENERATED_DIR;
use serde::Serialize;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;

/// How long to wait for killed processes to be gone.
const KILL_TIMEOUT: Duration = Duration::from_secs(5);

/// What an export reports, in the order it happens. `Finished` or `Failed` is the last event.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ExportEvent {
    /// A line of the compiler: the progress of the build, warnings, errors and results.
    Output { line: String },
    /// All targets are built and put into their destinations as `files`.
    Finished { files: Vec<String> },
    Failed { reason: String },
}

/// The one export that runs at a time. Exports are numbered by the caller, so that a late `cancel`
/// cannot end a newer one.
#[derive(Default)]
pub struct Exports {
    current: Mutex<Option<(u64, ExportProcess)>>,
}

impl Exports {
    /// Cancels the current export, builds `instrument` and puts the results into `destinations`. Returns as
    /// soon as the compiler is started; everything else arrives in `on_event`.
    pub fn start(
        &self,
        export: u64,
        compiler: &Compiler,
        instrument: &Path,
        handle: &str,
        destinations: Vec<Destination>,
        on_event: impl Fn(ExportEvent) + Send + Sync + 'static,
    ) -> Result<(), String> {
        let mut current = self.lock();
        current.take();
        let targets: Vec<String> = destinations.iter().map(|destination| destination.target.clone()).collect();
        let command = compiler.build_command(instrument, &targets);
        let results = results_directory(instrument);
        let handle = handle.to_string();
        let install_results = move || install(&results, &handle, &destinations);
        let process = ExportProcess::spawn(command, install_results, on_event)
            .map_err(|error| compiler.cannot_run(&error))?;
        *current = Some((export, process));
        Ok(())
    }

    pub fn cancel(&self, export: u64) {
        let mut current = self.lock();
        if current.as_ref().is_some_and(|(current_export, _)| *current_export == export) {
            current.take();
        }
    }

    pub fn cancel_all(&self) {
        self.lock().take();
    }

    fn lock(&self) -> MutexGuard<'_, Option<(u64, ExportProcess)>> {
        self.current.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// Where the compiler puts what it has built of `instrument`.
fn results_directory(instrument: &Path) -> PathBuf {
    instrument.join(GENERATED_DIR).join("bin")
}

/// The compiler with the cargo it starts. Dropping it stops both.
struct ExportProcess {
    process_id: u32,
    /// Disconnects once the compiler has exited.
    compiling: Receiver<()>,
    /// Disconnects once the results are installed, too.
    ended: Receiver<()>,
}

impl ExportProcess {
    fn spawn(
        mut command: Command,
        install_results: impl FnOnce() -> Result<Vec<PathBuf>, String> + Send + 'static,
        on_event: impl Fn(ExportEvent) + Send + Sync + 'static,
    ) -> std::io::Result<Self> {
        command.stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
        separate_process_tree(&mut command);

        let child = command.spawn()?;
        let process_id = child.id();
        let (compiling_sender, compiling) = mpsc::channel();
        let (ended_sender, ended) = mpsc::channel();
        thread::spawn(move || {
            follow(child, compiling_sender, install_results, &on_event);
            drop(ended_sender);
        });
        Ok(Self { process_id, compiling, ended })
    }
}

impl Drop for ExportProcess {
    fn drop(&mut self) {
        // The id of an ended process may belong to another one by now.
        if !disconnects_within(&self.compiling, Duration::ZERO) {
            kill_process_tree(self.process_id);
        }
        // Also lets an installation finish before the next export starts.
        disconnects_within(&self.ended, KILL_TIMEOUT);
    }
}

fn disconnects_within(channel: &Receiver<()>, timeout: Duration) -> bool {
    channel.recv_timeout(timeout) == Err(RecvTimeoutError::Disconnected)
}

/// Reports the output of the compiler until it has exited, installs what it has built and reports how the
/// export ended.
fn follow(
    mut child: Child,
    compiling: Sender<()>,
    install_results: impl FnOnce() -> Result<Vec<PathBuf>, String>,
    on_event: &(impl Fn(ExportEvent) + Sync),
) {
    let stdout = child.stdout.take().expect("stdout is piped");
    let stderr = child.stderr.take().expect("stderr is piped");
    // Both at once, so that neither pipe fills up while the other one is read.
    let errors = thread::scope(|scope| {
        scope.spawn(|| report_lines(stdout, on_event));
        report_lines(stderr, on_event)
    });
    let status = child.wait();
    drop(compiling);

    let installed = match status {
        Ok(status) if status.success() => install_results(),
        status => Err(exit_reason(status, &errors)),
    };
    on_event(match installed {
        Ok(files) => {
            ExportEvent::Finished { files: files.iter().map(|file| file.to_string_lossy().into_owned()).collect() }
        }
        Err(reason) => ExportEvent::Failed { reason },
    });
}

/// Reports every line and returns them from the compiler's `Error: …` on.
fn report_lines(stream: impl Read, on_event: &impl Fn(ExportEvent)) -> Vec<String> {
    let mut error_lines = Vec::new();
    for line in lines(stream) {
        if line.starts_with("Error: ") || !error_lines.is_empty() {
            error_lines.push(line.clone());
        }
        on_event(ExportEvent::Output { line });
    }
    error_lines
}

#[cfg(all(test, unix))]
mod tests {
    use super::*;
    use crate::compiler::fake::FakeCompiler;

    #[test]
    fn an_export_reports_the_output_and_the_installed_files() {
        let directory = std::env::temp_dir().join(format!("kahuna-studio-export-files-{}", std::process::id()));
        let instrument = directory.join("instrument");
        let plugins = directory.join("plugins");
        std::fs::create_dir_all(results_directory(&instrument)).unwrap();
        std::fs::write(results_directory(&instrument).join("synth.clap"), "plugin").unwrap();
        let fake = FakeCompiler::new("export", r#"echo "$@"; echo compiling >&2"#);

        let events = events_of(&fake.compiler(), &instrument, vec![to("clap", &plugins)]);

        let output = |line: String| ExportEvent::Output { line };
        let arguments = format!("build {} --target clap", instrument.display());
        assert!(events.contains(&output(arguments)), "{events:?}");
        assert!(events.contains(&output("compiling".into())), "{events:?}");
        let installed = plugins.join("synth.clap").to_string_lossy().into_owned();
        assert_eq!(events.last(), Some(&ExportEvent::Finished { files: vec![installed] }));
        let _ = std::fs::remove_dir_all(&directory);
    }

    #[test]
    fn a_failed_export_gives_the_error_of_the_compiler() {
        let fake = FakeCompiler::new("export-failing", "echo compiling >&2; echo 'Error: no such unit' >&2; exit 1");

        let events = events_of(&fake.compiler(), Path::new("/instrument"), vec![to("clap", Path::new("/plugins"))]);

        assert_eq!(events.last(), Some(&ExportEvent::Failed { reason: "no such unit".into() }));
    }

    #[test]
    fn cancelling_stops_the_compiler_and_what_it_started() {
        let fake = FakeCompiler::new("export-cancel", "echo started; sleep 60");
        let (sender, events) = mpsc::channel();
        let exports = Exports::default();
        exports
            .start(1, &fake.compiler(), Path::new("/instrument"), "synth", vec![to("clap", Path::new("/plugins"))], move |event| {
                let _ = sender.send(event);
            })
            .unwrap();
        events.recv_timeout(Duration::from_secs(10)).unwrap();

        exports.cancel(1);

        // the channel closes only when every process holding the pipes is gone
        while events.recv_timeout(Duration::from_secs(10)).is_ok() {}
        assert_eq!(events.try_recv(), Err(mpsc::TryRecvError::Disconnected));
    }

    /// Needs a compiler with `build`: `KAHUNA_COMPILER=... cargo test -- --ignored`. It takes minutes.
    #[test]
    #[ignore = "builds with the Kahuna compiler"]
    fn the_compiler_exports_an_example() {
        let cache = std::env::temp_dir().join(format!("kahuna-studio-export-{}", std::process::id()));
        let instrument = PathBuf::from(crate::instruments::prepare_examples(&cache).unwrap().remove(0));
        let (sender, events) = mpsc::channel();
        let exports = Exports::default();
        let handle = crate::instruments::read_metadata(&instrument).unwrap().unwrap().handle;
        let installed = cache.join("installed");
        let destinations = ["clap", "vst3", "standalone"].map(|target| to(target, &installed)).to_vec();

        exports
            .start(1, &Compiler::from_environment(), &instrument, &handle, destinations, move |event| {
                let _ = sender.send(event);
            })
            .unwrap();
        let last = events.iter().last();

        assert!(matches!(last, Some(ExportEvent::Finished { .. })), "{last:?}");
        assert_eq!(installed.read_dir().unwrap().count(), 3);
        let _ = std::fs::remove_dir_all(&cache);
    }

    fn events_of(compiler: &Compiler, instrument: &Path, destinations: Vec<Destination>) -> Vec<ExportEvent> {
        let (sender, events) = mpsc::channel();
        let exports = Exports::default();
        exports
            .start(1, compiler, instrument, "synth", destinations, move |event| {
                let _ = sender.send(event);
            })
            .unwrap();
        events.iter().collect()
    }

    fn to(target: &str, directory: &Path) -> Destination {
        Destination { target: target.into(), directory: directory.into() }
    }
}
