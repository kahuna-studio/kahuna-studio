use std::collections::HashSet;
use crate::patch_compiler::connection_parser::{Connection, ConnectionParser, Endpoint};
use crate::patch_compiler::connection_tokenizer::ConnectionTokenizer;

#[derive(Debug, Clone)]
pub struct Module {
  pub name: String,
}

#[derive(Debug, Clone)]
pub struct ModuleInstance {
  pub id: String,
  pub module: Module,
}

#[derive(Debug, Clone, Eq, PartialEq, Hash)]
pub enum Interface {
  Audio,
  Midi,
}

#[derive(Debug)]
pub struct Patch {
  pub input_interfaces: HashSet<Interface>,
  pub output_interfaces: HashSet<Interface>,
  pub modules: Vec<ModuleInstance>,
  pub connections: Vec<Connection>,
}

pub struct PatchCodeParser {
  tokenizer: ConnectionTokenizer,
  parser: ConnectionParser,
}
#[derive(Debug)]
pub enum PatchParseError {
  InvalidStart,
  MissingSection(&'static str),
  InvalidModuleLine(String),
  InvalidConnectionLine(String),
  Other(String),
}

impl PatchCodeParser {
  pub fn new(tokenizer: ConnectionTokenizer, parser: ConnectionParser) -> Self {
    Self { tokenizer, parser }
  }

  pub fn parse(&self, code: &str) -> Result<Patch, PatchParseError> {
    let lines: Vec<String> = code.lines().map(|l| l.to_string()).collect();

    if !lines[0].starts_with("patch ") {
      panic!("Patch must start with 'patch <name>'");
    }

    let mut section = None;
    let mut section_lines = std::collections::HashMap::new();
    let mut section_numbers = std::collections::HashMap::new();

    for (i, line) in lines.iter().enumerate() {
      let trimmed = line.trim_end();
      if trimmed == "  modules:" {
        section = Some("modules");
        section_lines.insert("modules", Vec::new());
        section_numbers.insert("modules", i + 1);
        continue;
      }
      if trimmed == "  patch:" {
        section = Some("patch");
        section_lines.insert("patch", Vec::new());
        section_numbers.insert("patch", i + 1);
        continue;
      }

      if let Some(s) = section {
        section_lines.get_mut(s).unwrap().push(trimmed.to_string());
      }
    }

    let modules = section_lines["modules"]
      .iter()
      .filter(|l| !l.trim().is_empty())
      .map(|l| {
        if !regex::Regex::new(r"^ {4}[a-z][a-z0-9]*(_[a-z0-9]+)*: [A-Z][a-zA-Z0-9]*$")
          .unwrap()
          .is_match(l)
        {
          panic!("Invalid module line \"{}\"", l);
        }
        let parts: Vec<_> = l.trim().split(':').collect();
        ModuleInstance {
          id: parts[0].trim().to_string(),
          module: Module {
            name: parts[1].trim().to_string(),
          },
        }
      })
      .collect();

    let token_lines = self
      .tokenizer
      .tokenize(&section_lines["patch"], section_numbers["patch"]);

    println!("Tokens: {:#?}", token_lines);

    let connections = self.parser.parse(&token_lines);

    let input_interfaces = connections
      .iter()
      .filter_map(|c| match &c.source {
        Endpoint::Interface(i) => Some(i.clone()),
        _ => None,
      })
      .collect::<HashSet<_>>();

    let output_interfaces = connections
      .iter()
      .filter_map(|c| match &c.target {
        Endpoint::Interface(i) => Some(i.clone()),
        _ => None,
      })
      .collect::<HashSet<_>>();

    Ok(Patch {
      modules,
      connections,
      input_interfaces,
      output_interfaces,
    })
  }
}
