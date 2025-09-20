extern crate lazy_static;

pub mod ast;
mod parser;
pub mod pratt;
mod preprocessor;

use crate::ast::basics::File;
use crate::parser::parse;
use crate::preprocessor::preprocess_indentation;

pub fn parse_file(input: &str) -> Result<File, String> {
    let preprocessed = preprocess_indentation(input);
    parse(preprocessed)
}
