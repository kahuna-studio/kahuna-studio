use crate::patch_compiler::connection_tokenizer::{Line, Token, TokenType};
use crate::patch_compiler::patch_code_parser::{
  Connection, Interface, Module, ModuleInstance, Node,
};

#[derive(Debug)]
pub struct PatchParseError {
  pub line: usize,
  pub pos: usize,
  pub message: String,
}

pub struct ConnectionParseResult {
  pub connections: Vec<Connection>,
  pub errors: Vec<PatchParseError>,
}

pub struct ConnectionParser;

impl ConnectionParser {
  pub fn parse(&self, token_lines: &[Line]) -> ConnectionParseResult {
    let mut connections = Vec::new();
    let mut errors = Vec::new();
    for line in token_lines.iter().filter(|l| !l.tokens.is_empty()) {
      match Self::parse_line(line) {
        Ok(conn) => connections.push(conn),
        Err(err) => errors.push(err),
      }
    }
    ConnectionParseResult {
      connections,
      errors,
    }
  }

  fn parse_line(line: &Line) -> Result<Connection, PatchParseError> {
    let source_node_token: Option<Token>;
    let source_node_port_token: Option<Token>;
    let target_node_token: Option<Token>;
    let target_node_port_token: Option<Token>;
    let mut type_conversion_token = Option::<Token>::None;

    let tokens = &line.tokens;

    match tokens[0].token_type {
      TokenType::Audio
      | TokenType::Midi
      | TokenType::ModuleInstance
      | TokenType::PolyAllocator
      | TokenType::PolyMerger => {
        source_node_token = Some(tokens[0].clone());
      }
      _ => {
        return Err(PatchParseError {
          line: line.line_number,
          pos: tokens[0].position,
          message: "A line has to start with a node.".to_string()
        });
      }
    }

    if tokens.len() < 2 {
      return Err(PatchParseError {
        line: line.line_number,
        pos: line.length + 1,
        message: "Missing output port.".to_string()
      });
    }

    match tokens[1].token_type {
      TokenType::OutputPort => {
        source_node_port_token = Some(tokens[1].clone());
      }
      _ => {
        return Err(PatchParseError {
          line: line.line_number,
          pos: tokens[1].position,
          message: "Output port expected.".to_string()
        });
      }
    }

    if tokens.len() < 3 {
      return Err(PatchParseError {
        line: line.line_number,
        pos: line.length + 1,
        message: "Missing connection token.".to_string(),
      });
    }
    if tokens[2].token_type != TokenType::ConnectOperator {
      return Err(PatchParseError {
        line: line.line_number,
        pos: tokens[2].position,
        message: "Connection token expected.".to_string()
      });
    }

    if tokens.len() < 4 {
      return Err(PatchParseError {
        line: line.line_number,
        pos: line.length + 1,
        message: "Missing type converter or input port.".to_string()
      });
    }
    if tokens[3].token_type != TokenType::TypeConverter
      && tokens[3].token_type != TokenType::InputPort
    {
      return Err(PatchParseError {
        line: line.line_number,
        pos: tokens[3].position,
        message: "Type converter or input port expected.".to_string()
      });
    }

    let mut i = 3;
    if tokens[3].token_type == TokenType::TypeConverter {
      type_conversion_token = Some(tokens[3].clone());
      if tokens.len() < 5 {
        return Err(PatchParseError {
          line: line.line_number,
          pos: line.length + 1,
          message: "Missing connection token".to_string()
        });
      }
      if tokens[4].token_type != TokenType::ConnectOperator {
        return Err(PatchParseError {
          line: line.line_number,
          pos: tokens[4].position,
          message: "Connection token expected.".to_string()
        });
      }
      i = 5;
    }

    match tokens.get(i) {
      Some(token) if token.token_type == TokenType::InputPort => {
        target_node_port_token = Some(token.clone());
      }
      Some(token) => {
        return Err(PatchParseError {
          line: line.line_number,
          pos: token.position,
          message: "Input port expected.".to_string()
        });
      }
      None => {
        return Err(PatchParseError {
          line: line.line_number,
          pos: line.length + 1,
          message: "Missing input port.".to_string()
        });
      }
    }

    if tokens.len() < i + 1 {
      return Err(PatchParseError {
        line: line.line_number,
        pos: line.length + 1,
        message: "Missing target node.".to_string()
      });
    }
    match tokens.get(i + 1) {
      Some(token)
        if token.token_type == TokenType::Audio
          || token.token_type == TokenType::Midi
          || token.token_type == TokenType::ModuleInstance
          || token.token_type == TokenType::PolyAllocator
          || token.token_type == TokenType::PolyMerger =>
      {
        target_node_token = Some(token.clone());
      }
      Some(token) => {
        return Err(PatchParseError {
          line: line.line_number,
          pos: token.position,
          message: "Target node token expected.".to_string()
        });
      }
      None => {
        return Err(PatchParseError {
          line: line.line_number,
          pos: line.length + 1,
          message: "Missing target node.".to_string()
        });
      }
    }

    if tokens.len() != i + 2 {
      return Err(PatchParseError {
        line: line.line_number,
        pos: line.length + 1,
        message: "Newline expected.".to_string()
      });
    }

    Ok(Self::create_connection(
      source_node_token.unwrap(),
      source_node_port_token.unwrap(),
      target_node_token.unwrap(),
      target_node_port_token.unwrap(),
      type_conversion_token,
    ))
  }

  fn create_connection(
    source_node_token: Token,
    source_node_port_token: Token,
    target_node_token: Token,
    target_node_port_token: Token,
    type_conversion_token: Option<Token>,
  ) -> Connection {
    Connection {
      source: Self::create_node(source_node_token),
      source_port: source_node_port_token.clone().identifier.unwrap(),
      source_port_index: source_node_port_token.index,
      target: Self::create_node(target_node_token),
      target_port: target_node_port_token.clone().identifier.unwrap(),
      target_port_index: target_node_port_token.index,
      type_conversion: type_conversion_token.map(|t| t.identifier.unwrap()),
    }
  }

  fn create_node(token: Token) -> Node {
    match token.clone().token_type {
      TokenType::Audio => Node::Interface(Interface::Audio(token.index.unwrap())),
      TokenType::Midi => Node::Interface(Interface::Midi(token.index.unwrap())),
      TokenType::ModuleInstance => Node::ModuleInstance(ModuleInstance {
        module: Module {
          name: token.clone().identifier.unwrap(),
        },
        id: token.index.unwrap(),
      }),
      TokenType::PolyAllocator => Node::PolyAllocator(token.index.unwrap()),
      TokenType::PolyMerger => Node::PolyMerger(token.index.unwrap()),
      _ => panic!("Invalid token type"),
    }
  }
}
