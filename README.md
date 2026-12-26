Welcome to my personal audio playground — a space where I explore ideas around designing an audio DSL, building tools 
around it, and seeing how far curiosity can take the whole system.

---

# Kahuna Studio

Kahuna Studio is a workspace for building interactive audio instruments in its very early state.

---

## Basic concept

- Instruments are patches that wire together modules (think of modular synthesizer).
- Patches are defined visually, backed by a readable textual representation.
- The Studio is planned to combine a visual patch editor, a UI editor, and a module code editor.
- Instruments can be exported as standalone executables or as DAW plugins.
- Kahuna Studio is planned to include the workspace, a tool to load different compiler versions as required by the 
  concrete projects or libraries, and a package manager – all bundled in a single application with
  no external dependencies.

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

### 2. Engineering Excellence & Reliability

The system is designed around established software engineering principles and practices, such as reactive streams, 
type safety, and composable abstractions.  
I want these principles to provide a robust foundation so that users can experiment freely while knowing that the
system enforces correctness and consistency.

#### Concrete applications:

- I want visual patches to be stored in a diffable, readable text format, making functional changes easy to track and
  collaborate on.
- I want purely visual aspects of the patch representation to be separated from semantic functionality, so changes in 
  the visual layout do not affect the traceability of functional changes.
- I want validation to catch errors before audio runs.
- I want to use the computer to automate what does not need my decisions like installing required packages or compiler 
  versions, exporting plug-ins, etc.
- I want clear, actionable error messages that guide me to correct issues.

### 3. Aesthetics & Usability

The experience of creating should feel pleasurable, intuitive, and inspiring. Beauty is not a luxury—it is an essential
part of the tool’s philosophy.

#### Concrete applications:
- I want a clean, elegant, and consistent UI that makes working with instruments intuitive and enjoyable.
- I want the interface to look and feel good, providing clarity and a sense of flow.
- I want the interface to support creativity naturally, balancing aesthetics, ergonomics, and usability.

---

## Technology

- The Studio frontend is written in TypeScript with React. It is embedded in a Tauri application whose backend is
  written in Rust.
- The window has no title bar of its own: the toolbar drags it and, on Windows and Linux, holds the buttons to
  minimize, maximize and close it. macOS keeps its native buttons, placed inside the toolbar. The macOS window
  settings are in `src-tauri/tauri.macos.conf.json`, which replaces the whole window list of `tauri.conf.json`, so
  changes to the window have to be made in both files.
