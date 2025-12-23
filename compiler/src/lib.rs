mod driver;
mod codegen;
mod ast;
mod parser;

use driver::compile_file;
use std::path::PathBuf;
use std::process::Command;

pub fn compile_and_run(input: PathBuf, output_directory: PathBuf) -> anyhow::Result<()> {
        
    println!("Compiling file {}...", input.to_str().unwrap());
    
    // Compile the file
    compile_file(&input, &output_directory).expect("Compilation failed");
    
    // Build the created Rust project
    let status = Command::new("cargo")
        .arg("build")
        .arg("--release")
        .current_dir(&output_directory)
        .status()?;

    if !status.success() {
        std::process::exit(1);
    }

    // And run it
    Command::new("cargo")
      .arg("run")
      .current_dir(&output_directory)
      .status()?;

    Ok(())
}
