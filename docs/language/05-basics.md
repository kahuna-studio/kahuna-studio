# Identifiers

- camelCase for variables, enum values, function and method names
- PascalCase for types, type aliases, enums, classes
- ALL_CAPS for built-in values

# Variables

    x = true
    y: double = 42.0

- All variables are immutable

# Built-in values

    PI
    AUDIO_RATE
    CONTROL_RATE
    TIME_START

# Control structures

if/else clauses are expressions (they return a value). Thus, the else is mandatory.

    if x == 42 then "makes sense" else "makes no sense"

if or else branches may contain blocks (which are optional sequences of assignments followed by a mandatory expression)

    if x == 42 then
      message = "makes sense"
      message
    else
      "makes no sense"

# Comments

    // This is a commen
    a = b // This as well
    (* This...
      is a multi-line comment
      an needs to be closed *)
    (* Also when (* nested *) they have to be properly blosed *)

