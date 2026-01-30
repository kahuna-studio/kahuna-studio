use regex::Regex;

#[derive(Debug, Clone)]
pub struct Line {
  pub line_number: usize,
  pub tokens: Vec<Token>,
  pub length: u16
}

#[derive(Debug, Clone)]
pub struct Token {
  pub line_number: usize,
  pub position: usize,
  pub token_type: TokenType,
  pub identifier: Option<String>,
  pub index: Option<u16>
}

#[derive(Debug, Clone, PartialEq)]
pub enum TokenType {
  Audio,
  Midi,
  ModuleInstance,
  InputPort,
  OutputPort,
  ConnectOperator,
  TypeConverter,
  PolyAllocator,
  PolyMerger,
}

pub struct ConnectionTokenizer {
  indentation: usize
}

impl ConnectionTokenizer {
  pub fn new() -> Self {
    Self {
      indentation: 4,
    }
  }

  pub fn tokenize(&self, lines: &[String], line_offset: usize) -> Vec<Line> {

    let mut result = Vec::new();

    let mut i = 0;
    while i < lines.len() {
      let line = &lines[i];
      let line_number = line_offset + 1 + i;

      print!("Tokenizing line {}: '{}'\n", line_number, line);

      if Regex::new(r"^ *$").unwrap().is_match(line) || Regex::new(r"^ *#").unwrap().is_match(line) {
        i += 1;
        continue;
      }

      let indent_match = Regex::new(r"^ {4}[^ ]").unwrap().is_match(line);
      if !indent_match {
        panic!("Wrong indentation in line {}", line_number);
      };

      let mut l = line.trim().to_string();
      let mut position = self.indentation + 1;

      let mut tokens = Vec::new();

      while !l.is_empty() {

        print!("Tokenizing '{}'\n", l);

        if Regex::new(r"^ *#").unwrap().is_match(&l) {
          break;
        }

        // Audio
        if let Some(captures) = Regex::new(r"^\(audio:([0-9]|[1-9][0-9]+)\)").unwrap().captures(&l)
        {
          tokens.push(Token {
            line_number,
            position,
            token_type: TokenType::Audio,
            identifier: None,
            index: Some(captures[1].parse().unwrap())
          });
          let consume = captures[0].len();
          l = l[consume..].to_string();
          position += consume;
          continue;
        }

        // MIDI
        if let Some(captures) = Regex::new(r"^\(midi:([0-9]|[1-9][0-9]+)\)").unwrap().captures(&l)
        {
          tokens.push(Token {
            line_number,
            position,
            token_type: TokenType::Midi,
            identifier: None,
            index: Some(captures[1].parse().unwrap())
          });
          let consume = captures[0].len();
          l = l[consume..].to_string();
          position += consume;
          continue;
        }

        // Module instance [My_Module:42]
        if let Some(captures) = Regex::new(r"^\[([A-Z][a-z0-9]*(?:_[A-Z][a-z0-9]*)*):([0-9]|[1-9][0-9]+)]").unwrap().captures(&l)
        {
          let module_name = captures[1].to_string();
          let module_instance: u16 = captures[2].parse().unwrap();
          tokens.push(Token {
            line_number,
            position: position + 1,
            token_type: TokenType::ModuleInstance,
            identifier: Some(module_name),
            index: Some(module_instance)
          });
          let consume = captures[0].len();
          l = l[consume..].to_string();
          position += consume;
          continue;
        }

        // Input ports my_input_port.[My_Module:42] or my_input_port.5.[My_Module:42]
        if let Some(captures) = Regex::new(r"^([a-z][a-z0-9]*(?:_[a-z0-9]+)*)\.(?:([0-9]|[1-9][0-9]+)\.)?").unwrap().captures(&l)
        {
          tokens.push(Token {
            line_number,
            position,
            token_type: TokenType::InputPort,
            identifier: Some(captures[1].to_string()),
            index: if captures.get(2).is_some() {
              Some(captures[2].parse().unwrap())
            } else {
              None
            }
          });
          let consume = captures[0].len();
          l = l[consume..].to_string();
          position += consume;
          continue;
        }

        // Output ports [My_Module:42].my_output_port or [My_Module:42].my_output_port.5
        if let Some(captures) = Regex::new(r"^\.([a-z][a-z0-9]*(?:_[a-z0-9]+)*)(\.(?:[0-9]|[1-9][0-9]+))?").unwrap().captures(&l)
        {
          tokens.push(Token {
            line_number,
            position: position + 1,
            token_type: TokenType::OutputPort,
            identifier: Some(captures[1].to_string()),
            index: if captures.get(2).is_some() {
              Some(captures[2].parse().unwrap())
            } else {
              None
            }
          });
          let consume = captures[0].len();
          l = l[consume..].to_string();
          position += consume;
          continue;
        }

        // Connect operator
        if let Some(captures) = Regex::new(r"^( -> )").unwrap().captures(&l) {
          tokens.push(Token {
            line_number,
            position: position + 1,
            token_type: TokenType::ConnectOperator,
            identifier: None,
            index: None
          });
          let consume = captures[0].len();
          l = l[consume..].to_string();
          position += consume;
          continue;
        }

        // Type converter note_to_frequency
        if let Some(captures) = Regex::new(r"^[a-z][a-z0-9]*(?:_[a-z0-9]+)*").unwrap().captures(&l)
        {
          tokens.push(Token {
            line_number,
            position,
            token_type: TokenType::TypeConverter,
            identifier: Some(captures[0].to_string()),
            index: None
          });
          let consume = captures[0].len();
          l = l[consume..].to_string();
          position += consume;
          continue;
        }

        // Poly allocator
        if let Some(captures) = Regex::new(r"^\{poly:([0-9]|[1-9][0-9]?)}").unwrap().captures(&l)
        {
          tokens.push(Token {
            line_number,
            position,
            token_type: TokenType::PolyAllocator,
            identifier: None,
            index: if captures.get(1).is_some() {
              Some(captures[1].parse().unwrap())
            } else {
              None
            }
          });
          let consume = captures[0].len();
          l = l[consume..].to_string();
          position += consume;
          continue;
        }

        // Poly merger
        if let Some(captures) = Regex::new(r"^\{merge:([0-9]|[1-9][0-9]?)}").unwrap().captures(&l)
        {
          tokens.push(Token {
            line_number,
            position,
            token_type: TokenType::PolyMerger,
            identifier: None,
            index: if captures.get(1).is_some() {
              Some(captures[1].parse().unwrap())
            } else {
              None
            }
          });
          let consume = captures[0].len();
          l = l[consume..].to_string();
          position += consume;
          continue;
        }

        panic!(
          "Unexpected token {} in line {} at position {}",
          l, line_number, position
        );
      }

      result.push(Line {
        line_number,
        tokens,
        length: (line.trim().len() + self.indentation) as u16
      });

      i += 1;
    }

    result
  }
}
