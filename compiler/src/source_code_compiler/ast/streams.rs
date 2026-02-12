use crate::source_code_compiler::ast::basics::Expression;
use serde::{Deserialize, Serialize};

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct StreamExpression {
    pub source: Box<Expression>,
    pub operations: Vec<StreamOperation>,
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub enum StreamOperation {
    Map(Expression),
    Filter(Expression)
}
