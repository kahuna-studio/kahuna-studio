use kahuna_compiler::ast::basics::{BlockOrExpression, Expression, File, Literal};
use kahuna_compiler::ast::functions::FunctionDeclaration;
use kahuna_compiler::parse_file;

mod common;

#[test]
fn parses_valid_number_literals() {
    let valid_numbers = vec![
        "0",
        "123",
        "123456",
        "-123456",
        "1_000",
        "12_345_678",
        "-12_345_678",
        "0.123",
        "0.123456",
        "0.123_456",
        "-0.123_456",
        ".123",
        "123.456_789",
        "-123.456_789",
    ];

    for number_literal in valid_numbers {
        let source = format!("let x = (): float -> {}", number_literal);
        let expected = File {
            module_declaration: None,
            function_declarations: vec![FunctionDeclaration {
                name: "x".to_string(),
                parameters: vec![],
                return_type: "float".to_string(),
                body: BlockOrExpression::Expression(Expression::Literal(Literal::Number(
                    number_literal.to_string(),
                ))),
            }],
        };

        let parsed = parse_file(&source).expect(&format!("parse failed for '{}'", number_literal));
        assert_eq!(parsed, expected, "Failed for literal: {}", number_literal);
    }
}

#[test]
fn rejects_invalid_number_literals() {
    let invalid_numbers = vec![
        "1.",       // trailing dot
        "1__000",   // double underscore
        "_123",     // leading underscore
        "123_",     // trailing underscore
        "12_34",    // underscore not every 3 digits
        "1_234_56", // Wrong underscores in integer part
        "1234_567", // Wrong underscores in integer part
        "0.12_34",  // Wrong underscores in fraction part
        "0.123_45_6", // Wrong underscores in integer part
        "0.123_4567", // Wrong underscores in integer part
        "-1.",      // minus with trailing dot
        "123._456", // invalid underscore around dot
        ".123.",    // trailing dot after fraction
        "1234.000_1", // Mixing underscores and no underscores
        "1_234.0001", // Mixing underscores and no underscores
    ];

    for number_literal in invalid_numbers {
        let source = format!("let x = (): float -> {}", number_literal);
        let parsed = parse_file(&source);
        assert!(
            parsed.is_err(),
            "Expected parse failure for '{}'",
            number_literal
        );
    }
}
