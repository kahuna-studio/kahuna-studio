use crate::ast::basics::Expression;
use serde::{Deserialize, Serialize};

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct StreamExpression {
    pub source: Box<Expression>,
    pub operations: Vec<PipelineOperation>,
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub enum PipelineOperation {
    Map(Expression),
    Filter(Expression)
}
