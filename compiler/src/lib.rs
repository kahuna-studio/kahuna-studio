extern crate lazy_static;

pub mod ast;
mod parser;
pub mod pratt;
mod preprocessor;
mod codegen;

use crate::ast::basics::File;
use crate::parser::{parse};
use crate::preprocessor::preprocess_indentation;
 use crate::codegen::rust_codegen::rust_code_generator::RustCodeGenerator;

pub fn parse_file(input: &str) -> Result<File, String> {
    let preprocessed = preprocess_indentation(input);
    parse(preprocessed)
}

pub fn generate_code(input: &str) -> String {
    let ast = parse_file(&input);
    let file = ast.expect("No AST generated");
    let mut generator = RustCodeGenerator::new();
    generator.generate(&file)
}
