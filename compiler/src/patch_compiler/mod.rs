mod patch_code_parser;
mod code_generator;
mod connection_tokenizer;
mod connection_parser;

use patch_code_parser::PatchCodeParser;

pub use patch_code_parser::Patch;
pub use patch_code_parser::PatchParseError;

pub fn parse_patch_code(code: &str) -> Result<patch_code_parser::Patch, Vec<PatchParseError>> {
  
  let patch_code_parser = PatchCodeParser::new(
    connection_tokenizer::ConnectionTokenizer::new(),
    connection_parser::ConnectionParser {},
  );
  
  patch_code_parser.parse(code)
}