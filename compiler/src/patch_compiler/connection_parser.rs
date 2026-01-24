use crate::patch_compiler::connection_tokenizer::{Line, Token, TokenType};
use crate::patch_compiler::patch_code_parser::Interface;

#[derive(Debug, Clone)]
pub struct Connection {
  pub source: Endpoint,
  pub source_port: String,
  pub target: Endpoint,
  pub target_port: String,
}

#[derive(Debug, Clone, Eq, PartialEq, Hash)]
pub enum Endpoint {
  Interface(Interface),
  ModuleInstance(String),
}

pub struct ConnectionParser;

impl ConnectionParser {

  pub fn new() -> Self {
    Self {
    }
  }

  pub fn parse(&self, token_lines: &[Line]) -> Vec<Connection> {

    let mut connections = Vec::new();
    let mut contexts: Vec<(Option<Token>, Option<Token>)> = Vec::new();

    let mut line_index = 0;
    while line_index < token_lines.len() {

      let line = &token_lines[line_index];
      let prev_line = if line_index > 0 {
        Some(&token_lines[line_index - 1])
      } else {
        None
      };

      if !Self::is_indentation_valid(line.indentation, prev_line.map(|l| l.indentation)) {
        panic!("Invalid indentation in line {}", line.line_number);
      }

      let mut token_index = 0;
      while token_index < line.tokens.len() {
        let token = &line.tokens[token_index];
        let prev_token = if token_index > 0 {
          Some(&line.tokens[token_index - 1])
        } else {
          None
        };

        match token.token_type {

          TokenType::ModuleInstance | TokenType::Audio | TokenType::Midi => {
            if token_index == 0 {
              if line.indentation != 0 {
                panic!(
                  "Only lines without extra indentation can start with a module instance. Line {}, position {}",
                  token.line_number, token.position
                );
              }
            } else {
              if prev_token.unwrap().token_type != TokenType::InputPort {
                panic!(
                  "Invalid position for module instance. Line {}, position {}",
                  token.line_number, token.position
                );
              }

              let source = line.tokens.get(token_index - 4)
                .cloned()
                .or_else(|| contexts[line.indentation - 1].0.clone())
                .unwrap();

              let source_port = line.tokens.get(token_index - 3)
                .cloned()
                .or_else(|| contexts[line.indentation - 1].1.clone())
                .unwrap();

              connections.push(Connection {
                source: match source.token_type {
                  TokenType::Audio => Endpoint::Interface(Interface::Audio),
                  TokenType::Midi => Endpoint::Interface(Interface::Midi),
                  TokenType::ModuleInstance => Endpoint::ModuleInstance(source.identifier.unwrap()),
                  _ => panic!("Invalid source token type")
                },
                source_port: source_port.identifier.unwrap(),
                target: match token.token_type {
                  TokenType::Audio => Endpoint::Interface(Interface::Audio),
                  TokenType::Midi => Endpoint::Interface(Interface::Midi),
                  TokenType::ModuleInstance => Endpoint::ModuleInstance(token.identifier.clone().unwrap()),
                  _ => panic!("Invalid target token type")
                },
                target_port: prev_token.unwrap().identifier.clone().unwrap(),
              });
            }
          }

          TokenType::OutputPort => {
            if token_index == 0 && line.indentation == 0 {
              panic!(
                "Only lines with extra indentation can start with an output port declaration. Line {}, position {}",
                token.line_number, token.position
              );
            }
            if let Some(prev) = prev_token {
              if ![TokenType::Audio, TokenType::Midi, TokenType::ModuleInstance].contains(&prev.token_type) {
                panic!(
                  "Invalid position for output port declaration. Line {}, position {}",
                  token.line_number, token.position
                );
              }
            }
          }

          TokenType::ConnectOperator => {
            if token_index == 0 && line_index == 0 {
              panic!(
                "Patch cannot start with a connection operator. Line {}, position {}",
                token.line_number, token.position
              );
            }
          }

          TokenType::InputPort => {
            if token_index == 0 {
              panic!(
                "Line cannot start with an input port declaration. Line {}, position {}",
                token.line_number, token.position
              );
            }
            if prev_token.unwrap().token_type != TokenType::ConnectOperator {
              panic!(
                "Invalid position for input port declaration. Line {}, position {}",
                token.line_number, token.position
              );
            }
          }
        }

        token_index += 1;
      }

      let last = line.tokens.last().unwrap();
      if contexts.len() <= line.indentation {
        contexts.resize(line.indentation + 1, (None, None));
      }

      match last.token_type {
        TokenType::ModuleInstance => {
          contexts[line.indentation] = (Some(last.clone()), None);
        }
        TokenType::OutputPort => {
          let module = line.tokens[line.tokens.len() - 2].clone();
          contexts[line.indentation] = (Some(module), Some(last.clone()));
        }
        _ => {
          contexts[line.indentation] = (None, None);
        }
      }

      line_index += 1;
    }

    connections
  }

  fn is_indentation_valid(indentation: usize, last: Option<usize>) -> bool {
    match last {
      None => indentation == 0,
      Some(last) => indentation <= last + 1,
    }
  }
}
