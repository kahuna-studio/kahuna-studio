extern crate lazy_static;

use pest::iterators::Pair;
use pest::Parser;
use pest_derive::Parser;

use crate::ast::ast::{Argument, Assignment, BlockOrExpression, Expression, File, FunctionCall, FunctionDeclaration, Parameter};
use crate::pratt;

#[derive(Parser)]
#[grammar = "grammar/kahuna.pest"]
struct KahunaParser;

pub fn parse(preprocessed: String) -> Result<File, String> {
    let mut parsed = KahunaParser::parse(Rule::file, &preprocessed).map_err(|e| e.to_string())?;
    let file_pair = parsed.next().unwrap();

    let mut function_declarations = Vec::new();

    for pair in file_pair.into_inner() {
        match pair.as_rule() {
            Rule::function_declaration => {
                function_declarations.push(parse_function_declaration(pair))
            }
            _ => {}
        }
    }

    Ok(File { function_declarations })
}

fn parse_function_declaration(pair: Pair<Rule>) -> FunctionDeclaration {
    let mut inner = pair.into_inner();

    // function_signature
    let sig_pair = inner.next().unwrap();
    let mut sig_inner = sig_pair.into_inner();

    let name = sig_inner.next().unwrap().as_str().to_string();

    // parameters
    let mut params = Vec::new();
    let params_or_paren = sig_inner.next().unwrap();
    if params_or_paren.as_rule() == Rule::parameter_list {
        for param_pair in params_or_paren.into_inner() {
            let mut param_inner = param_pair.into_inner();
            let pname = param_inner.next().unwrap().as_str().to_string();
            let pty = param_inner.next().unwrap().as_str().to_string();
            params.push(Parameter { name: pname, ty: pty });
        }
    }

    // return type
    let return_type = sig_inner.next().unwrap().into_inner().as_str().to_string();

    // function body (after "->")
    let block_pair = inner.next().unwrap();
    let body = parse_block_or_expression(block_pair);

    FunctionDeclaration {
        name,
        parameters: params,
        return_type,
        body,
    }
}

pub fn parse_function_call(pair: Pair<Rule>) -> Expression {

    let mut inner = pair.into_inner();

    let name = inner.next().unwrap().as_str().to_string();

    // arguments
    let mut arguments = Vec::new();
    let arguments_or_paren = inner.next().unwrap();
    if arguments_or_paren.as_rule() == Rule::argument_list {
        for argument_pair in arguments_or_paren.into_inner() {
            arguments.push(parse_argument(argument_pair));
        }
    }

    Expression::FunctionCall(FunctionCall {
        name,
        arguments,
    })
}


fn parse_argument(argument_pair: Pair<Rule>) -> Argument {

    let mut argument_inner = argument_pair.into_inner();

    let mut name: Option<String> = None;
    let next_pair = argument_inner.next().unwrap();
    let expr_pair = if next_pair.as_rule() == Rule::identifier {
        name = Some(next_pair.as_str().to_string());
        argument_inner.next().unwrap() // the expression
    } else {
        next_pair
    };

    let value = parse_expression(expr_pair);

    Argument { name, value }
}

fn parse_block_or_expression(block_pair: Pair<Rule>) -> BlockOrExpression {
    match block_pair.as_rule() {
        Rule::block => {
            let (assignments, result) = parse_block(block_pair);
            BlockOrExpression::Block { assignments, result }
        },
        Rule::expression => {
            let expression = parse_expression(block_pair);
            BlockOrExpression::Expression(expression)
        },
        _ => panic!("Unexpected rule in function body: {:?}", block_pair.as_rule()),
    }
}

fn parse_block(block_pair: Pair<Rule>) -> (Vec<Assignment>, Expression) {
    let mut assignments = Vec::new();
    let mut final_expr: Option<Expression> = None;

    for stmt_pair in block_pair.into_inner() {
        match stmt_pair.as_rule() {
            Rule::assignment => assignments.push(parse_assignment(stmt_pair)),
            Rule::expression => final_expr = Some(parse_expression(stmt_pair)),
            _ => panic!("Unexpected rule in block: {:?}", stmt_pair.as_rule()),
        }
    }

    (assignments, final_expr.expect("Block must have a final expression"))
}

pub fn parse_expression(pair: Pair<Rule>) -> Expression {
    match pair.as_rule() {
        Rule::if_expr => parse_if_else(pair),
        _ => pratt::parse_expr(pair),
    }
}

pub fn parse_if_else(pair: Pair<Rule>) -> Expression {
    let mut inner = pair.into_inner();

    let condition_pair = inner.next().expect("if must have condition");
    let condition = Box::new(parse_expression(condition_pair));

    let then_pair = inner.next().expect("if must have then branch");
    let then_expr = Box::new(parse_block_or_expression(then_pair));

    let else_pair = inner.next().expect("if must have else branch");
    let else_expr = Box::new(parse_block_or_expression(else_pair));

    Expression::If {
        condition,
        then: then_expr,
        else_: else_expr,
    }
}

fn parse_assignment(pair: Pair<Rule>) -> Assignment {

    let mut inner = pair.into_inner();

    // variable name
    let name = inner.next().unwrap().as_str().to_string();

    // optional type annotation
    let mut ty: Option<String> = None;
    let next_pair = inner.next().unwrap();
    let expr_pair = if next_pair.as_rule() == Rule::ty {
        ty = Some(next_pair.as_str().to_string());
        inner.next().unwrap() // the expression
    } else {
        next_pair
    };

    let value = parse_expression(expr_pair);

    Assignment { name, ty, value }
}
