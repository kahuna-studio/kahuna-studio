use std::fs;
use std::path::Path;
use tauri::command;
use tauri_plugin_dialog::{DialogExt, FilePath};
use kahuna_compiler::JobId;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            select_directory,
            get_directory_contents,
            get_file_contents,
            save_file_contents,
            create_directory,
            get_example_projects_location,
            build_and_run,
            stop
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
        .run(tauri::generate_context!())
        .expect("error while running tauri application");

    #[command]
    async fn select_directory(app: tauri::AppHandle) -> Option<FilePath> {
        return app.dialog().file().blocking_pick_folder();
    }

    #[command]
    pub fn get_directory_contents(path: String, ignore_directories: Vec<String>) -> Vec<DirEntry> {
        read_dir_recursive(path, &ignore_directories)
    }

    #[command]
    pub fn get_file_contents(path: String) -> Option<String> {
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
    pub fn create_directory(path: String, name: String) -> Result<(), String> {

      let dir_path = Path::new(&path.as_str()).join(name.as_str());

      match fs::create_dir(dir_path) {
        Ok(()) => Ok(()),
        Err(e) => Err(e.to_string()),
      }
    }

    #[command]
    pub fn get_example_projects_location() -> String {

      let project_root = env!("CARGO_MANIFEST_DIR");
      let examples_path = Path::new(project_root) // src-tauri/
        .parent() // ide/
        .map(|p| p.parent())
        .map(|p| p.unwrap().join("examples"))
        .expect("Failed to resolve examples directory");

      examples_path.to_str().unwrap().to_string()
    }

  #[command]
  pub async fn build_and_run() -> Result<JobId, String> {


    let white_noise_example_project_dir =
      format!("{}/basic_synth", get_example_projects_location());

    tauri::async_runtime::spawn_blocking(move || {
      kahuna_compiler::compile_and_run(
        format!("{}/src/basic_synth.patch.kh", white_noise_example_project_dir).into(),
        white_noise_example_project_dir.into())
    })
      .await
      .map_err(|e| e.to_string())?          // JoinError
      .map_err(|e| e.to_string())            // anyhow::Error

    /*
    let white_noise_example_project_dir =
      format!("{}/white-noise", get_example_projects_location());

    tauri::async_runtime::spawn_blocking(move || {
      kahuna_compiler::compile_and_run(
        format!("{}/src/white_noise.module.kh", white_noise_example_project_dir).into(),
        white_noise_example_project_dir.into())
    })
      .await
      .map_err(|e| e.to_string())?          // JoinError
      .map_err(|e| e.to_string())            // anyhow::Error

     */
  }

  #[command]
  pub fn stop(job_id: JobId) {
      kahuna_compiler::cancel_job(job_id);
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
