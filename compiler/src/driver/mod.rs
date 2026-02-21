mod collector;

use colored::*;
use std::fs;
use std::path::{Path, PathBuf};
use crate::driver::collector::collect_project_layout;
use crate::source_code_compiler::parse_source_code;
use crate::source_code_compiler::basics::File;
use crate::patch_compiler::{parse_patch_code, Patch, PatchParseError};
use std::time::Instant;
use crate::source_code_compiler::modules::ModuleDeclaration;
use crate::source_code_compiler::basics::{PortType, Literal};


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

#[derive(Debug, Clone)]
pub struct InputPort {
    pub name: String,
    pub port_type: PortType,
    pub default_value: Option<Literal>,
}

#[derive(Debug, Clone)]
pub struct OutputPort {
    pub name: String,
    pub port_type: PortType,
}

#[derive(Debug, Clone)]
pub struct ModuleInterface {
    pub name: String,
    pub inputs: Vec<InputPort>,
    pub outputs: Vec<OutputPort>,
}

impl ModuleInterface {
    pub fn from_declaration(decl: &ModuleDeclaration) -> Self {
        ModuleInterface {
            name: decl.name.clone(),
            inputs: decl.inputs.iter().map(|input| InputPort {
                name: input.name.clone(),
                port_type: input.port_type.clone(),
                default_value: input.default_value.as_ref().map(|_| input.port_type.default_value.clone()).flatten(),
            }).collect(),
            outputs: decl.outputs.iter().map(|output| OutputPort {
                name: output.name.clone(),
                port_type: output.port_type.clone(),
            }).collect(),
        }
    }
}

pub fn compile_project(project_dir: &Path) -> anyhow::Result<()> {

  let start_time = Instant::now();
  let mut error_count = 0;

  println!();
  println!("{}", "=======================================================================".cyan().bold());
  println!("{} {}", "  Compiling project".yellow().bold(),  project_dir.display().to_string());
  println!("{}", "=======================================================================".cyan().bold());
  println!("{}", "  Collecting files".yellow().bold());
  println!("{}", "=======================================================================".cyan().bold());
  let result = collect_project_layout(project_dir);

  if let Some(ref project_toml) = result.layout.project_toml {
    println!("{}{}", "  Project file   ".cyan(), project_toml.display());
  }
  for patch in &result.layout.source_files.patches {
    println!("{}{}", "  Patch          ".cyan(), patch.path.display());
  }
  for module in &result.layout.source_files.modules {
    println!("{}{}", "  Module         ".cyan(), module.path.display());
  }
  for lib in &result.layout.source_files.libs {
    println!("{}{}", "  Library        ".cyan(), lib.path.display());
  }

  if !result.diagnostics.is_empty() {
    println!();
    println!("{}", "❌ Errors:".red().bold());
    for d in &result.diagnostics {
      println!("{}: {}", d.id, d.message);
      error_count += 1;
    }
  }

  if !result.layout.source_files.libs.is_empty() {

    println!();
    println!("{}", "=======================================================================".cyan().bold());
    println!("{}", "  Compiling libraries".yellow().bold());
    println!("{}", "=======================================================================".cyan().bold());

    for lib in &result.layout.source_files.libs {
      let result = compile_source_code_file(project_dir, &*lib.path);
      match result {
        Err(error) => {
          println!("{} {}", "❌ Error compiling file".red().bold(), lib.path.display());
          println!();
          println!("{:?}", error);
          println!();
          error_count += 1;
        }
        Ok(file) => {
          println!("{} {}", "✅ Successfully compiled".green().bold(), lib.path.display());
          println!();
          //println!("{:?}", file);
          //println!();
        }
      }
    }
  }

  let mut module_interfaces = Vec::new();

  if !result.layout.source_files.modules.is_empty() {

    println!();
    println!("{}", "=======================================================================".cyan().bold());
    println!("{}", "  Compiling modules".yellow().bold());
    println!("{}", "=======================================================================".cyan().bold());

    for module in &result.layout.source_files.modules {
      let result = compile_source_code_file(project_dir, &*module.path);
      match result {
        Err(error) => {
          println!("{} {}", "❌ Error compiling file".red().bold(), module.path.display());
          println!();
          println!("{:?}", error);
          println!();
          error_count += 1;
        }
        Ok(file) => {
          println!("{} {}", "✅ Successfully compiled".green().bold(), module.path.display());
          println!();
          if let Some(ref decl) = file.module_declaration {
            let interface = ModuleInterface::from_declaration(decl);
            module_interfaces.push(interface);
          }
        }
      }
    }
  }

  if !result.layout.source_files.patches.is_empty() {

    println!();
    println!("{}", "=======================================================================".cyan().bold());
    println!("{}", "  Compiling patches".yellow().bold());
    println!("{}", "=======================================================================".cyan().bold());

    for patch in &result.layout.source_files.patches {

      let source = std::fs::read_to_string(project_dir.join(&patch.path)).unwrap();
      let parse_result = parse_patch_code(&source);

      match parse_result {
        Err(error) => {
          println!("{}{}", "❌ Error compiling patch ".red().bold(), patch.path.display());
          println!();
          println!("{:?}", error);
          println!();
          error_count += 1;
        }
        Ok(patch_ir) => {
          match crate::semantic_analysis::analyze_patch_semantics(&patch_ir, &module_interfaces) {
            Err(sem_errors) => {
              println!("{}{}", "❌ Semantic errors in patch ".red().bold(), patch.path.display());
              for err in sem_errors {
                println!("{:?}", err);
              }
              error_count += 1;
            }
            Ok(()) => {
              println!("{}{}", "✅ Successfully compiled ".green().bold(), patch.path.display());
              println!();
            }
          }
        }
      }
    }
  }

  let elapsed = start_time.elapsed();
  if error_count == 0 {
    println!("{}", "=======================================================================".green().bold());
    println!("{}", "✅ Compilation finished".green().bold());
    println!("  {} {:.2?}", "Duration:".green().bold(), elapsed);
    println!("{}", "=======================================================================".green().bold());
  } else {
    println!("{}", "=======================================================================".red().bold());
    println!("{} {} {}", "❌ Compilation failed.".red().bold(), error_count, "errors found.".red().bold());
    println!("  {} {:.2?}", "Duration:".red().bold(), elapsed);
    println!("{}", "=======================================================================".red().bold());
  }

  Ok(())
}

pub fn compile_patch_file(project_root: &Path, path: &Path) -> Result<Patch, Vec<PatchParseError>> {
  println!("{} {}", "  Compiling patch".cyan().bold(), path.display().to_string().bold());
  println!("{}", "-----------------------------------------------------------------------".cyan().bold());
  let source = fs::read_to_string(project_root.join(path));
  parse_patch_code(&source.unwrap())
  //let generated = generate_patch_code(&patch);
}

pub fn compile_source_code_file(project_root: &Path, path: &Path) -> Result<File, String> {
  println!("{} {}", "  Compiling source code file".cyan().bold(), path.display().to_string().bold());
  println!("{}", "-----------------------------------------------------------------------".cyan().bold());
  let source = fs::read_to_string(project_root.join(path));
  parse_source_code(&source.unwrap())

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
