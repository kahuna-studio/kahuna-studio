//! Watches the selected inputs, with or without a running instrument, for the input indicators.
//!
//! No Tauri types in here, so everything can be tested without a window.

use crate::devices::SelectedDevices;
use crate::live::LiveEvent;
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use midir::{MidiInput, MidiInputConnection};
use serde::Serialize;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::thread;
use std::time::{Duration, Instant};

/// How often the input level is reported. MIDI is reported as soon as it arrives.
const LEVEL_INTERVAL: Duration = Duration::from_millis(50);
/// How often an input that is not open is tried again, e.g. a device that is plugged in later.
const RETRY_INTERVAL: Duration = Duration::from_secs(2);
/// Whether an open MIDI input port cannot be opened a second time, as with the Windows multimedia API.
const EXCLUSIVE_MIDI_PORTS: bool = cfg!(windows);

/// What arrived at the selected inputs since the previous report.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize)]
pub struct InputActivity {
    /// Peak level over all channels, 1 = full scale.
    pub audio_in: f32,
    pub midi_in: bool,
}

type Report = Box<dyn Fn(InputActivity) + Send>;

/// Holds the selected inputs open on a thread of its own.
pub struct InputMonitor {
    requests: Sender<Request>,
}

impl Default for InputMonitor {
    fn default() -> Self {
        let (requests, received) = mpsc::channel();
        let midi_activity = requests.clone();
        thread::spawn(move || Monitor::new(midi_activity).run(&received));
        Self { requests }
    }
}

impl InputMonitor {
    /// Watches the inputs of `devices` and reports their activity to `report`, replacing what was
    /// watched before.
    pub fn watch(&self, devices: SelectedDevices, report: impl Fn(InputActivity) + Send + 'static) {
        self.request(Request::Watch(devices, Box::new(report)));
    }

    /// Hands the MIDI input over to a running instrument where only one of both can have it open. The
    /// instrument then reports the MIDI activity.
    pub fn follow_run(&self, event: &LiveEvent) {
        if !EXCLUSIVE_MIDI_PORTS {
            return;
        }
        match event {
            // the last thing cargo says before the compiler starts the host, which opens the port
            LiveEvent::Output { line } if line.trim_start().starts_with("Finished ") => self.release_midi(),
            LiveEvent::Exited { .. } => self.request(Request::ResumeMidi),
            _ => {}
        }
    }

    /// Returns once the port is closed.
    fn release_midi(&self) {
        let (released, waiting) = mpsc::channel();
        self.request(Request::ReleaseMidi(released));
        // fails only if the monitor is gone, and the port with it
        let _ = waiting.recv();
    }

    fn request(&self, request: Request) {
        // the monitor thread lives as long as this sender
        let _ = self.requests.send(request);
    }
}

enum Request {
    Watch(SelectedDevices, Report),
    MidiReceived,
    ReleaseMidi(Sender<()>),
    ResumeMidi,
}

/// The state of the monitor thread, which alone opens and closes the devices.
struct Monitor {
    requests: Sender<Request>,
    devices: SelectedDevices,
    report: Option<Report>,
    audio: Option<AudioInput>,
    midi: Option<(String, MidiInputConnection<()>)>,
    midi_released: bool,
    reported: InputActivity,
}

impl Monitor {
    fn new(requests: Sender<Request>) -> Self {
        Self {
            requests,
            devices: SelectedDevices::default(),
            report: None,
            audio: None,
            midi: None,
            midi_released: false,
            reported: InputActivity::default(),
        }
    }

    fn run(mut self, received: &Receiver<Request>) {
        let mut next_level = Instant::now() + LEVEL_INTERVAL;
        let mut next_retry = Instant::now() + RETRY_INTERVAL;
        loop {
            match received.recv_timeout(next_level.saturating_duration_since(Instant::now())) {
                Ok(request) => self.handle(request),
                Err(RecvTimeoutError::Disconnected) => return,
                Err(RecvTimeoutError::Timeout) => {}
            }
            if Instant::now() >= next_level {
                self.report_level();
                next_level = Instant::now() + LEVEL_INTERVAL;
            }
            if Instant::now() >= next_retry {
                self.reconnect();
                next_retry = Instant::now() + RETRY_INTERVAL;
            }
        }
    }

