use serde::Deserialize;

/// Port types for inputs/outputs
#[derive(Debug, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PortType {
    Continuous,
    Control,
    Event,
}

/// Rate for continuous/control streams
#[derive(Debug, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Rate {
    Audio,   // default for continuous
    Control, // default for control
}

/// Generic value type for default (simplified as f64, String, bool for now)
#[derive(Debug, Deserialize)]
#[serde(untagged)]
pub enum DefaultValue {
    F32(f32),
    F64(f64),
    I32(i32),
    Bool(bool),
    String(String),
}

/// Input or Output port
#[derive(Debug, Deserialize)]
pub struct Port {
    pub name: String,
    #[serde(rename = "type")]
    pub value_type: String,          // e.g., "f32", "i32"
    #[serde(rename = "portType")]
    pub port_type: PortType,
    #[serde(default)]
    pub rate: Option<Rate>,          // only for continuous/control
    #[serde(default)]
    pub default: Option<DefaultValue>, // only for inputs or state
}

/// State variable
#[derive(Debug, Deserialize)]
pub struct StateVar {
    pub name: String,
    #[serde(rename = "type")]
    pub value_type: String,
    pub default: DefaultValue,
}

/// Full module metadata
#[derive(Debug, Deserialize)]
pub struct ModuleMetadata {
    pub name: String,
    #[serde(rename = "requiredConstants", default)]
    pub required_constants: Vec<String>,
    #[serde(rename = "requiredLibraryFunctions", default)]
    pub required_library_functions: Vec<String>,
    #[serde(default)]
    pub inputs: Vec<Port>,
    #[serde(default)]
    pub state: Vec<StateVar>,
    #[serde(default)]
    pub outputs: Vec<Port>,
}
