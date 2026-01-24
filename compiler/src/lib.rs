mod driver;
mod module_compiler;
mod patch_compiler;

use driver::{compile_patch_file, compile_module_file, get_temp_dir};

use anyhow::Result;
use std::{
    collections::HashMap,
    path::PathBuf,
    process::{Child, Command},
    sync::{Mutex, atomic::{AtomicU64, Ordering}},
};

use once_cell::sync::Lazy;

/// Global job registry
static JOBS: Lazy<Mutex<HashMap<u64, Child>>> =
    Lazy::new(|| Mutex::new(HashMap::new()));

static NEXT_JOB_ID: AtomicU64 = AtomicU64::new(1);

pub type JobId = u64;

pub fn compile(input: PathBuf, project_directory: PathBuf) -> Result<()> {
    println!("Compiling file {}...", input.to_str().unwrap());
    //compile_module_file(&input, &project_directory)
    compile_patch_file(&input, &project_directory)
}

pub fn compile_and_run(input: PathBuf, project_directory: PathBuf) -> Result<JobId> {

    // Compile the file
    compile(input, project_directory.clone()).expect("Compilation failed");

    let temp_dir = get_temp_dir(&project_directory);

    // Build the created Rust project
    let status = Command::new("cargo")
        .arg("build")
        .arg("--release")
        .current_dir(&temp_dir)
        .status()?;

    if !status.success() {
        anyhow::bail!("cargo build failed");
    }

    // Determine executable name
    let exe_name = executable_name(&temp_dir)?;
    let exe_path = temp_dir
      .join("target")
      .join("release")
      .join(exe_name);

    // Spawn executable (async)
    let child = Command::new(exe_path)
      .spawn()?;

    // Register job
    let job_id = NEXT_JOB_ID.fetch_add(1, Ordering::Relaxed);
    JOBS.lock().unwrap().insert(job_id, child);

    Ok(job_id)
}

/// Cancel a running job
pub fn cancel_job(job_id: JobId) -> Result<()> {
    let mut jobs = JOBS.lock().unwrap();

    if let Some(mut child) = jobs.remove(&job_id) {
        child.kill()?;
        println!("Job {} cancelled", job_id);
    }

    Ok(())
}

/// Find the built executable name in Cargo.toml
fn executable_name(project_dir: &PathBuf) -> Result<String> {
    let cargo_toml = project_dir.join("Cargo.toml");
    let contents = std::fs::read_to_string(cargo_toml)?;

    for line in contents.lines() {
        if line.starts_with("name") {
            let name = line.split('=').nth(1).unwrap().trim().trim_matches('"');
            return Ok(if cfg!(windows) {
                format!("{}.exe", name)
            } else {
                name.to_string()
            });
        }
    }

    anyhow::bail!("Could not determine executable name")
}
