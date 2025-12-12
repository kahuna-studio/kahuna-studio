extern crate anyhow;
extern crate cpal;

mod module_white_noise_module;
use module_white_noise_module::Module_WhiteNoise;

use anyhow::Result;
use cpal::{traits::{DeviceTrait, HostTrait, StreamTrait}, Sample, SizedSample, FromSample, BufferSize, StreamConfig, FrameCount};

fn main() -> Result<()> {
    let stream = setup_stream()?;
    stream.play()?;

    std::thread::sleep(std::time::Duration::from_secs(5));
    Ok(())
}

fn setup_stream() -> Result<cpal::Stream> {
    
    let max_buffer_size: usize = 2048;
    
    let host = cpal::default_host();
    let device = host
        .default_output_device()
        .ok_or_else(|| anyhow::Error::msg("No output device found"))?;
    println!("Using device: {}", device.name()?);

    let config = device.default_output_config()?;
    println!("Config: {:?}", config);

    let mut stream_config: StreamConfig = config.clone().into();
    stream_config.buffer_size = BufferSize::Fixed(max_buffer_size as FrameCount);
    
    match config.sample_format() {
        cpal::SampleFormat::F32 => build_stream::<f32>(&device, &stream_config, max_buffer_size),
        cpal::SampleFormat::I16 => build_stream::<i16>(&device, &stream_config, max_buffer_size),
        cpal::SampleFormat::U16 => build_stream::<u16>(&device, &stream_config, max_buffer_size),
        _ => Err(anyhow::Error::msg("Unsupported sample format")),
    }
}

fn build_stream<T>(
    device: &cpal::Device,
    config: &StreamConfig,
    max_buffer_size: usize,
) -> Result<cpal::Stream>
where
    T: SizedSample + FromSample<f32>,
{
    let num_channels = config.channels as usize;

    let mut white_noise = Module_WhiteNoise::new(max_buffer_size);
    let err_fn = |err| eprintln!("Stream error: {}", err);

    let stream = device.build_output_stream(
        config,
        move |output: &mut [T], _: &cpal::OutputCallbackInfo| {
            process(output, num_channels, &mut white_noise);
        },
        err_fn,
        None,
    )?;

    Ok(stream)
}

fn process<T>(
    output: &mut [T],
    num_channels: usize,
    white_noise: &mut Module_WhiteNoise,
)
where T: Sample + FromSample<f32>,
{
    let buffer_size = output.len() / num_channels;
    let mut tmp_buffer = vec![0.0f32; buffer_size];

    white_noise.process(buffer_size, &mut tmp_buffer);

    for (i, frame) in output.chunks_mut(num_channels).enumerate() {
        let value: T = T::from_sample(tmp_buffer[i]);
        for sample in frame.iter_mut() {
            *sample = value;
        }
    }
}
