# Kahuna Compiler Architecture

The compiler is designed to:

- Generate Rust code (in progress)
- Power a Language Server (LSP) (to be done)
- Provide strong type safety (to be done)
- Support incremental compilation and caching (to be done)

---

# High-Level Compilation Pipeline

The compiler consists of multiple stages, separated by clear intermediate representations (IRs).

## Frontend 
- Module Parsing
- Interface Extraction
- Semantic Analysis
- Patch Parsing
- Graph Construction
- Global Type Checking

## Backend
- Optimization Phase
- Rust Code Generation
- LSP Integration

---

## 1. Module Parsing (Frontend)

**Input:** Module file  
**Output:** Module AST

Module files are parsed into an abstract syntax tree (AST).

Responsibilities:

- Syntax validation
- Error reporting with source locations (used by LSP)
- Building a structured AST representation


    Module File
         ↓
      Parser
         ↓
     Module AST


---

## 2. Interface Extraction (Frontend)

**Input:** Module AST  
**Output:** Module Interface

From the AST, a reduced representation is extracted:

- Module name
- Input ports (name, type, default value)
- Output ports (name, type)

This separation allows:

- Faster dependency handling
- Patch validation without full module reprocessing
- Fine-grained caching
- Efficient LSP queries

  Module AST
  ↓
  Interface Extraction
  ↓
  Module Interface

---

## 3. Semantic Analysis (Modules)

**Input:** Module Interface + AST  
**Output:** Checked Module

Per-module semantic checks:

- Duplicate port names
- Unknown or invalid types
- Internal consistency checks
- Early type constraint validation

After this stage, modules are registered in a central registry.

    Module Interface
        ↓
    Semantic Analysis
        ↓
    Checked Module
        ↓
    Module Registry

---

## 4. Patch Parsing

**Input:** Patch file  
**Output:** Patch AST

Patch files define:

- Module instantiations
- Port connections between instances

The patch parser is intentionally simple.

    Patch File
        ↓
    Patch Parser
        ↓
    Patch AST

---

## 5. Graph Construction

**Input:** Patch AST  
**Output:** Directed Graph

The patch AST is transformed into a directed graph representation:

- Nodes = module instances
- Edges = signal connections

  Patch AST
  ↓
  Graph Builder
  ↓
  Directed Graph

---

## 6. Global Type Checking

**Input:** Directed Graph + Module Registry  
**Output:** Typed Patch Graph

System-level validation includes:

- Port type compatibility
- Missing modules
- Invalid connections
- Multiple writers to single input
- Cycle detection (if required)
- Optional implicit conversions

The result is a fully typed intermediate representation (IR).

    Directed Graph + Module Interfaces
        ↓
    Type Checker
        ↓
    Typed Patch Graph

This IR is the central representation used by:

- Code generation
- LSP features
- Future optimizations

---

## 7. (Optional) Optimization Phase

Future optimization passes may include:

- Dead node elimination
- Constant folding
- Graph simplification
- Execution scheduling
- Static buffer layout decisions

---

## 8. Rust Code Generation

**Input:** Typed Patch Graph  
**Output:** Generated Rust Code

The code generator produces:

- Structs for module instances
- A topologically sorted processing function
- Typed signal flow
- Buffer handling logic

  Typed Patch Graph
  ↓
  Rust Code Generator
  ↓
  Rust Source Code

---

## 9. Language Server (LSP) Integration

The LSP reuses the same pipeline components:

- AST
- Module Interfaces
- Type Information
- Diagnostics
- Symbol tables

This guarantees consistency between:

- Compiler errors
- IDE diagnostics
- Autocompletion
- Hover information

The LSP does not reimplement compiler logic — it consumes the same analysis results.

---

# Caching Strategy

To support incremental builds, multiple stages are cacheable.

Cacheable layers:

- Parsed AST
- Extracted Module Interface
- Checked Module
- Typed Patch Graph
- Generated Rust code (optional)

Recommended cache keys:

- File content hash
- Module interface hash (for patch invalidation)
- Dependency graph hash

Goal:

- Changing a patch should not require reparsing all modules.
- Changing a module should only invalidate dependent patches.

---

# Architectural Overview (Mermaid)

    flowchart TD

        subgraph Module_Pipeline
            A[Module File]
            B[Parser]
            C[Module AST]
            D[Interface Extraction]
            E[Semantic Analysis]
            F[Module Registry]
        end

        subgraph Patch_Pipeline
            G[Patch File]
            H[Patch Parser]
            I[Patch AST]
            J[Graph Builder]
        end

        K[Type Checker]
        L[Typed Patch Graph]
        M[Rust Code Generator]
        N[LSP Layer]
        O[Cache Layer]

        A --> B --> C --> D --> E --> F
        G --> H --> I --> J --> K
        F --> K
        K --> L
        L --> M
        L --> N

        O -.-> B
        O -.-> E
        O -.-> K

---

# Design Principles

- Clear separation of parsing, semantics, and typing
- Stable intermediate representations
- Shared compiler core for CLI and LSP
- Incremental compilation support
- Strong type safety across module boundaries
- Future-proof for optimization passes
