# Ports

A **port** is a named input or output of a module, connected to a stream. Ports define:

- **Name**: The variable identifier for the port.
- **Stream Type**: Continuous (`~`), Control (`@`), or Event (`$`).
- **Value Type**: The type of values carried by the stream (e.g., `float`, `Midi<NoteOn|NoteOff>[]`).
- **Rate**: The processing rate of the stream (`audioRate` or `controlRate`).
- **Range** (for numeric types): Minimum and maximum values.
- **Interpolation** (for control streams): Method for smooth transitions.
- **Default Value** (optional): Used if no external connection is provided.

### Port Declaration Syntax

    <name>: <type> [<rate>] [<interpolation>] [= default]

- **Examples**:
    

    module Filter:

      inputs:
        @cutoff: float(20.0, 20000.0) controlRate linear(maxStep=100.0) = 1000.0
        @resonance: float(0.0, 1.0) controlRate step = 0.5
        $NoteEvents: Midi<NoteOn|NoteOff>[]

      outputs:
        ~out: Audio
        $NotesOut: Midi<NoteOn|NoteOff>[]

### Notes:

- **Control Streams:** Can be accessed without `@` inside pipelines: `* cutoff` refers to the current value.
- **Event Streams:** Types define allowed events; the compiler automatically filters incoming events.
- **Defaults:** Only mandatory for inputs; outputs typically do not need a default.
- **Interpolation:** Named parameters allow customization per port, e.g., `linear(maxStep=100.0)`.

---

## Port Type Aliases

Common port types can be defined as **aliases** for reuse:

    alias Audio = float(-1.0, 1.0) audioRate
    alias Control = float(0.0, 1.0) controlRate

You can override parameters of aliases if needed:

    @volume: Control = 0.8         # Uses default Control range and rate
    ~sig: Audio controlRate = 0.0  # Overrides rate to controlRate

---

## Example: White Noise Module

    module WhiteNoise:

        outputs:
            ~out: Audio

        ~out = ~Audio()
            |> random(-1.0, 1.0)

- `~out` is a continuous audio stream.
- `~Audio()` creates a stream of zeros.
- The `|> random(-1.0, 1.0)` operator maps a random value to each frame of the stream.

---

## Summary

- **Modules** are reusable processing units.
- **Streams** carry data between ports and modules; they can be continuous, control, or event streams.
- **Ports** declare the interface of modules with names, types, rates, ranges, interpolation, and defaults.
- **Aliases** simplify type declarations and provide consistent defaults.
- Control streams support **syntactic sugar** for accessing the current value in pipelines.
- Event streams are typed, and the compiler automatically filters events based on their type.

This design provides a **declarative, compact, and flexible** interface for building complex audio and MIDI processing pipelines in Kahuna.
