mod parser;
mod pratt;
mod preprocessor;

use crate::ast::basics::File;
use crate::parser::preprocessor::preprocess_indentation;

pub fn parse(input: &str) -> Result<File, String> {
  let preprocessed = preprocess_indentation(input);
  parser::parse(preprocessed)
}