mod app_files;
mod compiler;
mod cpu;
mod devices;
mod export;
mod install;
mod instruments;
mod live;
mod monitor;
mod process;
mod toolchain;
mod updates;

use compiler::Compiler;
use cpu::CpuMonitor;
use devices::{DeviceLists, SelectedDevices};
use export::{ExportEvent, Exports};
use install::{Destination, PluginDirectories};
use instruments::{InstrumentDetails, InstrumentStatus, PatchFiles};
use live::{LiveEvent, LiveRuns};
use monitor::{InputActivity, InputMonitor};
use toolchain::Toolchains;

use std::{
    fs,
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Manager, RunEvent, State, WebviewWindow, command, ipc::Channel};
use tauri_plugin_dialog::DialogExt;

/// `--verify-installation <resources> <work directory>`: checks, without a window, that the bundled compiler can
/// build an instrument.
pub fn verify_installation(resources: &Path, work: &Path) -> Result<(), String> {
    toolchain::verify(resources, work)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(CpuMonitor::new())
        .manage(LiveRuns::default())
        .manage(Exports::default())
        .manage(InputMonitor::default())
        .manage(Toolchains::default())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            read_instrument,
            save_instrument,
            copy_instrument,
            move_instrument,
            list_examples,
            reset_example,
            read_patch,
            save_patch,
            read_app_file,
            write_app_file,
            cpu_load,
            list_devices,
            monitor_inputs,
            compiler_catalog,
            compiler_analyze,
            live_start,
            live_stop,
            live_patch,
            live_parameter,
            live_demo,
            export_start,
            export_cancel,
            reveal_export,
            default_plugin_directories,
            select_directory,
            get_directory_contents,
            get_file_contents,
            save_file_contents,
            create_directory,
            prepare_toolchain,
            open_devtools,
            updates::update_available,
            updates::install_update
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            // A build would go on without the Studio.
            if let RunEvent::Exit = event {
                app.state::<LiveRuns>().stop_all();
                app.state::<Exports>().cancel_all();
            }
        });

    #[command]
    async fn select_directory(app: AppHandle, start: Option<String>) -> Option<String> {
        let dialog = app.dialog().file();
        let dialog = match start.filter(|directory| !directory.is_empty()) {
            Some(directory) => dialog.set_directory(directory),
            None => dialog,
        };
        dialog.blocking_pick_folder()?.into_path().ok()?.to_str().map(String::from)
    }

    #[command]
    fn get_directory_contents(path: String, ignore_directories: Vec<String>) -> Vec<DirEntry> {
        read_dir_recursive(path, &ignore_directories)
    }

    #[command]
    fn get_file_contents(path: String) -> Option<String> {
        match fs::read_to_string(path) {
            Ok(content) => Some(content),
            Err(_) => None,
        }
    }

    #[command]
    pub fn save_file_contents(path: String, contents: String) -> Result<(), String> {
        match fs::write(path, contents) {
            Ok(()) => Ok(()),
            Err(e) => Err(e.to_string()),
        }
    }

    #[command]
    fn create_directory(path: String, name: String) -> Result<(), String> {
        let dir_path = Path::new(&path.as_str()).join(name.as_str());

        match fs::create_dir(dir_path) {
            Ok(()) => Ok(()),
            Err(e) => Err(e.to_string()),
        }
    }

    fn read_dir_recursive<P: AsRef<Path>>(path: P, ignore: &Vec<String>) -> Vec<DirEntry> {
        let mut entries = Vec::new();

        if let Ok(dir_entries) = fs::read_dir(path) {
            for entry in dir_entries.flatten() {
                let name = entry.file_name().to_string_lossy().to_string();
                let metadata = match entry.metadata() {
                    Ok(m) => m,
                    Err(_) => continue,
                };

                if metadata.is_dir() && ignore.contains(&name) {
                    continue;
                }

                let children = if metadata.is_dir() {
                    Some(read_dir_recursive(entry.path(), ignore))
                } else {
                    None
                };

                entries.push(DirEntry { name, children });
            }
        }

        entries
    }

    #[derive(serde::Serialize)]
    pub struct DirEntry {
        pub name: String,
        pub children: Option<Vec<DirEntry>>,
    }
}

/// What is stored at `path`: the metadata of the instrument, or why there is none.
#[command]
fn read_instrument(app: AppHandle, path: String) -> Result<InstrumentStatus, String> {
    let examples = instruments::examples_directory(&cache_directory(&app)?);
    Ok(instruments::read_instrument(Path::new(&path), &examples))
}

