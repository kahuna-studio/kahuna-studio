# Identifiers

- snake_case for variables, enum values, function and method names
- Pascal_Snake_Case for types, type aliases, enums, classes
- ALL_CAPS for built-in values

# Variables

    let x = true
    let y: double = 42.0

- All variables are immutable

# Built-in values

    PI
    AUDIO_RATE
    CONTROL_RATE

# Control structures

if/else clauses are expressions (they return a value). Thus, the else is mandatory.

    if x == 42 then "equals 42" else "something else"
    x == 42 ? "equals 42" : "something else"
    x == 42
      ? "equals 42"
      : "something else"

if or else branches may contain blocks (which are optional sequences of assignments followed by a mandatory expression)

    if x == 42 then
      let message = "equals 42"
      message
    else
      "something else"

# Comments

    # This is a comment
    let a = b # This as well
    (* This...
      is a multi-line comment
      an needs to be closed *)
    (* Also when (* nested *) they have to be sineValueproperly blosed *)