    fn handle(&mut self, request: Request) {
        match request {
            Request::Watch(devices, report) => self.watch(devices, report),
            Request::MidiReceived => self.send(InputActivity { midi_in: true, ..self.reported }),
            Request::ReleaseMidi(released) => {
                self.midi_released = true;
                self.midi = None;
                let _ = released.send(());
            }
            Request::ResumeMidi => {
                self.midi_released = false;
                self.reconnect();
            }
        }
    }

    fn watch(&mut self, devices: SelectedDevices, report: Report) {
        if self.report.is_none() || devices.audio_input != self.devices.audio_input {
            self.audio = None;
        }
        if devices.midi_input != self.devices.midi_input {
            self.midi = None;
        }
        self.devices = devices;
        self.report = Some(report);
        self.reconnect();
    }

    /// Opens what is selected and not open, and closes what has been lost.
    fn reconnect(&mut self) {
        if self.report.is_none() {
            return;
        }
        if self.audio.as_ref().is_none_or(AudioInput::is_lost) {
            self.audio = None;
            // no input, no indication: what is wrong with a device is told when the instrument runs
            self.audio = AudioInput::open(self.devices.audio_input.as_deref());
        }
        self.reconnect_midi();
    }

    fn reconnect_midi(&mut self) {
        let Some(wanted) = self.devices.midi_input.clone().filter(|_| !self.midi_released) else {
            self.midi = None;
            return;
        };
        let still_there = self.midi.as_ref().is_some_and(|(name, _)| midi_port_exists(name));
        if !still_there {
            self.midi = None;
            let requests = self.requests.clone();
            self.midi = connect_midi(&wanted, move || {
                let _ = requests.send(Request::MidiReceived);
            })
            .map(|connection| (wanted, connection));
        }
    }

    /// Silence is reported once, when it begins.
    fn report_level(&mut self) {
        let level = self.audio.as_ref().map_or(0.0, AudioInput::take_peak);
        if level > 0.0 || self.reported.audio_in > 0.0 {
            self.send(InputActivity { audio_in: level, midi_in: false });
        }
    }

    fn send(&mut self, activity: InputActivity) {
        self.reported = InputActivity { midi_in: false, ..activity };
        if let Some(report) = &self.report {
            report(activity);
        }
    }
}

/// An open audio input, of which only the level is kept.
struct AudioInput {
    _stream: cpal::Stream,
    /// The bits of a non-negative `f32`, which are ordered like the numbers.
    peak: Arc<AtomicU32>,
    lost: Arc<AtomicBool>,
}

impl AudioInput {
    /// The device with this name, or the system default; `None` if it cannot be opened.
    fn open(requested: Option<&str>) -> Option<Self> {
        let device = find_audio_input(requested)?;
        let supported = device.default_input_config().ok()?;
        let peak = Arc::new(AtomicU32::new(0));
        let lost = Arc::new(AtomicBool::new(false));
        let format = supported.sample_format();
        let config = supported.config();
        let stream = match format {
            cpal::SampleFormat::F32 => listen::<f32>(&device, config, &peak, &lost),
            cpal::SampleFormat::I16 => listen::<i16>(&device, config, &peak, &lost),
            cpal::SampleFormat::I32 => listen::<i32>(&device, config, &peak, &lost),
            cpal::SampleFormat::U16 => listen::<u16>(&device, config, &peak, &lost),
            _ => None,
        }?;
        stream.play().ok()?;
        Some(Self { _stream: stream, peak, lost })
    }

    fn take_peak(&self) -> f32 {
        f32::from_bits(self.peak.swap(0, Ordering::Relaxed))
    }

    fn is_lost(&self) -> bool {
        self.lost.load(Ordering::Relaxed)
    }
}

