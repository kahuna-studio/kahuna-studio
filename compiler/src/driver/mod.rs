use std::fs;
use std::path::{Path, PathBuf};
use crate::codegen::generate_code;
use crate::parser::parse;

pub fn compile_file(input: &Path, project_dir: &Path) -> anyhow::Result<()> {
    
    let source = fs::read_to_string(input)?;
    let ast = parse(&source)
        .map_err(|e| anyhow::anyhow!("Parsing error: {}", e))?;
    let generated = generate_code(&ast);

    // Create the temporary directory if it doesn't exist
    let tmp_dir = get_temp_dir(&project_dir);
    if !tmp_dir.exists() {
        fs::create_dir_all(&tmp_dir)?;
    }

    // Copy the template directory into the target directory
    let project_root = env!("CARGO_MANIFEST_DIR");
    let template_dir = Path::new(project_root).join("template");
    copy_dir_all(template_dir, &tmp_dir)?;

    // Determine output file path
    let module_name = input
        .file_stem()
        .unwrap()
        .to_string_lossy()
        .replace('.', "_");

    let out_src_dir = tmp_dir.join("src");
    fs::create_dir_all(&out_src_dir)?;
    let out_file = out_src_dir.join(format!("{module_name}.rs"));

    // Write the generated Rust code
    fs::write(&out_file, generated)?;

    Ok(())
}

pub fn get_temp_dir(project_dir: &Path) -> PathBuf {
    project_dir.join(".tmp")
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
