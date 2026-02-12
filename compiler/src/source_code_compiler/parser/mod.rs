mod parser;
mod pratt;
mod preprocessor;

use crate::source_code_compiler::ast::basics::File;
use crate::source_code_compiler::parser::preprocessor::preprocess_indentation;

pub fn parse(input: &str) -> Result<File, String> {
  let preprocessed = preprocess_indentation(input);
  parser::parse(preprocessed)
}