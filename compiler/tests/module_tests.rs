use kahuna_compiler::ast::basics::{Assignment, Expression, File};
use kahuna_compiler::ast::functions::{Argument, ConstructorCall, FunctionCall};
use kahuna_compiler::ast::modules::{ClassType, ModuleDeclaration, OutputPort, TypeParameter};
use kahuna_compiler::ast::streams::{PipelineOperation, StreamExpression};
use kahuna_compiler::parse_file;

mod common;
#[test]
fn parses_simple_module_with_output() {
    // Arrange
    let source = r#"
module WhiteNoise:

  outputs:
    ~output: Signal<AudioRate>

  ~output = Signal<AudioRate>()
    |> random(-1.0, 1.0)
"#;

    let expected = File {
        module_declaration: Some(ModuleDeclaration {
            name: "WhiteNoise".to_string(),
            outputs: vec![
                OutputPort {
                    name: "~output".to_string(),
                    ty: ClassType {
                        name: "Signal".to_string(),
                        type_parameters: vec![
                            TypeParameter {
                                name: "AudioRate".to_string()
                            }
                        ]
                    }
                }
            ],
            assignments: vec![
                Assignment {
                    name: "~output".to_string(),
                    ty: None,
                    value: Expression::StreamExpression(StreamExpression {
                        source: Box::new(Expression::ConstructorCall(ConstructorCall {
                            ty: ClassType {
                                name: "Signal".to_string(),
                                type_parameters: vec![
                                    TypeParameter {
                                        name: "AudioRate".to_string()
                                    }
                                ]
                            },
                            arguments: vec![],
                        })),
                        operations: vec![
                            PipelineOperation::Map(Expression::FunctionCall(FunctionCall {
                                name: "random".to_string(),
                                arguments: vec![
                                    Argument {
                                        name: None,
                                        value: Expression::Number("-1.0".to_string()),
                                    },
                                    Argument {
                                        name: None,
                                        value: Expression::Number("1.0".to_string()),
                                    }
                                ],
                            }))
                        ],
                    }),
                }
            ]
        }),
        function_declarations: vec![],
    };

    // Act
    let parsed = parse_file(source).expect("parse failed");
    dbg!(&parsed);

    // Assert
    assert_eq!(parsed, expected, "{}", common::serialize_to_ron(&parsed));
}
