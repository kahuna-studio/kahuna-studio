use serde::{Deserialize, Serialize};
use crate::ast::basics::{BlockOrExpression, Expression};
use crate::ast::modules::ClassType;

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
    pub ty: ClassType,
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
