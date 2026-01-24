use regex::Regex;

#[derive(Debug, Clone)]
pub struct Line {
  pub line_number: usize,
  pub indentation: usize,
  pub tokens: Vec<Token>,
}

#[derive(Debug, Clone)]
pub struct Token {
  pub line_number: usize,
  pub position: usize,
  pub token_type: TokenType,
  pub identifier: Option<String>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum TokenType {
  Audio,
  Midi,
  ModuleInstance,
  InputPort,
  OutputPort,
  ConnectOperator,
}

pub struct ConnectionTokenizer {
  base_indentation: usize,
  spaces_per_indentation: usize,
}

impl ConnectionTokenizer {
  pub fn new() -> Self {
    Self {
      base_indentation: 4,
      spaces_per_indentation: 2,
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

      let indent_match = Regex::new(r"^( +)").unwrap().captures(line);
      let indent = match indent_match {
        Some(m) if m[1].len() >= self.base_indentation => m[1].len(),
        _ => panic!("Wrong indentation in line {}", line_number),
      };

      let indentation = (indent - self.base_indentation) / self.spaces_per_indentation;
      if (indent - self.base_indentation) % self.spaces_per_indentation != 0 {
        panic!("Wrong indentation in line {}", line_number);
      }

      let mut l = line.trim().to_string();
      let mut position =
        self.base_indentation + indentation * self.spaces_per_indentation + 1;

      let mut tokens = Vec::new();

      while !l.is_empty() {

        print!("Tokenizing '{}'\n", l);

        if Regex::new(r"^ *#").unwrap().is_match(&l) {
          break;
        }

        // Audio
        if Regex::new(r"^\(audio\)").unwrap().captures(&l).is_some()
        {
          tokens.push(Token {
            line_number,
            position: position + 1,
            token_type: TokenType::Audio,
            identifier: None,
          });
          let consume = 7;
          l = l[consume..].to_string();
          position += consume;
          continue;
        }

        // MIDI
        if Regex::new(r"^\(midi\)").unwrap().captures(&l).is_some()
        {
          tokens.push(Token {
            line_number,
            position: position + 1,
            token_type: TokenType::Midi,
            identifier: None,
          });
          let consume = 6;
          l = l[consume..].to_string();
          position += consume;
          continue;
        }

        // Module instance [my_module_instance]
        if let Some(caps) =
          Regex::new(r"^\[([a-z][a-z0-9]*(?:_[a-z0-9]+)*)]").unwrap().captures(&l)
        {
          let id = caps[1].to_string();
          tokens.push(Token {
            line_number,
            position: position + 1,
            token_type: TokenType::ModuleInstance,
            identifier: Some(id.clone()),
          });
          let consume = id.len() + 2;
          l = l[consume..].to_string();
          position += consume;
          continue;
        }

        // Input ports my_input_port.[my_module_instance]
        if let Some(caps) =
          Regex::new(r"^([a-z][a-z0-9]*(?:_[a-z0-9]+)*)\.").unwrap().captures(&l)
        {
          let id = caps[1].to_string();
          tokens.push(Token {
            line_number,
            position,
            token_type: TokenType::InputPort,
            identifier: Some(id.clone()),
          });
          let consume = id.len() + 1;
          l = l[consume..].to_string();
          position += consume;
          continue;
        }

        // Output ports [my_module_instance].my_output_port
        if let Some(caps) =
          Regex::new(r"^\.([a-z][a-z0-9]*(?:_[a-z0-9]+)*)").unwrap().captures(&l)
        {
          let id = caps[1].to_string();
          tokens.push(Token {
            line_number,
            position: position + 1,
            token_type: TokenType::OutputPort,
            identifier: Some(id.clone()),
          });
          let consume = id.len() + 1;
          l = l[consume..].to_string();
          position += consume;
          continue;
        }

        // Connect operator
        let (regex, offset) = if tokens.is_empty() {
          (Regex::new(r"^(: )").unwrap(), 0)
        } else {
          (Regex::new(r"^( : )").unwrap(), 1)
        };

        if let Some(m) = regex.captures(&l) {
          tokens.push(Token {
            line_number,
            position: position + offset,
            token_type: TokenType::ConnectOperator,
            identifier: None,
          });
          let consume = m[1].len();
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
        indentation,
        tokens,
      });

      i += 1;
    }

    result
  }
}
