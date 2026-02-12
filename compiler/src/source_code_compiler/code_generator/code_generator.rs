use crate::source_code_compiler::ast::basics::{Expression, File};
use crate::source_code_compiler::ast::functions::ConstructorCall;
use crate::source_code_compiler::ast::streams::{StreamExpression, StreamOperation};
use std::fmt::Write;

pub struct CodeGenerator {
    struct_field_code: String,
    new_method_code: String,
    process_method_code: String,
    temporary_field_index: u16
}

impl CodeGenerator {
    pub fn new() -> Self {
        Self {
            struct_field_code: String::new(),
            new_method_code: String::new(),
            process_method_code: String::new(),
            temporary_field_index: 0
        }
    }

    pub fn generate(&mut self, file: &File) -> String {

        let module = file.module_declaration.as_ref().unwrap();

        self.sf("use rand::Rng;");
        self.sf("");
        self.sf(&format!("pub struct {} {{", self.to_module_struct_name(&module.name)));

        self.nm(&format!("impl {} {{", self.to_module_struct_name(&module.name)));
        self.nm("");

        self.nm("  pub fn new(max_buffer_size: usize) -> Self {");
        self.nm("    Self {");

        self.pm("  pub fn process(&mut self, buffer_size: usize, _output: &mut [f32]) {");

        for assignment in &module.assignments {

            // Not needed if value is output. In that case the variable is injected by parameter and changed
            //self.sf(&format!("  {}: Vec<f32>,", self.to_var_name(assignment.name.clone())));

            // Not needed if value is output. In that case the variable is injected by parameter and changed
            //self.nm(&format!("      {}: vec![0.0f32; buffer_size],", self.to_var_name(assignment.name.clone())));

            self.pm("");
            self.pm(&format!("    // assignment: {}", assignment.name.clone()));
            self.pm("");

            match &assignment.value {
                Expression::StreamExpression(stream_expr) => {
                    self.generate_stream_expression(stream_expr, 2);
                }
                _ => {
                    panic!("Can only assign stream expressions so far")
                }
            }
            self.pm(&format!("    {}.copy_from_slice(&self.__tmp{}[..buffer_size]);", self.to_var_name(assignment.name.clone()), self.temporary_field_index));
            self.pm("");
        }

        self.sf("}");
        self.sf("");
        
        self.nm("    }");
        self.nm("  }");
        self.nm("");

        self.pm("  }");
        self.pm("");
        self.pm("  pub fn random(min: f32, max: f32) -> f32 {");
        self.pm("    let mut rng = rand::thread_rng();");
        self.pm("    rng.gen_range(min..=max)");
        self.pm("  }");
        self.pm("}");
        self.pm("");

        format!("{}{}{}", self.struct_field_code, self.new_method_code, self.process_method_code)
    }

    fn generate_stream_expression(&mut self, stream: &StreamExpression, indent: usize) {
        let prefix = "  ".repeat(indent);

        match &*stream.source {
            Expression::ConstructorCall(cons) => {
                self.generate_constructor_call(cons, indent);
            }
            Expression::FunctionCall(fun) => {
                self.pm(&format!("{}// function call: {:?}", prefix, fun));
            }
            Expression::Identifier(name) => {
                self.pm(&format!("{}let {} = ...;", prefix, name));
            }
            _ => {
                self.pm(&format!("{}// unhandled expression {:?}", prefix, stream));
            }
        }

        for op in &stream.operations {
            match op {
                StreamOperation::Map(expr) => {
                    self.generate_map_expression(expr, indent);
                }
                StreamOperation::Filter(expr) => {
                    self.pm(&format!("{}// filter operation {:?}", prefix, expr));
                }
            }
        }
    }

    fn generate_constructor_call(&mut self, constructor_call: &ConstructorCall, indent: usize) {
        let prefix = "  ".repeat(indent);
        
        self.pm(&format!("{}// constructor call: {:?}", prefix, constructor_call));
        
        self.temporary_field_index = self.temporary_field_index + 1;
        self.sf(&format!("  __tmp{}: Vec<f32>,", self.temporary_field_index));
        self.nm(&format!("      __tmp{}: vec![0.0f32; max_buffer_size],", self.temporary_field_index));

        self.pm(&format!("{}for i in 0..buffer_size {{", prefix));
        self.pm(&format!("{}  self.__tmp{}[i] = 0.0;", prefix, self.temporary_field_index));
        self.pm(&format!("{}}}", prefix));
        self.pm("");
    }

    fn generate_map_expression(&mut self, expression: &Expression, indent: usize) {
        let prefix = "  ".repeat(indent);
        self.pm(&format!("{}// map operation: {:?}", prefix, expression));
        self.pm(&format!("{}for i in 0..buffer_size {{", prefix));
        self.pm(&format!("{}  self.__tmp{}[i] = WhiteNoiseModule::random(-1.0, 1.0);", prefix, self.temporary_field_index));
        self.pm(&format!("{}}}", prefix));
        self.pm("");
    }

    fn sf(&mut self, line: &str) {
        writeln!(self.struct_field_code, "{}", line).unwrap();
    }

    fn nm(&mut self, line: &str) {
        writeln!(self.new_method_code, "{}", line).unwrap();
    }

    fn pm(&mut self, line: &str) {
        writeln!(self.process_method_code, "{}", line).unwrap();
    }

    fn to_var_name(&self, identifier: String) -> String {
        identifier.replacen("~", "_", 1)
    }

    fn to_module_struct_name(&self, module_name: &String) -> String {
        format!("{}Module", module_name.replace("_", ""))
    }
}
