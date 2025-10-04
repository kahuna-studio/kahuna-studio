use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{BufferSize, SampleRate, StreamConfig};
use std::{fs, sync::{Arc, Mutex}, thread};
use wasmi::{Engine, Store, Linker, Module, Instance, Memory, TypedFunc, Extern, Caller, Func};

const BUFFER_SIZE: usize = 512;

fn main() -> anyhow::Result<()> {
    // --- CPAL setup ---
    let host = cpal::default_host();
    let device = host.default_output_device().expect("No output device");
    let default_config = device.default_output_config().unwrap();
    let sample_rate = default_config.sample_rate().0 as f32;
    let config = StreamConfig {
        channels: 2,
        sample_rate: SampleRate(sample_rate as u32),
        buffer_size: BufferSize::Fixed(BUFFER_SIZE as u32),
    };

    // --- WASM setup ---
    let engine = Engine::default();
    let wasm_bytes = fs::read("/data/making-music/kahuna/runtime/src/sine_oscillator.wasm")?;
    let module = Module::new(&engine, &wasm_bytes)?;
    let mut store = Store::new(&engine, ());
    let mut linker = Linker::new(&engine);

    // define a host function "sin" that WASM can call
    linker.func_wrap("env", "sin", |_: Caller<'_, ()>, x: f32| -> f32 {
        x.sin()
    })?;
    
    // instantiate module
    let instance = linker.instantiate(&mut store, &module)?.start(&mut store)?;

    // get exported memory
    let memory = instance
        .get_export(&store, "memory")
        .and_then(Extern::into_memory)
        .expect("WASM memory not found");

    // allocate memory layout
    let freq_ptr = 0i32;
    let phase_ptr = freq_ptr + 4;
    let sr_ptr = phase_ptr + 4;
    let out_ptr = sr_ptr + 4;
    let total_size = out_ptr as u64 + (BUFFER_SIZE * 4) as u64;

    memory.grow(&mut store, ((total_size + 0xFFFF) / 0x10000))?;

    // initialize values
    memory.write(&mut store, freq_ptr as usize, &440.0f32.to_le_bytes())?;
    memory.write(&mut store, phase_ptr as usize, &0.0f32.to_le_bytes())?;
    memory.write(&mut store, sr_ptr as usize, &sample_rate.to_le_bytes())?;

    // get process function
    let process_fn = instance
        .get_typed_func::<(i32, i32, i32, i32, i32), ()>(&store, "process")?;

    let shared_instance = Arc::new(Mutex::new((store, memory, process_fn)));

    // --- Audio thread ---
    let stream = device.build_output_stream(
        &config,
        {
            let shared_instance = Arc::clone(&shared_instance);
            move |data: &mut [f32], _| {
                if let Ok(mut guard) = shared_instance.lock() {
                    let (ref mut store, ref memory, ref process_fn) = *guard;
                    let buf_len = (data.len() / 2) as i32;

                    // call WASM
                    process_fn
                        .call(&mut *store, (buf_len, freq_ptr, phase_ptr, sr_ptr, out_ptr))
                        .expect("WASM process failed");

                    // read output
                    let mut temp = vec![0u8; (buf_len * 4) as usize];
                    memory.read(&mut *store, out_ptr as usize, &mut temp).unwrap();

                    for i in 0..buf_len as usize {
                        let sample =
                            f32::from_le_bytes(temp[i * 4..i * 4 + 4].try_into().unwrap());
                        data[i * 2] = sample;
                        data[i * 2 + 1] = sample;
                    }
                }
            }
        },
        |err| eprintln!("Stream error: {:?}", err),
        None,
    )?;

    stream.play()?;
    println!("Playing WASM sine wave…");

    loop {
        thread::park();
    }
}