/// Writes `instrument.toml` into the instrument directory at `path`, creating the directory if needed.
#[command]
fn save_instrument(path: String, details: InstrumentDetails) -> Result<(), String> {
    instruments::save_instrument(Path::new(&path), details)
}

/// Copies the instrument directory `source` with all its files to the new directory `target` and
/// writes `details` into the copy.
#[command]
fn copy_instrument(source: String, target: String, details: InstrumentDetails) -> Result<(), String> {
    instruments::copy_instrument(Path::new(&source), Path::new(&target), details)
}

/// Moves the instrument directory `source` to the new directory `target` and writes `details`
/// into the moved instrument.
#[command]
fn move_instrument(source: String, target: String, details: InstrumentDetails) -> Result<(), String> {
    instruments::move_instrument(Path::new(&source), Path::new(&target), details)
}

/// Writes the example instruments into the cache directory and returns their directories.
#[command]
fn list_examples(app: AppHandle) -> Result<Vec<String>, String> {
    instruments::prepare_examples(&cache_directory(&app)?).map_err(|e| e.to_string())
}

/// Writes the example at `path` anew, dropping whatever was changed in it.
#[command]
fn reset_example(app: AppHandle, path: String) -> Result<(), String> {
    instruments::reset_example(&cache_directory(&app)?, Path::new(&path))
}

/// The texts of the patch and layout files of the instrument at `path`.
#[command]
fn read_patch(path: String) -> Result<PatchFiles, String> {
    instruments::read_patch(Path::new(&path))
}

/// Writes the patch of the instrument at `path` and, if given, its layout.
#[command]
fn save_patch(path: String, patch: String, layout: Option<String>) -> Result<(), String> {
    instruments::save_patch(Path::new(&path), &patch, layout.as_deref())
}

/// The contents of a file in the app's config directory, or `None` if it does not exist yet.
#[command]
fn read_app_file(app: AppHandle, name: String) -> Result<Option<String>, String> {
    app_files::read(&config_directory(&app)?, &name)
}

/// Replaces a file in the app's config directory.
#[command]
fn write_app_file(app: AppHandle, name: String, contents: String) -> Result<(), String> {
    app_files::write(&config_directory(&app)?, &name, &contents)
}

/// CPU load of the whole machine since the previous call, from 0.0 (idle) to 1.0 (all cores busy).
#[command]
fn cpu_load(monitor: State<CpuMonitor>) -> f32 {
    monitor.load()
}

/// The names of the audio and MIDI devices that can be selected in the settings.
#[command]
async fn list_devices() -> Result<DeviceLists, String> {
    // The system APIs can block for a moment, so they stay off the main thread.
    tauri::async_runtime::spawn_blocking(devices::list_devices)
        .await
        .map_err(|e| e.to_string())
}

/// Reports the activity of the selected inputs to `on_input`, whether an instrument runs or not.
#[command]
fn monitor_inputs(monitor: State<'_, InputMonitor>, devices: SelectedDevices, on_input: Channel<InputActivity>) {
    monitor.watch(devices, move |activity| {
        // nobody is left to tell if the window is gone
        let _ = on_input.send(activity);
    });
}

/// The units, interfaces and merges a patch of the instrument at `path` can be made of.
#[command]
async fn compiler_catalog(app: AppHandle, path: String) -> Result<serde_json::Value, String> {
    let cache = cache_directory(&app)?;
    // The compiler runs cargo, so it stays off the main thread.
    tauri::async_runtime::spawn_blocking(move || compiler(&app)?.catalog(Path::new(&path), &cache))
        .await
        .map_err(|e| e.to_string())?
}

/// The errors of `patch`, checked for the instrument at `path`; empty for a valid patch.
#[command]
async fn compiler_analyze(app: AppHandle, path: String, patch: String) -> Result<serde_json::Value, String> {
    tauri::async_runtime::spawn_blocking(move || compiler(&app)?.analyze(Path::new(&path), &patch))
        .await
        .map_err(|e| e.to_string())?
}

