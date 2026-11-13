# Kahuna Studio

Build electronic instruments by patching. Play them, and export them as VST3/CLAP plugins or standalone programs.

- **Modular:** wire units together like in a modular synthesizer. Cables carry audio, control values and events.
  Synthesizers, effects and sequencers are all patches.
- **From patch to plugin:** no plugin or host code to write. The Studio generates it.
- **Diffable and AI-friendly:** a patch is plain text. Changes show up as readable diffs, and AI tools can create and
  modify patches as well as the Studio can.
- **Rust:** units are plain Rust, and so is everything that is generated.

Kahuna Studio is my personal audio playground, and it is getting somewhere. The state is described [below](#current-state).

![Start Screen](start-screen-screenshot.png)

---

## Basic concept

- Instruments are patches that wire together units (think of a modular synthesizer): modules, converters and value
  operators, taken from libraries such as the standard library `kahuna-std`.
- Patches are defined visually and stored as `patch.json`, a readable text format that diffs and merges well.
- **Kahuna** is the name of what sits underneath: the formats and the source code that describe an instrument and its
  units. `instrument.toml`, `patch.json` and `kahuna-library.json` are specified in Kahuna, with more to follow. A
  Kahuna instrument is built from Kahuna libraries.
- The [Kahuna Compiler](https://codeberg.org/kahuna-studio/kahuna-compiler) turns a Kahuna instrument into a Rust crate
  and a standalone program. Plugins (VST3, CLAP) are planned.
- Units are plain Rust today. Kahuna source code, a statically typed, stateless functional reactive language for
  writing them, is a later step (see the preview below).
- The Studio combines a visual patch editor and a UI editor. A code editor for modules follows with Kahuna source code.
- Planned: one application that bundles the Studio, a tool to load the compiler version a project needs, a package
  manager and a CLI, with no external dependencies.

---

## Current state

What works today:

- On the command line, the Kahuna Compiler turns an instrument (basically a patch) into a Rust crate
  that compiles to a standalone executable with MIDI input and audio output.
- A standard library, `kahuna-std`, with very few modules to get some sound already (a sine oscillator, an ADSR
  envelope), MIDI converters and arithmetic, comparison and mixing operators.
- Kahuna Studio has some basic functionality to create, open and change instruments. Besides that it is in a very
  experimental state so far (code editor, visual patch editor, starting the instrument). 
- At first I put a lot of effort into the design and implementation of the DSL Kahuna. So the front end for Kahuna
  source code is roughly in place: grammar, parser, AST and serializers. I decided to go with Rust modules first to get
  faster results. So this has been de-prioritized.

Open, roughly in the order I intend to tackle it:

- Create and edit patches from the Studio
- Create a good basic stock of modules for the standard library
- Plugin export with exposed parameters for host automation
- a UI designer for instruments
- presets,
- a package manager,
- code generation from Kahuna source code and Kahuna Studio as Kahuna IDE.

---

## Patch example

![Visual Patch Editor](visual-patch-editor-screenshot.png)

---

## Kahuna source code (design preview)

Units are currently written in Rust. This is how I would like to write them eventually. Parser and AST are implemented
in the [Kahuna Compiler](https://codeberg.org/kahuna-studio/kahuna-compiler), which also holds the documentation;
generating Rust from it is not connected yet, and it has the lowest priority for now.

    module Sine_Osc:

      inputs:
        @frequency:    frequency(20Hz..20_000Hz) = 440Hz   # Vars prefixed by @ are control streams 
        @detune:       frequency(-20Hz..20Hz) = 0Hz
        @phase_offset: control = 0.0                       # 'control' is a type alias for float(0.0..1.0, control_rate)
        @amplitude:    control = 1.0

      outputs:
        ~output: audio                                     # ~ is for continuous streams; 'audio' is an alias for float(-1.0..1.0, audio_rate) 

      ~output = Audio_Rate_Phase(frequency + detune)       # Current control stream values can be accessed directly by leaving out the @
        |> phase -> phase + phase_offset                   # |> means 'map'.
        |> phase -> sin(phase * 2 * PI)
        |> sine_value -> sine_value * amplitude

---

    module Adsr_Envelope:

      inputs:
        @attack:  time = 10ms
        @decay:   time = 100ms
        @sustain: control = 1.0
        @release: time = 200ms
        @gate:    boolean = false

      outputs:
        @envelope: control(audio_rate)                  # Rate can be overwritten

                                                        # Module body consists only of assignment

      let $transitions = @gate                          # $ is for event streams
        |> buffer(1, false)                             # Buffer size: 1, start value: false; Short for x -> buffer(1, false, x); Stream value becomes a tuple.
        |$ last, current -> last != current             # |$ transforms a continuous or control stream into an event stream, emitting when the condition is met.
        |> _, current -> current                        # Tuple deconstruction with _ for unused values
        |> transition -> transition ? Transitions.note_on : Transitions.note_off

      @envelope = $transitions.to_audio_rate_control()  # Transforms an event stream to a control stream at audio rate. Type is now optional<Transition>
        |=                                              # Splits up the stream by matching its value or type
          |? some(note_on)  -> project_at_audio_rate linear(0,0, 1.0, attack) + linear(1.0, sustain, decay)  # Projections calculate future values
          |? some(note_off) -> project_at_audio_rate linear_to(0.0, release)
          |? none -> 0.0

    enum Transition:
      note_on,
      note_off

---

    module Midi_Echo

      inputs:
        $midi_in: midi(Note_On | Note_Off)              # Plugged in midi stream will be filtered by type

      outputs:
        $midi_out: midi(Note_On | Note_Off)

      $midi_out = $midi_in
        |- midi_messages -> midi_messages               # Branching out into 4 branches, optionally with a time offset
        |-3beat midi_messages -> midi_messages.map(midi_message -> midi_message{ note_number: * 2, velocity: * 0.7  })
        |-6beat midi_messages -> midi_messages.map(midi_message -> midi_message{ note_number: * 4, velocity: * 0.5  })
        |-9beat midi_messages -> midi_messages.map(midi_message -> midi_message{ note_number: * 8, velocity: * 0.3  })
        : concat                                        # Function to merge back the branches.  


---

## Design principles & philosophy

### 1. Focus & Minimalism

How can we achieve focus, productivity, and joy in creative work?

Focus means putting energy into what truly matters and avoiding distractions that do not contribute to artistic
expression.

- I want irrelevant or nonsensical options to be removed.
- I want commonly necessary choices to be streamlined.
- I want full control when necessary.

#### Concrete applications:
- I want to download, install, and start immediately, with everything I need included, so I do not have to evaluate or
  configure extra components.
- I want to be able to use components like the compiler, package manager, etc., separately in my own individual setup
  if desired.
- I want to start patching modules visually without learning a new programming language.
- I want to be able to dive into code and program my own modules when needed.
- I want my code to be minimal and free of unnecessary noise, without sacrificing expressiveness.
- I want type inference to reduce boilerplate while keeping the system safe and predictable.
- I want strict code formatting rules to be enforced, reducing friction and style discussions.

### 2. Engineering Excellence & Reliability

The system is designed around established software engineering principles and practices, such as functional programming,
reactive streams, type safety, and composable abstractions.  
I want these principles to provide a robust foundation so that users can experiment freely while knowing that the
system enforces correctness and consistency.

#### Concrete applications:

- I want my code to be stateless and immutable, so behavior is deterministic and composable.
- I want visual patches to be stored in a diffable, readable text format, making functional changes easy to track and
  collaborate on.
- I want purely visual aspects of the patch representation to be separated from semantic functionality, so changes in
  the visual layout do not affect the traceability of functional changes.
- I want static typing and validation to catch errors before audio runs.
- I want to use the computer to automate what does not need my decisions like installing required packages or compiler
  versions, exporting plug-ins, etc.
- I want clear, actionable error messages that guide me to correct issues.

### 3. Aesthetics & Usability

The experience of creating should feel pleasurable, intuitive, and inspiring. Beauty is not a luxury—it is an essential
part of the tool’s philosophy.

#### Concrete applications:
- I want a clean, elegant, and consistent UI that makes working with modules intuitive and enjoyable.
- I want the interface to look and feel good, providing clarity and a sense of flow.
- I want the interface to support creativity naturally, balancing aesthetics, ergonomics, and usability.

---

## Technology

- The Kahuna Compiler is written in Rust and compiles Kahuna to Rust code.
- Kahuna Studio consists of a frontend written in TypeScript and Angular, embedded in a Tauri application. The
  backend is written in Rust.

---

## Installation

Follow the instructions in [./ide/readme.md](./ide/readme.md) to install the Kahuna Studio.

---

## Documentation

[See the compiler repository](https://codeberg.org/kahuna-studio/kahuna-compiler): instrument format, architecture and
language documentation.

---

## License

[MIT](./license.md)