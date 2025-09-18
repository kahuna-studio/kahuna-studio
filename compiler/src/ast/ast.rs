use serde::{Deserialize, Serialize};

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct File {
    pub function_declarations: Vec<FunctionDeclaration>,
}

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
pub struct Argument {
    pub name: Option<String>,
    pub value: Expression,
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct Parameter {
    pub name: String,
    pub ty: String,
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
    Number(i64),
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
    FunctionCall(FunctionCall)
}
