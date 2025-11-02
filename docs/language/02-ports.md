# Ports

A **port** is a named input or output of a module, connected to a stream. Ports define:

- **Name:** The variable identifier for the port.
- **Stream Type:** Continuous (`~`), Control (`@`), or Event (`$`).
- **Value Type:** The type of values carried by the stream (e.g., `float`, `Midi<NoteOn|NoteOff>[]`).
- **Rate:** The processing rate of the stream (`audioRate` or `controlRate`).
- **Range** (for numeric types): Minimum and maximum values.
- **Interpolation** (for control streams; optional): Method for smooth transitions.
- **Default Value:** (for control streams) Used if no external connection is provided.

### Port Declaration Syntax

    <name>: <streamType> [<rate>] [<interpolation>] [= default]

- **Examples**:
    

    module Filter:

      inputs:
        @cutoff: @frequency(20Hz..20_000Hz) controlRate linear(maxStep=100.0) = 1000.0
        @resonance: @float(0.0, 1.0) controlRate = 0.5
        $NoteEvents: (MidiNoteOn|MidiNoteOff)[]

      outputs:
        ~out: audio
        $NotesOut: (MidiNoteOn|MidiNoteOff)[]

### Notes:

- **Control Streams:** Can be accessed without `@` inside pipelines: `* cutoff` refers to the current value.
- **Defaults:** Only mandatory for inputs; outputs cannot have a default and must be assigned by the module code.

---

## Port Type Aliases

There are built-in port type aliases

    type audio = ~float(1.0..1.0) audioRate
    type control = @float(0.0..1.0) controlRate    # Default value still required
    type midi = $MidiMessage[]

Common port types can be defined as **aliases** for reuse:

    type myFrequencyRangeStream = @frequency(10Hz..100Hz) audioRate

You can override parameters of aliases if needed:

    @volume: control = 0.8         # Uses default Control range and rate
    ~sig: audio controlRate = 0.0  # Overrides rate to controlRate

---

## Example: White Noise Module

    module WhiteNoise:

      outputs:
        ~out: audio

      ~out = Audio()
        |> random(-1.0..1.0)

- `~out` is a continuous audio stream.
- `Audio()` is a constructor for a continuous stream of zeros at audio rate.
- The `|> random(-1.0..1.0)` operator maps a random value to each frame of the stream.
