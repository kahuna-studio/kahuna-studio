mod module_metadata;

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{BufferSize, DefaultStreamConfigError, Device, SampleRate, StreamConfig};
use std::collections::HashMap;
use std::{fs, sync::{Arc, Mutex}, thread};
use wasmi::errors::LinkerError;
use wasmi::{Caller, Engine, Extern, Linker, Memory, Module, Store};
use crate::module_metadata::{DefaultValue, ModuleMetadata};

const BUFFER_SIZE: i32 = 512;

fn main() -> anyhow::Result<()> {

    let (device, sample_rate, config) = setup_cpal()?;

    dbg!(&sample_rate);
    dbg!(&config);

    let (engine, mut store, linker) = setup_wasm_engine()?;

    let base_path = "/data/making-music/kahuna/runtime/src/modules/";
    let module_name = "sine_oscillator";

    let meta_file_path = format!("{}{}/module.json", base_path, module_name);
    let json = fs::read_to_string(meta_file_path)?;
    let meta: ModuleMetadata = serde_json::from_str(&json)?;
    //dbg!(&meta);

    // instantiate module
    let wasm_file_path = format!("{}{}/{}.wasm", base_path, module_name, module_name);
    let wasm_bytes = fs::read(wasm_file_path)?;
    let module = Module::new(&engine, &wasm_bytes)?;
    let instance = linker.instantiate(&mut store, &module)?.start(&mut store)?;

    // get exported memory
    let memory = instance
        .get_export(&store, "memory")
        .and_then(Extern::into_memory)
        .expect("WASM memory not found");

    let constants = HashMap::from([
        ("SAMPLE_RATE".to_string(), sample_rate as i32),
    ]);

    //let args = prepare_memory(&memory, &mut store, &meta, &constants)?;

    // get process function
    let process_fn = instance
        .get_typed_func::<(i32, i32, i32, i32, i32), ()>(&store, "process")?;

    let shared_instance = Arc::new(Mutex::new((store, memory, process_fn)));

    let mut mem = vec![0u8; 65536];
    let args = prepare_memory_for_slice(&mut mem, &meta, &constants)?;
    let shared_instance = Arc::clone(&shared_instance);
    
    // --- Audio thread ---
    let stream = device.build_output_stream(
        &config,
        {
            let mut temp_bytes = vec![0u8; BUFFER_SIZE as usize * 4]; // max needed size in bytes
            move |data: &mut [f32], _| {
                if let Ok(mut guard) = shared_instance.lock() {
                    let (ref mut store, ref memory, ref process_fn) = *guard;
                    let buf_len = data.len() / 2;

                    let start = std::time::Instant::now();
                    // call WASM
                    process(&mut mem, buf_len as i32, args[0], args[1], args[2], args[3]);
/*

                    process_fn
                        .call(&mut *store, (buf_len as i32, args[0], args[1], args[2], args[3]))
                        .expect("WASM process failed");
*/
                    let took = start.elapsed();
                    if took.as_micros() > 100 { // threshold example
                        eprintln!("WASM process took {:?}", took);
                    }
/*
                    // read output
                    let byte_count = buf_len * 4;
                    memory.read(&mut *store, args[3] as usize, &mut temp_bytes[0..byte_count]).unwrap();
*/
                    for i in 0..buf_len {
                        let start = (args[3] as usize + i * 4) as usize;
                        let sample_bytes: [u8; 4] = mem[start..start + 4].try_into().unwrap();
                        let sample: f32 = f32::from_le_bytes(sample_bytes);

                        // write to stereo output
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

fn setup_wasm_engine() -> Result<(Engine, Store<()>, Linker<()>), LinkerError> {

    let engine = Engine::default();
    let store = Store::new(&engine, ());
    let mut linker = Linker::new(&engine);

    linker.func_wrap("env", "sin", |_: Caller<'_, ()>, x: f32| -> f32 {
        x.sin()
    })?;
    Ok((engine, store, linker))
}

fn setup_cpal() -> Result<(Device, u32, StreamConfig), DefaultStreamConfigError> {
    let host = cpal::default_host();
    let device = host.default_output_device().expect("No output device");
    let default_config = device.default_output_config()?;
    let sample_rate = default_config.sample_rate().0;
    let config = StreamConfig {
        channels: 2,
        sample_rate: SampleRate(sample_rate),
        buffer_size: BufferSize::Fixed(BUFFER_SIZE as u32),
    };
    Ok((device, sample_rate, config))
}

fn prepare_memory(
    memory: &Memory,
    store: &mut Store<()>,
    meta: &ModuleMetadata,
    constants_values: &HashMap<String, i32>,
) -> anyhow::Result<Vec<i32>> {
    let mut ptr: i32 = 0;
    let mut args: Vec<i32> = Vec::new();

    // --- Calculate total memory needed ---
    let mut total_bytes = 0u64;

    // Constants
    total_bytes += (meta.required_constants.len() * 4) as u64;

    // Inputs
    total_bytes += (meta.inputs.len() * 4) as u64;

    // State
    total_bytes += (meta.state.len() * 4) as u64;

    // Outputs
    total_bytes += (meta.outputs.len() * 4 * BUFFER_SIZE as usize) as u64;

    // --- Grow memory first ---
    let total_pages = (total_bytes + 0xFFFF) / 0x10000;
    memory.grow(&mut *store, total_pages)?;

    // --- Write constants ---
    for c in &meta.required_constants {
        let value = constants_values
            .get(c)
            .ok_or_else(|| anyhow::anyhow!("Missing value for constant {}", c))?;
        memory.write(&mut *store, ptr as usize, &value.to_le_bytes())?;
        args.push(ptr);
        ptr += 4;
    }

    // --- Write inputs ---
    for input in &meta.inputs {
        let value = match &input.default {
            Some(DefaultValue::F32(v)) => *v,
            _ => anyhow::bail!("Only f32 default supported for now"),
        };
        memory.write(&mut *store, ptr as usize, &value.to_le_bytes())?;
        args.push(ptr);
        ptr += 4;
    }

    // --- Write state ---
    for s in &meta.state {
        let value = match &s.default {
            DefaultValue::F32(v) => *v,
            _ => anyhow::bail!("Only f32 state default supported for now"),
        };
        memory.write(&mut *store, ptr as usize, &value.to_le_bytes())?;
        args.push(ptr);
        ptr += 4;
    }

    // --- Reserve output buffers ---
    for _output in &meta.outputs {
        args.push(ptr);
        ptr += (BUFFER_SIZE * 4);
    }

    Ok(args)
}

pub fn process(
    memory: &mut [u8],
    buffer_size: i32,
    const_sample_rate_ptr: i32,
    input_frequency_ptr: i32,
    state_phase_ptr: i32,
    output_audio_out_ptr: i32,
) {

    // --- load parameters ---
    let sample_rate = i32::from_le_bytes(
        memory[const_sample_rate_ptr as usize..const_sample_rate_ptr as usize + 4]
            .try_into()
            .unwrap(),
    ) as f32;

    let frequency = f32::from_le_bytes(
        memory[input_frequency_ptr as usize..input_frequency_ptr as usize + 4]
            .try_into()
            .unwrap(),
    );

    let mut phase = f32::from_le_bytes(
        memory[state_phase_ptr as usize..state_phase_ptr as usize + 4]
            .try_into()
            .unwrap(),
    );

    // --- step = (2π * freq) / sr ---
    let step = 6.2831853_f32 * frequency / sample_rate;

    // --- init loop ---
    let mut i = 0;
    let mut out_pos = output_audio_out_ptr as usize;
    let mut sample: f32;

    while i < buffer_size {
        // sample = sin(phase)
        sample = phase.sin();

        // store sample
        memory[out_pos..out_pos + 4]
            .copy_from_slice(&sample.to_le_bytes());

        // increment phase
        phase += step;

        // wrap phase
        if phase > 6.2831853 {
            phase -= 6.2831853;
        }

        // increment
        out_pos += 4;
        i += 1;
    }

    // --- write back updated phase ---
    memory[state_phase_ptr as usize..state_phase_ptr as usize + 4]
        .copy_from_slice(&phase.to_le_bytes());
}

fn prepare_memory_for_slice(
    mem: &mut [u8],
    meta: &ModuleMetadata,
    constants_values: &HashMap<String, i32>,
) -> anyhow::Result<Vec<i32>> {
    let mut ptr: i32 = 0;
    let mut args: Vec<i32> = Vec::new();

    // --- Calculate needed size and check mem capacity (optional but helpful) ---
    let mut needed: usize = 0;
    needed += meta.required_constants.len() * 4;
    needed += meta.inputs.len() * 4;
    needed += meta.state.len() * 4;
    needed += meta.outputs.len() * 4 * BUFFER_SIZE as usize;

    if mem.len() < needed {
        anyhow::bail!("Provided mem slice too small: need {}, have {}", needed, mem.len());
    }

    // --- Constants ---
    for c in &meta.required_constants {
        let value = *constants_values
            .get(c)
            .ok_or_else(|| anyhow::anyhow!("Missing value for constant {}", c))?;
        let bytes = value.to_le_bytes();
        let off = ptr as usize;
        mem[off..off + 4].copy_from_slice(&bytes);
        args.push(ptr);
        ptr += 4;
    }

    // --- Inputs ---
    for input in &meta.inputs {
        let value = match &input.default {
            Some(DefaultValue::F32(v)) => *v,
            _ => anyhow::bail!("Only f32 default supported for now"),
        };
        let bytes = value.to_le_bytes();
        let off = ptr as usize;
        mem[off..off + 4].copy_from_slice(&bytes);
        args.push(ptr);
        ptr += 4;
    }

    // --- State ---
    for s in &meta.state {
        let value = match &s.default {
            DefaultValue::F32(v) => *v,
            _ => anyhow::bail!("Only f32 state default supported for now"),
        };
        let bytes = value.to_le_bytes();
        let off = ptr as usize;
        mem[off..off + 4].copy_from_slice(&bytes);
        args.push(ptr);
        ptr += 4;
    }

    // --- Outputs: reserve space, just return pointers ---
    for _output in &meta.outputs {
        args.push(ptr);
        ptr += (BUFFER_SIZE * 4) as i32;
    }

    Ok(args)
}