- The Kahuna compiler lives in a separate repository:
  [github.com/kahuna-studio/kahuna-compiler](https://github.com/kahuna-studio/kahuna-compiler). The Studio runs it as
  a process: `catalog` for the units a patch can use, `analyze` for the errors of a patch, `live` to play an
  instrument. It takes the executable named by the environment variable `KAHUNA_COMPILER`, else `kahuna-compiler`
  from the `PATH`. In a browser (`npm run dev`) mocks take its place.
- The patch is held in the format of the compiler's `patch.json` (`src/patching/domain/Patch.ts`). Opening an
  instrument reads its `patch.json` and asks the compiler for the catalog. An instrument without the file shows
  `src/patching/domain/defaultPatch.json`.
- Ctrl + S (⌘ S on macOS) saves the patch of an instrument; examples are read-only. `patch.json` is written with
  two spaces of indentation, fields in the order they were read, including those the Studio does not know. Numbers
  are written in their shortest form (`1.0` becomes `1`), which means the same to the compiler.
- Node positions are kept in `patch.layout.json`, apart from the patch, so that moving a node leaves `patch.json`
  unchanged. The first edit of a patch stores the positions of all nodes as they are drawn, so that those placed
  automatically stay where they are:
  ```json
  { "nodes": { "adsr_0": { "x": 240, "y": 80 } } }
  ```
  Positions are keyed by node id and relative to the enclosing region.
- The patch is drawn with [React Flow](https://reactflow.dev), used only in `src/patching/presentation`: units with
  the ports the catalog names, regions as frames around their nodes, modulations as dashed cables. Nodes without a
  stored position are placed automatically (`patchLayout.ts`). The canvas can be panned and zoomed.
- Editing a patch:
  - A click on empty canvas, also inside of a region, or `/` opens the catalog. Typing filters it, the arrow keys
    and Enter pick an entry, Escape closes it. The new node gets an id such as `sine_0`, a region starts with
    8 lanes.
  - Nodes and cables are selected by a click (Ctrl, ⌘ or Shift adds to the selection, Shift + drag draws a box).
    Nodes are moved by dragging; a region is selected and dragged by its header. A node belongs to the innermost
    region that holds its center when it is dropped.
  - Hovering a port or its name shows its stream, value type, range, enum options, whether it has to be connected,
    its default and the value of the patch. Range and options are shown where the catalog of the compiler has them.
  - A cable is drawn from one port to another, in either direction. While it is drawn, the ports that can take its
    other end are highlighted: those with the same kind of stream and value type, where a `number` takes and
    provides signals and parameters. A merge and an operator provide what is connected to them. A cable to a
    connected input replaces the one that fed it and keeps the modulations of the port; a variadic input has a free
    row `in` for another connection.
  - A cable dropped on empty canvas opens the catalog, narrowed to what has a port that fits. The new node is
    connected to the first such port. A region is not offered as the source of a cable, as its outputs feed only
    its own nodes.
  - F2 or a double click on the header of a node renames it: its cables, port values and position follow the new
    id.
  - Delete or Backspace removes the selected nodes and cables. A node takes its cables, port values and position
    with it; a region takes its nodes with it. The connections of a variadic input are numbered from 0 again.
  - Ctrl + Z undoes, Ctrl + Shift + Z or Ctrl + Y redoes (⌘ Z and ⌘ Shift + Z on macOS).
  - An input without a cable shows its value next to its name, if it can have one: `f32` and `bool` parameters of
    modules and inputs of operators. A value set in the patch is framed, else it is the default of the unit. A
    click on a number opens a field; Enter applies it, Escape or leaving the field discards it, and an empty field
    goes back to the default of the unit. A click on `true` or `false` switches the value.
  - While a cable from an `f32` signal or parameter is drawn, the `f32` parameters of modules show a second target
    `~`. A cable dropped there modulates the input instead of feeding it, with an amount of 1. An input without
    cable and value is given the default of the unit to start from.
  - The amount of a modulation stands on its cable and is changed like a value.
  - Whether a patch is valid is up to the compiler; apart from the fit of the ports while a cable is drawn, the
    editor does not check it.
- The compiler's `analyze` checks the patch when it is opened and after every change, saved or not; moving nodes is
  no change of the patch. One check runs at a time, and the marks of the previous one stay until it is done.
  - A node with an error is outlined, and its port or cable is coloured. A required input without a cable or value
    is one of these errors. Hovering a marked header or port shows the message.
  - All messages are listed above the patch, also those without a place in it. An entry that concerns a node brings
    it into view. A patch with errors can be saved.
  - If the patch cannot be checked, the reason is shown instead.
- Unsaved edits are marked on the patch. While there are any, no other instrument is opened and the window does not
  close; "Close instrument" in the details offers to discard them. "Save as" saves them into the copy. Quitting
  the app through the macOS menu is not guarded.
- Run (Ctrl + Enter, ⌘ Enter on macOS, or the button in the toolbar) plays the loaded instrument, examples
  included, with `kahuna-compiler live`; the same key cancels the start or stops it. It plays the patch as it
  is in the editor, saved or not.
  - Every change of the patch, undo and redo included, is sent to the running instrument as a whole; moving
    nodes is none. Changes made while it builds are sent once it plays. Running never saves.
  - A patch the instrument rejects leaves the last one playing. The status bar says so, and again once the patch
    is played; the output panel has the errors.
  - Ctrl + D (⌘ D on macOS), or “Demo” next to the Run button, plays a few demo notes.
  - A change of unit code needs a restart of the run.
  - The compiler builds the instrument below the Studio's cache directory, so nothing is written into the
    instrument. The first build of an instrument takes a few minutes.
  - The output panel below the toolbar shows the compiler's output while it builds, why an instrument could not
    be run or stopped on its own, and the errors of a patch that is not played. It opens by itself while
    building and for a run that fails. Ctrl + Shift + Enter (⌘ Shift + Enter) shows and hides it, Escape closes it.
  - Stopping, closing or switching the instrument and quitting the Studio end the compiler together with
    cargo and the host it has started.
  - The instrument plays on the devices selected in the settings: without a selection on the system's default
    audio devices and with no MIDI port. A changed selection applies to the next run. A selected device that is
    not connected keeps the instrument from starting. The level and MIDI indicators stay dark.
- The patch is not shown, and the reason is given instead, if the `kahuna` entry of the instrument does not admit
  the toolchain 0.1.0, if `patch.json` or `patch.layout.json` cannot be parsed, or if the compiler cannot deliver the catalog.

---

## Current state

| Feature                              | kahuna-compiler             | Kahuna Studio               |
|--------------------------------------|-----------------------------|-----------------------------|
| Workbench (keyboard, themes)         | –                           | ✅                          |
| Settings persistence                 | –                           | ✅                          |
| Instrument management                | ✅                          | ✅                          |
| Patching                             | ✅                          | ✅                          |
| Patch diagnostics                    | ✅                          | ✅                          |
| Audio and MIDI devices               | ✅                          | ✅                          |
| Standalone export                    | ✅                          | ❌                          |
| Running and live patching            | ✅                          | ✅                          |
| Standard units                       | ✅                          | ❌                          |
| Polyphony and unison                 | ✅                          | ❌                          |
| Custom units and libraries           | 🟡 only `kahuna-std` usable | ❌                          |
| Plugin export (VST3, CLAP)           | ❌                          | ❌                          |
| Automation parameters                | ❌                          | ❌                          |
| Presets                              | ❌                          | ❌                          |
| Patch format versioning              | ❌                          | ❌                          |
| Library versioning and compatibility | ❌                          | ❌                          |
| Toolchain version per instrument     | ✅                          | 🟡 written, not selectable  |
| Toolchain management                 | –                           | ❌                          |
| Instrument UI editor                 | –                           | ❌                          |
| Kahuna DSL                           | 🟡 parser only              | –                           |
| Module code editor                   | –                           | ❌                          |

✅ done · 🟡 partial · ❌ not yet · – not part of this component

---

## Installation

Before running Kahuna Studio, ensure the prerequisites are installed:

- Node.js (including npm): See https://docs.npmjs.com/downloading-and-installing-node-js-and-npm to install.
- Rust (including cargo): See https://rustup.rs to install.
- The system libraries required by Tauri: See https://tauri.app/start/prerequisites/.

- The Kahuna compiler, with its `catalog`, `analyze` and `live` commands. Build it in a checkout of its repository with
  `cargo build --release -p kahuna-compiler` and keep the checkout, as the compiler uses the crates next to its
  sources. Point `KAHUNA_COMPILER` to `target/release/kahuna-compiler`.

Then, from the repository root:

1. Install dependencies
    ```bash
    npm install
    ```
2. Start the Tauri app
    ```bash
    npm start
    ```

---

## License

MIT
