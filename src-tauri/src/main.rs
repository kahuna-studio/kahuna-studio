// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::PathBuf;
use std::process::ExitCode;

fn main() -> ExitCode {
  let mut arguments = std::env::args_os().skip(1);
  match arguments.next() {
    Some(option) if option == "--verify-installation" => verify_installation(arguments.map(PathBuf::from).collect()),
    _ => {
      app_lib::run();
      ExitCode::SUCCESS
    }
  }
}

fn verify_installation(directories: Vec<PathBuf>) -> ExitCode {
  let [resources, work] = directories.as_slice() else {
    eprintln!("Usage: --verify-installation <resources directory> <work directory>");
    return ExitCode::FAILURE;
  };
  match app_lib::verify_installation(resources, work) {
    Ok(()) => ExitCode::SUCCESS,
    Err(error) => {
      eprintln!("Error: {error}");
      ExitCode::FAILURE
    }
  }
}
