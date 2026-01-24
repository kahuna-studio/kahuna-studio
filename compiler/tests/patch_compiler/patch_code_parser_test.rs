
#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn test_parse_valid_patch() {
    let code = "patch my_patch\n  modules:\n    osc: SineOsc\n    filter: LowPass\n  patch:\n    [osc].out : [filter].in\n    [filter].out : [main].in\n";
    let patch = parse_patch_code(code).expect("Should parse valid patch");
    assert_eq!(patch.modules.len(), 2);
    assert_eq!(patch.connections.len(), 2);
    assert_eq!(&patch.modules[0].id, "osc");
    assert_eq!(&patch.modules[0].module.module_type, "SineOsc");
    assert_eq!(&patch.connections[0].from_module, "osc");
    assert_eq!(&patch.connections[0].from_port, "out");
    assert_eq!(&patch.connections[0].to_module, "filter");
    assert_eq!(&patch.connections[0].to_port, "in");
  }

  #[test]
  fn test_missing_modules_section() {
    let code = "patch my_patch\n  patch:\n    [osc].out : [filter].in\n";
    let err = parse_patch_code(code).unwrap_err();
    match err {
      PatchParseError::MissingSection(s) => assert_eq!(s, "modules"),
      _ => panic!("Expected MissingSection error"),
    }
  }

  #[test]
  fn test_missing_patch_section() {
    let code = "patch my_patch\n  modules:\n    osc: SineOsc\n";
    let err = parse_patch_code(code).unwrap_err();
    match err {
      PatchParseError::MissingSection(s) => assert_eq!(s, "patch"),
      _ => panic!("Expected MissingSection error"),
    }
  }

  #[test]
  fn test_invalid_module_line() {
    let code = "patch my_patch\n  modules:\n    osc SineOsc\n  patch:\n    [osc].out : [main].in\n";
    let err = parse_patch_code(code).unwrap_err();
    match err {
      PatchParseError::InvalidModuleLine(_) => {},
      _ => panic!("Expected InvalidModuleLine error"),
    }
  }

  #[test]
  fn test_invalid_connection_line() {
    let code = "patch my_patch\n  modules:\n    osc: SineOsc\n  patch:\n    [osc].out [main].in\n";
    let err = parse_patch_code(code).unwrap_err();
    match err {
      PatchParseError::InvalidConnectionLine(_) => {},
      _ => panic!("Expected InvalidConnectionLine error"),
    }
  }

  #[test]
  fn test_invalid_start() {
    let code = "not_a_patch\n  modules:\n    osc: SineOsc\n  patch:\n    [osc].out : [main].in\n";
    let err = parse_patch_code(code).unwrap_err();
    match err {
      PatchParseError::InvalidStart => {},
      _ => panic!("Expected InvalidStart error"),
    }
  }

  #[test]
  fn test_empty_input() {
    let code = "";
    let err = parse_patch_code(code).unwrap_err();
    match err {
      PatchParseError::InvalidStart => {},
      _ => panic!("Expected InvalidStart error"),
    }
  }
}
