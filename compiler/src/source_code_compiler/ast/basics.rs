use crate::source_code_compiler::ast::functions::{ConstructorCall, FunctionCall, FunctionDeclaration};
use crate::source_code_compiler::ast::modules::ModuleDeclaration;
use crate::source_code_compiler::ast::streams::StreamExpression;
use serde::{Deserialize, Serialize};


#[derive(Debug, PartialEq, Serialize, Deserialize, Clone)]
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

#[derive(Debug, PartialEq, Serialize, Deserialize, Clone)]
pub struct PortType {
    pub stream_type: StreamType,
    pub value_type: Type,
    pub range: Option<Range>,
    pub rate: Option<Rate>,
    pub default_value: Option<Literal>
}

#[derive(Debug, PartialEq, Serialize, Deserialize, Clone)]
pub struct Range {
    pub min: String,
    pub max: String
}

#[derive(Debug, PartialEq, Serialize, Deserialize, Copy, Clone)]
pub enum StreamType {
    Continuous,
    Control,
    Event
}

#[derive(Debug, PartialEq, Serialize, Deserialize, Clone)]
pub enum Rate {
    AudioRate,
    ControlRate
}

#[derive(Debug, PartialEq, Serialize, Deserialize, Clone)]
pub enum Literal {
    Number(String)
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
    pub is_local: bool,
    pub name: String,
    pub ty: Option<String>,
    pub value: Expression,
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub enum Expression {
    Identifier(String),
    Literal(Literal),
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
