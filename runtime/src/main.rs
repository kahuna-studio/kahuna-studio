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

    let args = prepare_memory(&memory, &mut store, &meta, &constants)?;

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
                    let buf_len = data.len() / 2;
                    println!("{}", buf_len);

                    // call WASM
                    process_fn
                        .call(&mut *store, (buf_len as i32, args[0], args[1], args[2], args[3]))
                        .expect("WASM process failed");

                    // read output
                    let mut temp = vec![0u8; buf_len * 4];
                    memory.read(&mut *store, args[3] as usize, &mut temp).unwrap();

                    for i in 0..buf_len {
                        let sample = f32::from_le_bytes(temp[i * 4..i * 4 + 4].try_into().unwrap());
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
        ptr += (BUFFER_SIZE * 4) as i32;
    }

    Ok(args)
}
