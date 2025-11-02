use crate::ast::basics::{Assignment, Type};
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
    pub ty: Type
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct TypeParameter {
    pub name: String
}
