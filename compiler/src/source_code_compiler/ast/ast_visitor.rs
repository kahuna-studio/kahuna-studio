use crate::source_code_compiler::ast::basics::{Assignment, BlockOrExpression, Expression, File};
use crate::source_code_compiler::ast::functions::{Argument, FunctionDeclaration, Parameter};

pub trait AstVisitor {
    fn visit_file(&mut self, file: &File) {
        for func in &file.function_declarations {
            self.visit_function_declaration(func);
        }
    }

    fn visit_function_declaration(&mut self, func: &FunctionDeclaration) {
        for param in &func.parameters {
            self.visit_parameter(param);
        }
        self.visit_block_or_expression(&func.body);
    }

    fn visit_block_or_expression(&mut self, block_or_expression: &BlockOrExpression) {
        match block_or_expression {
            BlockOrExpression::Block { assignments, result } => self.visit_block(assignments, result),
            BlockOrExpression::Expression(expression) => self.visit_expression(expression),
        };
    }
    
    fn visit_block(&mut self, assignments: &Vec<Assignment>, result: &Expression) {
        for assignment in assignments {
            self.visit_assignment(assignment);
        }
        self.visit_expression(&result);
    }

    fn visit_parameter(&mut self, _param: &Parameter) {}

    fn visit_expression(&mut self, expr: &Expression) {
        match expr {
            Expression::Identifier(_) | Expression::Literal(_) => {}
            Expression::Binary { lhs, rhs, .. } => {
                self.visit_expression(lhs);
                self.visit_expression(rhs);
            }
            Expression::If { condition, then, else_ } => {
                self.visit_expression(condition);
                self.visit_block_or_expression(then);
                self.visit_block_or_expression(else_);
            }
            Expression::FunctionCall(func_call) => {
                for argument in &func_call.arguments {
                    self.visit_argument(&argument);
                }
            }
            Expression::StreamExpression(_) => {}
            Expression::ConstructorCall(_) => {}
        }
    }

    fn visit_argument(&mut self, argument: &Argument) {
        self.visit_expression(&argument.value);
    }
    
    fn visit_assignment(&mut self, func: &Assignment) {
        self.visit_expression(&func.value);
    }
}
