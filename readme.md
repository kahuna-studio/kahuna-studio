Welcome to my personal audio playground — a space where I explore ideas around designing an audio DSL, building tools 
around it, and seeing how far curiosity can take the whole system.

---

# Kahuna Studio

Kahuna Studio is a workspace for building interactive audio instruments in its very early state.


![Start Screen](start-screen-screenshot.png)

---

## Basic concept

- Instruments are patches that wire together modules (think of modular synthesizer).
- Patches are defined visually, backed by a readable textual representation.
- Modules are developed in a statically typed, stateless functional reactive programming language (FRP).
- The Studio combines a visual patch editor, the module code editor, as well as a UI editor.
- Instruments can be exported as standalone executables or as DAW plugins.
- Kahuna Studio includes the IDE/workspace, a tool to load different compiler versions as required by the 
  concrete projects or libraries, a package manager, and a CLI – all bundled in a single application with
  no external dependencies.

---

## Patch example

![Visual Patch Editor](visual-patch-editor-screenshot.png)

## Example code of modules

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

- The Kahuna compiler is written in Rust and compiles Kahuna code to Rust code.
- The Kahuna Studio consists of a frontend written in TypeScript and Angular, embedded in a Tauri application. The
  backend is written in Rust.

---

## Current state

Kahuna is currently in a very basic state. The core language definition is mostly in place, and basic editing in the 
Studio works, but compilation and execution are still minimal. 

The development so far follows the principle of achieving an early end-to-end integration, rather than fully developing
each subsystem in isolation. In other words, the goal is to have a thin but complete path from language definition to
execution, even if individual components are still minimal, rather than finishing one component completely while others
are unusable.

---

## Installation

Follow the instructions in [./ide/readme.md](./ide/readme.md) to install the Kahuna Studio.

---

## Language Documentation

[See the compiler repository](https://codeberg.org/kahuna-studio/kahuna-compiler#language-documentation)

---

## License

[MIT](./license.md)
