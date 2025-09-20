use kahuna_compiler::ast::basics::{Assignment, BlockOrExpression, Expression, File};
use kahuna_compiler::ast::functions::{Argument, FunctionCall, FunctionDeclaration, Parameter};
use kahuna_compiler::parse_file;

mod common;

#[test]
fn parses_simple_binary_function() {
    // Arrange
    let source = "add = (a: int, b: int): int -> a + b";

    let expected = File {
        module_declaration: None,
        function_declarations: vec![FunctionDeclaration {
            name: "add".to_string(),
            parameters: vec![
                Parameter {
                    name: "a".to_string(),
                    ty: "int".to_string(),
                },
                Parameter {
                    name: "b".to_string(),
                    ty: "int".to_string(),
                },
            ],
            return_type: "int".to_string(),
            body: BlockOrExpression::Expression(Expression::Binary {
                op: "+".to_string(),
                lhs: Box::new(Expression::Identifier("a".to_string())),
                rhs: Box::new(Expression::Identifier("b".to_string())),
            }),
        }],
    };

    // Act
    let parsed = parse_file(source).expect("parse failed");

    // Assert
    assert_eq!(parsed, expected, "{}", common::serialize_to_ron(&parsed));
}

#[test]
fn parses_recursive_fibonacci_with_if_else() {

    // Arrange
    let source = r#"
fib = (n: int, b: bool): int ->
  if n < 2 then
    n
  else
    a = fib(n - 1)
    b = fib(n - 2)
    a + b
"#;

    let expected = File {
        module_declaration: None,
        function_declarations: vec![
            FunctionDeclaration {
                name: "fib".to_string(),
                parameters: vec![
                    Parameter { name: "n".to_string(), ty: "int".to_string() },
                    Parameter { name: "b".to_string(), ty: "bool".to_string() },
                ],
                return_type: "int".to_string(),
                body: BlockOrExpression::Block {
                    assignments: Vec::new(),
                    result: Expression::If {
                        condition: Box::new(Expression::Binary {
                            op: "<".to_string(),
                            lhs: Box::new(Expression::Identifier("n".to_string())),
                            rhs: Box::new(Expression::Number("2".to_string())),
                        }),
                        then: Box::new(BlockOrExpression::Block {
                            assignments: vec![],
                            result: Expression::Identifier("n".to_string()),
                        }),
                        else_: Box::new(BlockOrExpression::Block {
                            assignments: vec![
                                Assignment {
                                    name: "a".to_string(),
                                    ty: None,
                                    value: Expression::FunctionCall(FunctionCall {
                                        name: "fib".to_string(),
                                        arguments: vec![Argument {
                                            name: None,
                                            value: Expression::Binary {
                                                op: "-".to_string(),
                                                lhs: Box::new(Expression::Identifier("n".to_string())),
                                                rhs: Box::new(Expression::Number("1".to_string())),
                                            },
                                        }],
                                    }),
                                },
                                Assignment {
                                    name: "b".to_string(),
                                    ty: None,
                                    value: Expression::FunctionCall(FunctionCall {
                                        name: "fib".to_string(),
                                        arguments: vec![Argument {
                                            name: None,
                                            value: Expression::Binary {
                                                op: "-".to_string(),
                                                lhs: Box::new(Expression::Identifier("n".to_string())),
                                                rhs: Box::new(Expression::Number("2".to_string())),
                                            },
                                        }],
                                    }),
                                },
                            ],
                            result: Expression::Binary {
                                op: "+".to_string(),
                                lhs: Box::new(Expression::Identifier("a".to_string())),
                                rhs: Box::new(Expression::Identifier("b".to_string())),
                            },
                        }),
                    },
            }}
        ],
    };

    // Act
    let parsed = parse_file(source).expect("parse failed");

    // Assert
    assert_eq!(parsed, expected, "{}", common::serialize_to_ron(&parsed));
}
