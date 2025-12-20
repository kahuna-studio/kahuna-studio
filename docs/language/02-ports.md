# Ports

A **port** is a named input or output of a module, connected to a stream. Ports define:

- **Name:** The variable identifier for the port.
- **Stream Type:** Continuous (`~`), Control (`@`), or Event (`$`).
- **Value Type:** The type of values carried by the stream (e.g., `float`, `Midi<Note_On|Note_Off>[]`).
- **Rate:** The processing rate of the stream (`audio_rate` or `control_rate`).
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

    type audio = ~float(1.0..1.0) audio_rate
    type control = @float(0.0..1.0) control_rate    # Default value still required
    type midi = $Midi_Message[]

Common port types can be defined as **aliases** for reuse:

    type @My_Frequency_Range_Stream = @frequency(10Hz..100Hz) audio_rate

You can override parameters of aliases if needed:

    @volume: control = 0.8          # Uses default Control range and rate
    ~sig: audio control_rate = 0.0  # Overrides rate to control_rate

---

## Example: White Noise Module

    module White_Noise:

      outputs:
        ~out: audio

      ~out = Audio()
        |> random(-1.0..1.0)

- `~out` is a continuous audio stream.
- `Audio()` is a constructor for a continuous stream of zeros at audio rate.
- The `|> random(-1.0..1.0)` operator maps a random value to each frame of the stream.
