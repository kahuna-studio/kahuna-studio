use serde::{Deserialize, Serialize};
use crate::source_code_compiler::ast::basics::{BlockOrExpression, Expression, Type};

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct FunctionDeclaration {
    pub name: String,
    pub parameters: Vec<Parameter>,
    pub return_type: String,
    pub body: BlockOrExpression,
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct FunctionCall {
    pub name: String,
    pub arguments: Vec<Argument>,
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct ConstructorCall {
    pub ty: Type,
    pub arguments: Vec<Argument>,
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct Argument {
    pub name: Option<String>,
    pub value: Expression,
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct Parameter {
    pub name: String,
    pub ty: String,
}
