mod code_generator;

use code_generator::CodeGenerator;
use crate::source_code_compiler::basics::File;

pub fn generate_code(file: &File) -> String {
  let mut generator = CodeGenerator::new();
  generator.generate(file)
}