use serde::{Deserialize, Serialize};
use crate::ast::functions::{ConstructorCall, FunctionCall, FunctionDeclaration};
use crate::ast::modules::ModuleDeclaration;
use crate::ast::streams::StreamExpression;


#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub enum Type {
    Primitive(String),
    Named(String),
    Parameterized {
        name: String,
        parameters: Vec<Type>
    },
    Tuple(Vec<Type>),
    Map {
        key: Box<Type>,
        value: Box<Type>
    },
    Array {
        element: Box<Type>,
        size: Option<usize>
    },
    Option {
        element: Box<Type>
    }
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct OutputPort {
    pub name: String,
    pub ty: Type
}


#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct File {
    pub module_declaration: Option<ModuleDeclaration>,
    pub function_declarations: Vec<FunctionDeclaration>,
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub enum BlockOrExpression {
    Expression(Expression),
    Block {
        assignments: Vec<Assignment>,
        result: Expression,
    },
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct Assignment {
    pub name: String,
    pub ty: Option<String>,
    pub value: Expression,
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub enum Expression {
    Identifier(String),
    Number(String),
    Binary {
        op: String,
        lhs: Box<Expression>,
        rhs: Box<Expression>,
    },
    If {
        condition: Box<Expression>,
        then: Box<BlockOrExpression>,
        else_: Box<BlockOrExpression>,
    },
    FunctionCall(FunctionCall),
    ConstructorCall(ConstructorCall),
    StreamExpression(StreamExpression)
}
