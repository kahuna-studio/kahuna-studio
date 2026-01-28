use crate::patch_compiler::connection_tokenizer::{Line, Token, TokenType};
use crate::patch_compiler::patch_code_parser::{Connection, Interface, Module, ModuleInstance, Node};

pub struct ConnectionParser;

impl ConnectionParser {

  pub fn new() -> Self {
    Self {
    }
  }

  pub fn parse(&self, token_lines: &[Line]) -> Vec<Connection> {

    let mut connections = Vec::new();

    let mut line_index = 0;
    while line_index < token_lines.len() {
      let line = &token_lines[line_index];
      let tokens = &line.tokens;

      let mut source_node_token = Option::<Token>::None;
      let mut source_node_port_token = Option::<Token>::None;
      let mut target_node_token = Option::<Token>::None;
      let mut target_node_port_token = Option::<Token>::None;
      let mut type_conversion_token = Option::<Token>::None;

      match tokens[0].token_type {
        TokenType::Audio | TokenType::Midi | TokenType::ModuleInstance | TokenType::PolyAllocator | TokenType::PolyMerger => {
          source_node_token = Some(tokens[0].clone());
        }
        _ => {
          panic!("Invalid token in line {}, position {}. Source node token expected.", line.line_number, tokens[0].position);
        }
      }

      if tokens.len() < 2 {
        panic!("Missing output port in line {}, position {}", line.line_number, line.length + 1);
      }

      match tokens[1].token_type {
        TokenType::OutputPort => {
          source_node_port_token = Some(tokens[1].clone());
        }
        _ => {
          panic!("Invalid token in line {}, position {}. Output port expected.", line.line_number, tokens[1].position);
        }
      }

      if tokens.len() < 3 {
        panic!("Missing connection token in line {}, position {}", line.line_number, line.length + 1);
      }
      if tokens[2].token_type != TokenType::ConnectOperator {
        panic!("Invalid token in line {}, position {}. Connection token '->' expected.", line.line_number, tokens[2].position);
      }

      if tokens.len() < 4 {
        panic!("Missing type conversion or input port token in line {}, position {}", line.line_number, line.length + 1);
      }
      if tokens[3].token_type != TokenType::TypeConverter && tokens[3].token_type != TokenType::InputPort {
        panic!("Invalid token in line {}, position {}. Type converter or input port expected.", line.line_number, tokens[3].position);
      }

      let mut i = 3;
      if tokens[3].token_type == TokenType::TypeConverter {
        type_conversion_token = Some(tokens[3].clone());
        if tokens.len() < 5 {
          panic!("Missing connection token in line {}, position {}", line.line_number, line.length + 1);
        }
        if tokens[4].token_type != TokenType::ConnectOperator {
          panic!("Invalid token in line {}, position {}. Connection token '->' expected.", line.line_number, tokens[4].position);
        }
        i = 5;
      }

      match tokens[i].token_type {
        TokenType::InputPort => {
          target_node_port_token = Some(tokens[i].clone());
        },
        _ => {
          panic!("Invalid token in line {}, position {}. Input port expected.", line.line_number, tokens[i].position);
        }
      }

      if tokens.len() < i + 1 {
        panic!("Missing target node token in line {}, position {}", line.line_number, line.length + 1);
      }
      match tokens[i + 1].token_type {
        TokenType::Audio | TokenType::Midi | TokenType::ModuleInstance | TokenType::PolyAllocator | TokenType::PolyMerger => {
          target_node_token = Some(tokens[i + 1].clone());
        },
        _ => {
          panic!("Invalid token in line {}, position {}. Target node token expected.", line.line_number, tokens[i + 1].position);
        }
      }

      if tokens.len() != i + 2 {
        panic!("Unexpected token in line {}, position {}. Newline expected.", line.line_number, tokens[i + 2].position);
      }

      connections.push(Connection {
        source: match source_node_token.clone().unwrap().token_type {
          TokenType::Audio => Node::Interface(Interface::Audio),
          TokenType::Midi => Node::Interface(Interface::Midi),
          TokenType::ModuleInstance => Node::ModuleInstance(ModuleInstance {
            module: Module {
              name: source_node_token.clone().unwrap().identifier.unwrap()
            },
            id: source_node_token.unwrap().index.unwrap()
          }),
          TokenType::PolyAllocator => Node::PolyAllocator(source_node_token.unwrap().index.unwrap()),
          TokenType::PolyMerger => Node::PolyMerger(source_node_token.unwrap().index.unwrap()),
          _ => panic!("Invalid source token type")
        },
        source_port: source_node_port_token.clone().unwrap().identifier.unwrap(),
        source_port_index: source_node_port_token.unwrap().index,
        target: match target_node_token.clone().unwrap().token_type {
          TokenType::Audio => Node::Interface(Interface::Audio),
          TokenType::Midi => Node::Interface(Interface::Midi),
          TokenType::ModuleInstance => Node::ModuleInstance(ModuleInstance {
            module: Module {
              name: target_node_token.clone().unwrap().identifier.unwrap()
            },
            id: target_node_token.unwrap().index.unwrap()
          }),
          TokenType::PolyAllocator => Node::PolyAllocator(target_node_token.unwrap().index.unwrap()),
          TokenType::PolyMerger => Node::PolyMerger(target_node_token.unwrap().index.unwrap()),
          _ => panic!("Invalid source token type")
        },
        target_port: target_node_port_token.clone().unwrap().identifier.unwrap(),
        target_port_index: target_node_port_token.unwrap().index,
        type_conversion: type_conversion_token.map(|t| t.identifier.unwrap()),
      });

      line_index += 1;
    }
    connections
  }
}
