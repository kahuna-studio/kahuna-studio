
mod rust_codegen;

use rust_codegen::RustCodeGenerator;
use crate::ast::basics::File;

pub fn generate_code(file: &File) -> String {
  let mut generator = RustCodeGenerator::new();
  generator.generate(file)
}
