use crate::ast::basics::Assignment;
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
    pub ty: StreamType
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub enum StreamType {
    EventStream(String),
    ControlStream(String),
    ContinuousStream(String)
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub enum Rate {
    AudioRate,
    ControlRate
}
