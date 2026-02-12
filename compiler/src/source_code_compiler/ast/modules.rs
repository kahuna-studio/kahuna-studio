use crate::source_code_compiler::ast::basics::{Assignment, PortType, StreamType};
use serde::{Deserialize, Serialize};

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct ModuleDeclaration {
    pub name: String,
    pub outputs: Vec<OutputPort>,
    pub assignments: Vec<Assignment>
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct OutputPort {
    pub name: String,
    pub stream_type: StreamType,
    pub port_type: PortType
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct TypeParameter {
    pub name: String
}
