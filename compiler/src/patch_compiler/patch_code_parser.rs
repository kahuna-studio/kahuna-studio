use crate::patch_compiler::connection_parser::ConnectionParser;
use crate::patch_compiler::connection_tokenizer::ConnectionTokenizer;
use std::collections::HashSet;

#[derive(Debug)]
pub struct Patch {
  pub connections: Vec<Connection>
}

impl Patch {

  pub fn get_input_interfaces(&self) -> HashSet<Interface> {
    self.connections
      .iter()
      .filter_map(|c| match &c.source {
        Node::Interface(i) => Some(i.clone()),
        _ => None,
      })
      .collect::<HashSet<_>>()
  }

  pub fn get_output_interfaces(&self) -> HashSet<Interface> {
    self.connections
      .iter()
      .filter_map(|c| match &c.target {
        Node::Interface(i) => Some(i.clone()),
        _ => None,
      })
      .collect::<HashSet<_>>()
  }
}

#[derive(Debug, Clone)]
pub struct Connection {
  pub source: Node,
  pub source_port: String,
  pub source_port_index: Option<u16>,
  pub target: Node,
  pub target_port: String,
  pub target_port_index: Option<u16>,
  pub type_conversion: Option<String>,
}

#[derive(Debug, Clone)]
pub enum Node {
  Interface(Interface),
  ModuleInstance(ModuleInstance),
  PolyAllocator(u16),
  PolyMerger(u16)
}

#[derive(Debug, Clone, Eq, PartialEq, Hash)]
pub enum Interface {
  Audio(u16),
  Midi(u16)
}

#[derive(Debug, Clone)]
pub struct ModuleInstance {
  pub id: u16,
  pub module: Module
}

#[derive(Debug, Clone)]
pub struct Module {
  pub name: String
}

#[derive(Debug)]
pub struct PatchParseError {
  pub line: usize,
  pub pos: usize,
  pub message: String,
}

pub struct PatchCodeParser {
  connection_tokenizer: ConnectionTokenizer,
  connection_parser: ConnectionParser,
}

impl PatchCodeParser {
  pub fn new(connection_tokenizer: ConnectionTokenizer, connection_parser: ConnectionParser) -> Self {
    Self { connection_tokenizer, connection_parser }
  }

  pub fn parse(&self, code: &str) -> Result<Patch, Vec<PatchParseError>> {
    let lines: Vec<String> = code.lines().map(|l| l.to_string()).collect();

    if !lines[0].starts_with("patch ") {
      panic!("Patch must start with 'patch <name>'");
    }

    let mut section = None;
    let mut section_lines = std::collections::HashMap::new();
    let mut section_line_number = std::collections::HashMap::new();

    for (i, line) in lines.iter().enumerate() {
      let trimmed = line.trim_end();
      if trimmed == "  patch:" {
        section = Some("patch");
        section_lines.insert("patch", Vec::new());
        section_line_number.insert("patch", i + 1);
        continue;
      }

      if let Some(s) = section {
        section_lines.get_mut(s).unwrap().push(trimmed.to_string());
      }
    }

    let token_lines = self.connection_tokenizer
      .tokenize(&section_lines["patch"], section_line_number["patch"]);

    //println!("Tokens: {:#?}", token_lines);

    let result = self.connection_parser.parse(&token_lines);

    if result.errors.len() > 0 {
      Err(result.errors)
    } else {
      Ok(Patch { connections: result.connections })
    }
  }
}