/// Plays the instrument at `path` on `devices` as the run `run`, stopping the run before. Returns once the compiler
/// is started; the build, the start and the end of the run are reported to `on_event`.
#[command]
async fn live_start(
    app: AppHandle,
    run: u64,
    path: String,
    devices: SelectedDevices,
    on_event: Channel<LiveEvent>,
) -> Result<(), String> {
    let output_directory = live::output_directory(&cache_directory(&app)?, Path::new(&path));
    // Stopping the run before can take a moment.
    tauri::async_runtime::spawn_blocking(move || {
        let monitoring = app.clone();
        app.state::<LiveRuns>().start(run, &compiler(&app)?, Path::new(&path), &output_directory, &devices, move |event| {
            monitoring.state::<InputMonitor>().follow_run(&event);
            // nobody is left to tell if the window is gone
            let _ = on_event.send(event);
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Ends the run `run`, if it is still the current one.
#[command]
async fn live_stop(app: AppHandle, run: u64) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || app.state::<LiveRuns>().stop(run))
        .await
        .map_err(|e| e.to_string())
}

/* Not `async`: the commands are then handled in the order they arrive, and neither waits for the host. */

/// Has the run `run` play `patch`, the text of a `patch.json`.
#[command]
fn live_patch(runs: State<'_, LiveRuns>, run: u64, patch: String) -> Result<(), String> {
    runs.send_patch(run, &patch)
}

/// Sets a parameter of the patch that the run `run` plays.
#[command]
fn live_parameter(runs: State<'_, LiveRuns>, run: u64, id: String, value: serde_json::Value) {
    runs.set_parameter(run, &id, &value);
}

#[command]
fn live_demo(runs: State<'_, LiveRuns>, run: u64) {
    runs.play_demo(run);
}

/// Builds the instrument at `path` and puts the results into `destinations` as the export `export`, cancelling the
/// one before. Returns once the compiler is started; its output and the end of the export are reported to `on_event`.
#[command]
async fn export_start(
    app: AppHandle,
    export: u64,
    path: String,
    destinations: Vec<Destination>,
    on_event: Channel<ExportEvent>,
) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let instrument = Path::new(&path);
        let handle = instruments::read_metadata(instrument)?.ok_or("There is no instrument to export")?.handle;
        app.state::<Exports>().start(export, &compiler(&app)?, instrument, &handle, destinations, move |event| {
            // nobody is left to tell if the window is gone
            let _ = on_event.send(event);
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Ends the export `export`, if it is still the current one.
#[command]
async fn export_cancel(app: AppHandle, export: u64) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || app.state::<Exports>().cancel(export))
        .await
        .map_err(|e| e.to_string())
}

/// Shows an exported file in the file manager.
#[command]
fn reveal_export(file: String) -> Result<(), String> {
    tauri_plugin_opener::reveal_item_in_dir(&file).map_err(|error| format!("Cannot show {file}: {error}"))
}

/// The folders hosts search for the plugins of the current user.
#[command]
fn default_plugin_directories(app: AppHandle) -> Result<PluginDirectories, String> {
    let home = app.path().home_dir().map_err(|e| e.to_string())?;
    let local_data = app.path().local_data_dir().map_err(|e| e.to_string())?;
    Ok(install::plugin_directories(std::env::consts::OS, &home, &local_data))
}

/// Sets up what the compiler needs, which takes a while at the first start of an installed Studio.
#[command]
async fn prepare_toolchain(app: AppHandle, on_progress: Channel<String>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let report = |line: &str| {
            // nobody is left to tell if the window is gone
            let _ = on_progress.send(line.to_string());
        };
        compiler_reporting(&app, report).map(|_| ())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Opens the dev tools of the window in a development build; a release build has none.
#[command]
fn open_devtools(window: WebviewWindow) {
    #[cfg(debug_assertions)]
    window.open_devtools();
    #[cfg(not(debug_assertions))]
    let _ = window;
}

fn compiler(app: &AppHandle) -> Result<Compiler, String> {
    compiler_reporting(app, |_| {})
}

fn compiler_reporting(app: &AppHandle, report: impl Fn(&str)) -> Result<Compiler, String> {
    let resources = app.path().resource_dir().map_err(|e| e.to_string())?;
    let data = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
    app.state::<Toolchains>().compiler(&resources, &data, report)
}

fn cache_directory(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_cache_dir().map_err(|e| e.to_string())
}

/// `%APPDATA%\kahuna-studio` on Windows, `~/Library/Application Support/kahuna-studio` on macOS, `~/.config/kahuna-studio` on Linux.
fn config_directory(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().config_dir().map(|directory| directory.join("kahuna-studio")).map_err(|e| e.to_string())
}
