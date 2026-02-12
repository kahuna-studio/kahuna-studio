use clap::Parser;
use std::path::PathBuf;
use kahuna_compiler::compile_and_run;

/// Kahuna Compiler CLI
#[derive(Parser, Debug)]
#[command(author, version, about)]
struct Args {
    /// Path to the project directory
    path: PathBuf
}

fn main() -> anyhow::Result<()> {
    
    let args = Args::parse();

    let _ = compile_and_run(args.path)?;

    Ok(())
}
