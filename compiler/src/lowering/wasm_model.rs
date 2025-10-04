#[derive(Debug)]
pub struct WasmModule {
    pub functions: Vec<Function>,
    pub exports: Vec<Export>,
    pub memories: Vec<Memory>,
    pub globals: Vec<Global>,
}

#[derive(Debug)]
pub struct Function {
    pub name: Option<String>,
    pub params: Vec<(Option<String>, ValueType)>,
    pub results: Vec<ValueType>,
    pub locals: Vec<(Option<String>, ValueType)>,
    pub body: Vec<Instruction>,
}

#[derive(Debug)]
pub struct Export {
    pub name: String,
    pub kind: ExportKind,
    pub index: usize,
}

#[derive(Debug)]
pub enum ExportKind {
    Func,
    Memory,
    Global,
}

#[derive(Debug)]
pub struct Memory {
    pub name: Option<String>,
    pub min_pages: u32,
    pub max_pages: Option<u32>,
}

#[derive(Debug)]
pub struct Global {
    pub name: Option<String>,
    pub mutable: bool,
    pub ty: ValueType,
    pub init: Instruction,
}

#[derive(Debug, Clone, Copy)]
pub enum ValueType {
    I32,
    I64,
    F32,
    F64,
}

#[derive(Debug)]
pub enum Instruction {
    // Control flow
    Block {
        name: Option<String>,
        body: Vec<Instruction>,
    },
    Loop {
        name: Option<String>,
        body: Vec<Instruction>,
    },
    If {
        name: Option<String>,
        then_instructions: Vec<Instruction>,
        else_instructions: Vec<Instruction>,
    },
    Br(u32),
    BrIf(u32),
    Return,

    // Function calls
    Call(u32),
    CallNamed(String),

    // Variables
    LocalGet(u32),
    LocalGetNamed(String),
    LocalSet(u32),
    LocalSetNamed(String),

    GlobalGet(u32),
    GlobalGetNamed(String),
    GlobalSet(u32),
    GlobalSetNamed(String),

    // Constants
    I32Const(i32),
    I64Const(i64),
    F32Const(f32),
    F64Const(f64),

    // Numeric ops (sample subset)
    I32Add,
    I32Sub,
    F32Add,
    F32Sub,
    F32Mul,
    F32Div,

    // Memory ops
    I32Load { offset: u32 },
    I32Store { offset: u32 },
    F32Load { offset: u32 },
    F32Store { offset: u32 },
}
