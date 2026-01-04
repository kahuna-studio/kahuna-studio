use kahuna_compiler::ast::basics::{Assignment, Expression, File, Literal, PortType, Range, Rate, StreamType, Type};
use kahuna_compiler::ast::functions::{Argument, ConstructorCall, FunctionCall};
use kahuna_compiler::ast::modules::{ModuleDeclaration, OutputPort};
use kahuna_compiler::ast::streams::{StreamOperation, StreamExpression};
use kahuna_compiler::{generate_code, parse_file};

mod common;

#[test]
fn parses_simple_module_with_output() {
    // Arrange
    let source = r#"
module White_Noise:

  outputs:
    ~output: audio

  ~output = Signal<Audio_Rate>()
    |> random(-1.0, 1.0)
"#;

    let expected = File {
        module_declaration: Some(ModuleDeclaration {
            name: "White_Noise".to_string(),
            outputs: vec![
                OutputPort {
                    name: "~output".to_string(),
                    stream_type: StreamType::Continuous,
                    port_type: PortType {
                        stream_type: StreamType::Continuous,
                        value_type: Type::Primitive("float".to_string()),
                        range: Some(Range { min: "-1.0".to_string(), max: "1.0".to_string() }),
                        rate: Some(Rate::AudioRate),
                        default_value: None,
                    }
                }
            ],
            assignments: vec![
                Assignment {
                    is_local: false,
                    name: "~output".to_string(),
                    ty: None,
                    value: Expression::StreamExpression(StreamExpression {
                        source: Box::new(Expression::ConstructorCall(ConstructorCall {
                            ty: Type::Parameterized {
                                name: "Signal".to_string(),
                                parameters: vec![
                                    Type::Named("Audio_Rate".to_string())
                                ]
                            },
                            arguments: vec![],
                        })),
                        operations: vec![
                            StreamOperation::Map(Expression::FunctionCall(FunctionCall {
                                name: "random".to_string(),
                                arguments: vec![
                                    Argument {
                                        name: None,
                                        value: Expression::Literal(Literal::Number("-1.0".to_string())),
                                    },
                                    Argument {
                                        name: None,
                                        value: Expression::Literal(Literal::Number("1.0".to_string())),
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

#[test]
fn transpile_simple_module_with_output() {
    // Arrange
    let source = r#"
module White_Noise:

  outputs:
    ~output: audio

  let ~output = Signal<Audio_Rate>()
    |> random(-1.0, 1.0)
"#;

    // Act
    let code = generate_code(source);
    println!("{}", &code);
}
