mod driver;
mod codegen;
mod ast;
mod parser;

use clap::Parser;
use driver::compile_file;
use std::path::PathBuf;
use std::process::Command;

/// Kahuna Compiler CLI
#[derive(Parser, Debug)]
#[command(author, version, about)]
struct Args {
    /// Path to the input file (.module.kh)
    input: PathBuf,

    /// Output directory
    #[arg(long)]
    out: PathBuf,
}

fn main() -> anyhow::Result<()> {
    
    let args = Args::parse();
    
    // Compile the file
    let _ = compile_file(&args.input, &args.out);
    println!("✅ Successfully transpiled:");
    
    // Build the created Rust project
    println!();
    println!("  Building the target project...");
    let status = Command::new("cargo")
        .arg("build")
        .arg("--release")
        .current_dir(&args.out)
        .status()?;

    if !status.success() {
        eprintln!("Failed to build the generated Rust project!");
        std::process::exit(1);
    }
    println!("✅ Successfully built the Rust project!");

    // And run it
    println!();
    println!("  Running the target project...");
    Command::new("cargo")
      .arg("run")
      .current_dir(&args.out)
      .status()?;

    Ok(())
}