fn listen<T>(
    device: &cpal::Device,
    config: cpal::StreamConfig,
    peak: &Arc<AtomicU32>,
    lost: &Arc<AtomicBool>,
) -> Option<cpal::Stream>
where
    T: cpal::SizedSample,
    f32: cpal::FromSample<T>,
{
    let peak = Arc::clone(peak);
    let lost = Arc::clone(lost);
    device
        .build_input_stream(
            config,
            move |samples: &[T], _: &cpal::InputCallbackInfo| {
                let loudest = peak_of(samples.iter().map(|&sample| <f32 as cpal::FromSample<T>>::from_sample_(sample)));
                peak.fetch_max(loudest.to_bits(), Ordering::Relaxed);
            },
            move |error| {
                if ends_stream(error.kind()) {
                    lost.store(true, Ordering::Relaxed);
                }
            },
            None,
        )
        .ok()
}

/// The largest magnitude, finite also for a signal that is not. `NaN` samples are ignored.
fn peak_of(samples: impl Iterator<Item = f32>) -> f32 {
    samples.map(f32::abs).fold(0.0, f32::max).min(f32::MAX)
}

fn ends_stream(error: cpal::ErrorKind) -> bool {
    use cpal::ErrorKind::{DeviceChanged, RealtimeDenied, Xrun};
    !matches!(error, DeviceChanged | RealtimeDenied | Xrun)
}

/* Devices are found by the names `kahuna-runtime` lists, which the settings hold. */
fn find_audio_input(requested: Option<&str>) -> Option<cpal::Device> {
    let host = cpal::default_host();
    let Some(wanted) = requested else {
        return host.default_input_device();
    };
    host.input_devices()
        .ok()?
        .find(|device| device.description().is_ok_and(|description| description.name() == wanted))
}

/// Calls `received` for every channel message at the port with this name.
fn connect_midi(wanted: &str, mut received: impl FnMut() + Send + 'static) -> Option<MidiInputConnection<()>> {
    let client = midi_client()?;
    let port = client.ports().into_iter().find(|port| client.port_name(port).is_ok_and(|name| name == wanted))?;
    let on_message = move |_: u64, message: &[u8], _: &mut ()| {
        if is_channel_message(message) {
            received();
        }
    };
    client.connect(&port, "kahuna_studio_monitor", on_message, ()).ok()
}

fn midi_port_exists(wanted: &str) -> bool {
    midi_client()
        .is_some_and(|client| client.ports().iter().any(|port| client.port_name(port).is_ok_and(|name| name == wanted)))
}

fn midi_client() -> Option<MidiInput> {
    MidiInput::new("kahuna-studio").ok()
}

/// Notes, controllers and the like. System messages such as clock or active sensing arrive all the
/// time without anybody playing.
fn is_channel_message(message: &[u8]) -> bool {
    message.first().is_some_and(|status| (0x80..0xF0).contains(status))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn notes_and_controllers_are_activity_but_system_messages_are_not() {
        assert!(is_channel_message(&[0x90, 60, 100]));
        assert!(is_channel_message(&[0xB3, 1, 64]));
        assert!(!is_channel_message(&[0xF8]));
        assert!(!is_channel_message(&[0xFE]));
        assert!(!is_channel_message(&[]));
    }

    #[test]
    fn the_peak_is_the_largest_magnitude_and_finite() {
        assert_eq!(peak_of([0.2, -0.8, f32::NAN].into_iter()), 0.8);
        assert_eq!(peak_of([f32::NEG_INFINITY].into_iter()), f32::MAX);
    }

    #[test]
    fn a_glitch_does_not_end_the_stream() {
        assert!(!ends_stream(cpal::ErrorKind::Xrun));
        assert!(ends_stream(cpal::ErrorKind::DeviceNotAvailable));
    }

    #[test]
    fn midi_activity_is_reported_at_once() {
        let (reports, received) = mpsc::channel();
        let monitor = InputMonitor::default();
        // a port that does not exist, so that no device of this machine takes part
        let devices = SelectedDevices {
            audio_input: Some("no such device".into()),
            midi_input: Some("no such port".into()),
            ..SelectedDevices::default()
        };
        monitor.watch(devices, move |activity| {
            let _ = reports.send(activity);
        });

        monitor.request(Request::MidiReceived);

        assert_eq!(received.recv_timeout(Duration::from_secs(5)), Ok(InputActivity { audio_in: 0.0, midi_in: true }));
    }
}
