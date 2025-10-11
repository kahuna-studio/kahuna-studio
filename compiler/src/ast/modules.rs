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
    pub ty: ClassType
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct ClassType {
    pub name: String,
    pub type_parameters: Vec<TypeParameter>
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct TypeParameter {
    pub name: String
}
