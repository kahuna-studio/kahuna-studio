use std::fs;
use std::path::{Path, PathBuf};
use clap::Parser;
use kahuna_compiler::generate_code;
use std::process::Command;

/// Kahuna Compiler CLI
#[derive(Parser, Debug)]
#[command(author, version, about)]
struct Args {
    /// Path to the input DSL file (.kamo)
    input: PathBuf,

    /// Output directory
    #[arg(long)]
    out: PathBuf,
}

fn main() -> anyhow::Result<()> {
    let args = Args::parse();

    // 1. Read the input file
    let source = fs::read_to_string(&args.input)?;
    let generated = generate_code(&source);

    // 2. Create the output directory if it doesn't exist
    if !args.out.exists() {
        fs::create_dir_all(&args.out)?;
    }

    // 3. Hardcoded template directory (relative to main.rs)
    let template_dir = Path::new("./template");
    copy_dir_all(template_dir, &args.out)?;

    // 4. Determine output file path
    let module_name = args
        .input
        .file_stem()
        .unwrap()
        .to_string_lossy()
        .replace('.', "_");

    let out_src_dir = args.out.join("src");
    fs::create_dir_all(&out_src_dir)?;
    let out_file = out_src_dir.join(format!("{module_name}.rs"));

    // 5. Write the generated Rust code
    fs::write(&out_file, generated)?;

    println!("✅ Successfully transpiled:");
    println!("  Input:  {}", args.input.display());
    println!("  Output: {}", out_file.display());
    println!("  Template copied from: {}", template_dir.display());

    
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
    
    Ok(())
}

/// Recursively copy a directory
fn copy_dir_all(src: impl AsRef<Path>, dst: impl AsRef<Path>) -> std::io::Result<()> {
    fs::create_dir_all(&dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let ty = entry.file_type()?;
        let dst_path = dst.as_ref().join(entry.file_name());
        if ty.is_dir() {
            copy_dir_all(entry.path(), &dst_path)?;
        } else {
            fs::copy(entry.path(), &dst_path)?;
        }
    }
    Ok(())
}
