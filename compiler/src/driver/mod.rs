mod collector;

use colored::*;
use std::fs;
use std::path::{Path, PathBuf};
use crate::driver::collector::collect_project_layout;
use crate::module_compiler::parse_module;
use crate::module_compiler::basics::File;
use crate::patch_compiler::{parse_patch_code, Patch, PatchParseError};



#[derive(Debug)]
pub struct ProjectLayout {
  pub project_toml: PathBuf,
  pub source_files: SourceFiles,
}

#[derive(Debug, Default)]
pub struct SourceFiles {
  pub patches: Vec<SourceFile>,
  pub modules: Vec<SourceFile>
}

#[derive(Debug, Clone)]
pub struct SourceFile {
  pub path: PathBuf
}

pub fn compile_project(project_dir: &Path) -> anyhow::Result<()> {

  println!();
  println!("{}", "=======================================================================".cyan().bold());
  println!("{}{}", "  Compiling project ".cyan().bold(),  project_dir.display().to_string());
  println!("{}", "=======================================================================".cyan().bold());
  println!("{}", "  Collecting".cyan().bold());
  println!("{}", "=======================================================================".cyan().bold());
  let result = collect_project_layout(project_dir);

  if !result.diagnostics.is_empty() {
    println!("{}", "❌ Error".red().bold());
    for d in &result.diagnostics {
      println!("{}: {}", d.id, d.message);
    }
  } else {
    println!("{}", "✅ Success".green().bold());
  }
  println!();
  println!("{:#?}", result.layout);


  println!();
  println!("{}", "=======================================================================".cyan().bold());
  println!("{}", "  Compiling modules".cyan().bold());
  println!("{}", "=======================================================================".cyan().bold());

  for module in &result.layout.source_files.modules {
    let result = compile_module_file(&*module.path);
    match result {
      Err(error) => {
        println!("{}{}", "❌ Error compiling module ".red().bold(), module.path.display());
        println!();
        println!("{:?}", error);
        println!();
      }
      Ok(file) => {
        println!("{}{}", "✅ Successfully compiled ".green().bold(), module.path.display());
        println!();
        println!("{:?}", file);
        println!();
      }
    }
  }

  println!();
  println!("{}", "=======================================================================".cyan().bold());
  println!("{}", "  Compiling patches".cyan().bold());
  println!("{}", "=======================================================================".cyan().bold());

  for patch in &result.layout.source_files.patches {

    let result = compile_patch_file(&*patch.path);

    match result {
      Err(error) => {
        println!("{}{}", "❌ Error compiling patch ".red().bold(), patch.path.display());
        println!();
        println!("{:?}", error);
        println!();
      }
      Ok(p) => {
        println!("{}{}", "✅ Successfully compiled ".green().bold(), patch.path.display());
        println!();
        println!("{:?}", p);
        println!();
      }
    }
  }

  Ok(())
}

pub fn compile_patch_file(path: &Path) -> Result<Patch, Vec<PatchParseError>> {
  println!("{}{}", "  Compiling patch ".cyan().bold(), path.display().to_string().bold());
  println!("{}", "-----------------------------------------------------------------------".cyan().bold());
  let source = fs::read_to_string(path);
  parse_patch_code(&source.unwrap())
  //let generated = generate_patch_code(&patch);
}

pub fn compile_module_file(path: &Path) -> Result<File, String> {
  println!("{}{}", "  Compiling module ".cyan().bold(), path.display().to_string().bold());
  println!("{}", "-----------------------------------------------------------------------".cyan().bold());
  let source = fs::read_to_string(path);
  parse_module(&source.unwrap())

  //let generated = generate_module_code(&ast);

  // Create the temporary directory if it doesn't exist
  //let tmp_dir = get_temp_dir(&project_dir);
  //if !tmp_dir.exists() {
  //  fs::create_dir_all(&tmp_dir)?;
  //}

  // Copy the template directory into the target directory
  //let project_root = env!("CARGO_MANIFEST_DIR");
  //let template_dir = Path::new(project_root).join("template");
  //copy_dir_all(template_dir, &tmp_dir)?;

  // Determine output file path
  //let module_name = input
  //  .file_stem()
  //  .unwrap()
  //  .to_string_lossy()
  //  .replace('.', "_");

  //let out_src_dir = tmp_dir.join("src");
  //fs::create_dir_all(&out_src_dir)?;
  //let out_file = out_src_dir.join(format!("{module_name}.rs"));

  // Write the generated Rust code
  //fs::write(&out_file, generated)?;

  //Ok(())
}

pub fn get_temp_dir(project_dir: &Path) -> PathBuf {
  project_dir.join(".tmp")
}

// Recursively copy a directory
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
