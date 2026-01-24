extern crate anyhow;
extern crate cpal;
extern crate midir;

mod patch;
mod sine_osc_module;
mod reverb_module;
mod adsr_module;
mod multiply_module;

use anyhow::Result;
use cpal::{
    traits::{DeviceTrait, HostTrait, StreamTrait},
    SizedSample, FromSample, BufferSize, StreamConfig, FrameCount,
};
use midir::{MidiInput, Ignore};
use std::sync::{Arc, Mutex};

use crate::patch::Patch;

#[derive(Debug, Copy, Clone)]
pub struct MidiState {
    pub gate: f32,
    pub frequency: f32,
    pub velocity: f32,
    pub cc14: f32,
}

impl MidiState {
    pub fn new() -> Self {
        Self {
            gate: 0.0,
            frequency: 440.0,
            velocity: 0.0,
            cc14: 0.0,
        }
    }
}

fn main() -> Result<()> {

    let midi_state = Arc::new(Mutex::new(MidiState::new()));

    // Keep the variable to maintain the connection
    let midi_connection = setup_midi(midi_state.clone())?;

    let stream = setup_stream(midi_state)?;
    stream.play()?;

    loop {
        std::thread::park();
    }
}

fn setup_midi(midi_state: Arc<Mutex<MidiState>>) -> Result<midir::MidiInputConnection<()>> {

    let mut midi_in = MidiInput::new("midir-input")?;
    midi_in.ignore(Ignore::None);

    let ports = midi_in.ports();

    for (i, port) in (&ports).iter().enumerate() {
        println!("Found MIDI input port: {}: {}", i, midi_in.port_name(port)?);
    }

    let port = ports
      .get(1)
      .ok_or_else(|| anyhow::Error::msg("No MIDI input ports found"))?;


    let in_port_name = midi_in.port_name(port)?;
    println!("Using MIDI input: {}", in_port_name);
    
    let conn_id = midi_in.connect(
        port,
        "midir-read-input",
        move |_, message, _| {

            println!("{:?}", message);

            if message.len() < 3 {
                return;
            }

            let status = message[0] & 0xF0;
            let note = message[1];
            let velocity = message[2];

            let mut state = midi_state.lock().unwrap();

            match status {
                0x90 => { // Note On
                    if velocity > 0 {
                        state.gate = 1.0;
                        state.frequency = 440.0 * 2.0_f32.powf((note as f32 - 69.0) / 12.0);
                        state.velocity = velocity as f32 / 127.0;
                    } else {
                        state.gate = 0.0;
                    }
                }
                0x80 => { // Note Off
                    state.gate = 0.0;
                }
                0xB0 => { // Control Change
                    if note == 14 {
                        state.cc14 = velocity as f32 / 127.0;
                    }
                }
                _ => {}
            }
        },
        (),
    ).map_err(|e| anyhow::anyhow!(format!("midir connect error: {}", e)))?;

    Ok(conn_id)
}

fn setup_stream(midi_state: Arc<Mutex<MidiState>>) -> Result<cpal::Stream> {

    let max_buffer_size: usize = 2048;

    let host = cpal::default_host();
    let device = host
      .default_output_device()
      .ok_or_else(|| anyhow::Error::msg("No output device found"))?;

    let config = device.default_output_config()?;
    let mut stream_config: StreamConfig = config.clone().into();
    stream_config.buffer_size = BufferSize::Fixed(max_buffer_size as FrameCount);

    match config.sample_format() {
        cpal::SampleFormat::F32 => build_stream::<f32>(&device, &stream_config, max_buffer_size, midi_state),
        cpal::SampleFormat::I16 => build_stream::<i16>(&device, &stream_config, max_buffer_size, midi_state),
        cpal::SampleFormat::U16 => build_stream::<u16>(&device, &stream_config, max_buffer_size, midi_state),
        _ => Err(anyhow::Error::msg("Unsupported sample format")),
    }
}
fn build_stream<T>(
    device: &cpal::Device,
    config: &StreamConfig,
    max_buffer_size: usize,
    midi_state: Arc<Mutex<MidiState>>,
) -> Result<cpal::Stream>
where
  T: SizedSample + FromSample<f32>,
{
    let num_channels = config.channels as usize;
    let mut patch = Patch::new(max_buffer_size);

    let err_fn = |err| eprintln!("Stream error: {}", err);

    let stream = device.build_output_stream(
        config,
        move |output: &mut [T], _: &cpal::OutputCallbackInfo| {

            let buffer_size = output.len() / num_channels;

            let midi_state_copy = {
                let state = midi_state.lock().unwrap();
                state.clone()
            };

            let mut tmp_buffer = vec![0.0f32; buffer_size];
            patch.process(midi_state_copy, &mut tmp_buffer);

            for (i, frame) in output.chunks_mut(num_channels).enumerate() {
                let value: T = T::from_sample(tmp_buffer[i]);
                for sample in frame.iter_mut() {
                    *sample = value;
                }
            }
        },
        err_fn,
        None,
    )?;

    Ok(stream)
}

