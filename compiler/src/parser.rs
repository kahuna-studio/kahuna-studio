extern crate lazy_static;

use crate::ast::basics::{Assignment, BlockOrExpression, Expression, File};
use crate::ast::functions::{
    Argument, ConstructorCall, FunctionCall, FunctionDeclaration, Parameter,
};
use crate::ast::modules::{ClassType, ModuleDeclaration, OutputPort, TypeParameter};
use crate::ast::streams::{PipelineOperation, StreamExpression};
use crate::pratt;
use pest::Parser;
use pest::iterators::{Pair, Pairs};
use pest_derive::Parser;
use crate::ast::streams::PipelineOperation::Map;

#[derive(Parser)]
#[grammar = "grammar/kahuna.pest"]
struct KahunaParser;

pub fn parse(preprocessed: String) -> Result<File, String> {
    println!("{}", preprocessed);

    let mut parsed = KahunaParser::parse(Rule::file, &preprocessed).map_err(|e| e.to_string())?;
    let file_pair = parsed.next().unwrap();

    let mut module_declaration: Option<ModuleDeclaration> = None;
    let mut function_declarations = Vec::new();

    for pair in file_pair.into_inner() {
        match pair.as_rule() {
            Rule::module_declaration => module_declaration = Some(parse_module_declaration(pair)),
            Rule::function_declaration => {
                function_declarations.push(parse_function_declaration(pair))
            }
            _ => {}
        }
    }

    Ok(File {
        function_declarations,
        module_declaration,
    })
}

fn parse_module_declaration(pair: Pair<Rule>) -> ModuleDeclaration {
    let mut inner = pair.into_inner();

    let name = expect_string(&mut inner);
    let mut output_ports = Vec::new();
    let mut assignments = Vec::new();

    for child in inner {
        let rule = child.as_rule();
        match rule {
            Rule::module_outputs => {
                for output_port in child.into_inner() {
                    output_ports.push(parse_output_port(output_port));
                }
            }
            Rule::assignment => {
                assignments.push(parse_assignment(child));
            }
            other => {
                println!("Unexpected rule in module_declaration: {:?}", other);
            }
        }
    }

    ModuleDeclaration {
        name,
        outputs: output_ports,
        assignments,
    }
}

fn parse_output_port(pair: Pair<Rule>) -> OutputPort {
    let mut inner = pair.into_inner();

    for p in inner.clone() {
        println!("rule={:?}, text={:?}", p.as_rule(), p.as_str());
    }

    let name = inner.next().unwrap().as_str().to_string();
    let ty = inner.next().unwrap();
    let port_type = parse_class_type(ty);

    OutputPort {
        name,
        ty: port_type,
    }
}

fn parse_class_type(pair: Pair<Rule>) -> ClassType {
    let mut inner = pair.into_inner();

    for p in inner.clone() {
        println!("rule={:?}, text={:?}", p.as_rule(), p.as_str());
    }

    let name = inner.next().unwrap().as_str().to_string();
    let type_parameters = parse_type_parameters(&mut inner);
    
    ClassType {
        name,
        type_parameters
    }
}

fn parse_type_parameters(inner: &mut Pairs<Rule>) -> Vec<TypeParameter> {
    let mut type_parameters = Vec::new();
    if let Some(type_parameters_or_paren) = inner.next() {
        if type_parameters_or_paren.as_rule() == Rule::type_parameters {
            for type_parameter_pair in type_parameters_or_paren.into_inner() {
                type_parameters.push(parse_type_parameter(type_parameter_pair));
            }
        }
    }
    type_parameters
}

fn parse_type_parameter(type_parameter_pair: Pair<Rule>) -> TypeParameter {
    let name = type_parameter_pair.as_str().to_string();
    TypeParameter { name }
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
            params.push(Parameter {
                name: pname,
                ty: pty,
            });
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
    let arguments = parse_arguments(&mut inner);

    Expression::FunctionCall(FunctionCall { name, arguments })
}

pub fn parse_constructor_call(pair: Pair<Rule>) -> Expression {
    let mut inner = pair.into_inner();

    let class = parse_class_type(inner.next().unwrap());
    let arguments = parse_arguments(&mut inner);
    Expression::ConstructorCall(ConstructorCall { ty: class, arguments })
}

fn parse_arguments(inner: &mut Pairs<Rule>) -> Vec<Argument> {
    let mut arguments = Vec::new();
    if let Some(arguments_or_paren) = inner.next() {
        if arguments_or_paren.as_rule() == Rule::argument_list {
            for argument_pair in arguments_or_paren.into_inner() {
                arguments.push(parse_argument(argument_pair));
            }
        }
    }
    arguments
}

fn parse_argument(argument_pair: Pair<Rule>) -> Argument {
    let mut argument_inner = argument_pair.into_inner();

    let mut name: Option<String> = None;
    let next_pair = argument_inner.next().unwrap();
    let expr_pair = if next_pair.as_rule() == Rule::cc_identifier {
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
            BlockOrExpression::Block {
                assignments,
                result,
            }
        }
        Rule::expression => {
            let expression = parse_expression(block_pair);
            BlockOrExpression::Expression(expression)
        }
        _ => panic!(
            "Unexpected rule in function body: {:?}",
            block_pair.as_rule()
        ),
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

    (
        assignments,
        final_expr.expect("Block must have a final expression"),
    )
}

pub fn parse_expression(pair: Pair<Rule>) -> Expression {
    match pair.as_rule() {
        Rule::if_expr => parse_if_else(pair),
        Rule::pipelined_expression => parse_pipelined_expression(pair),
        _ => pratt::parse_expr(pair),
    }
}

pub fn parse_pipelined_expression(pair: Pair<Rule>) -> Expression {
    let mut inner = pair.into_inner();

    let source = parse_stream_source(inner.next().unwrap());
    let operations = parse_pipeline_operations(&mut inner);

    Expression::StreamExpression(StreamExpression {
        source: Box::new(source),
        operations,
    })
}

pub fn parse_stream_source(pair: Pair<Rule>) -> Expression {
    let next = pair.into_inner().next().unwrap();
    match next.as_rule() {
        Rule::constructor_call => parse_constructor_call(next),
        _ => {
            panic!(
                "Yes, very dirty here... Unexpected rule in stream source: {:?}",
                next.as_rule()
            )
        }
    }
}

fn parse_pipeline_operations(pairs: &mut Pairs<Rule>) -> Vec<PipelineOperation> {
    let mut operations = Vec::new();
    for pair in pairs {
        operations.push(parse_pipeline_operation(pair));
    }
    operations
}

fn parse_pipeline_operation(pair: Pair<Rule>) -> PipelineOperation {
    match pair.as_rule() {
        Rule::map_operation => parse_map_operation(pair),
        _ => panic!("Unexpected rule in block: {:?}", pair.as_rule()),
    }
}

fn parse_map_operation(pair: Pair<Rule>) -> PipelineOperation {
    Map(parse_expression(pair.into_inner().next().unwrap()))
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
    let name = expect_string(&mut inner);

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

fn expect_string(inner: &mut Pairs<Rule>) -> String {
    inner.next().unwrap().as_str().to_string()
}
