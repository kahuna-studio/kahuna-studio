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
  concrete projects or libraries, a package manager, and a CLI – all bundled in a single application with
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
- The Kahuna compiler lives in a separate repository:
  [codeberg.org/kahuna-studio/kahuna-compiler](https://codeberg.org/kahuna-studio/kahuna-compiler).

### Code structure

`src/` is split into contexts, each with `domain`, `application`, `infrastructure` and `presentation` layers:

| Context | Content |
|---|---|
| `instrument-management` | Load instruments (recent, examples, new) and instrument details (saving, "save as", closing) |
| `patching` | Patch model and read-only patch view |
| `execution` | Run/stop button (disabled for now) and CPU indicator |
| `settings` | Theme, font size, audio and MIDI devices |
| `workbench` | Tile layout, keyboard navigation, status bar |
| `shared`, `infrastructure` | Result type, event bus, state store, React helpers |
| `app` | Composition root, where adapters are wired to services |

`src-tauri/` contains the Tauri backend. `app_files.rs` reads and writes the JSON files of the app in the config
directory. `devices.rs` lists the audio and MIDI devices (`cpal`, `midir`) for the `list_devices` command; on Linux
`cpal` needs the ALSA headers (`libasound2-dev`). `cpu.rs` measures the CPU load of the machine with the `sysinfo` crate (macOS, Windows, Linux) for the
`cpu_load` command. `instruments.rs` reads and writes `instrument.toml`, copies instrument
directories and writes the examples to the cache directory; it uses `kahuna-patch` and `kahuna-examples` from the
compiler repository. Both are pinned to the same compiler revision (`rev` in `src-tauri/Cargo.toml`), so format, examples and compiler agree. Update the
three `kahuna-*` dependencies together.

---

## Current state

The Studio is in a very early state. The instrument files of the Studio are connected; compiler and audio engine are
not. Inside the Tauri app, instruments are read from and written to disk (`TauriWorkspace`). In a browser
(`npm run dev`) the app runs against the in-memory `MockWorkspace`. The audio engine is simulated (`DemoAudioEngine`).

Implemented so far:

- Workbench: a grid of tiles (Load instruments, Instrument details, Patch, Settings, Keyboard shortcuts), navigated
  with the keyboard (`Alt + letter` jumps to a tile, `Alt + arrows` moves to the neighbouring tile; on macOS `Option`),
  plus toolbar and status bar.
- Instrument management: two tiles. "Load instruments" (`Alt + I`) shows the recent instruments as a list and the
  read-only examples as a grid, with buttons to open an instrument from disk and to create a new one (the form
  replaces the list until created or cancelled). "Instrument details" (`Alt + D`, available while an instrument is
  loaded) shows the details of the loaded instrument, "Save as…" and closing. Instruments are identified by
  `creator/handle`. A guard prevents losing unsaved changes when closing or switching instruments.
  While a form has unsaved changes (modified details, an edited "Save as…" form or an edited "New instrument" form),
  the user cannot leave its tile with `Alt + letter` or `Alt + arrows`; the status bar names the reason and the tile
  shakes. Saving, reverting or cancelling releases the lock. Views register a lock with `useNavigationLock` from the
  workbench.
  - All three forms have the same fields: name; creator handle, instrument handle and version; the parent directory
    with the full path of the instrument directory below it.
  - In the Tauri app the library reads `instrument.toml` of every recent instrument when it is shown and displays
    `creator/handle · version`. Instruments that were moved or deleted are removed from the list, instruments with an
    invalid `instrument.toml` are marked as invalid. Creating and editing details write `instrument.toml`.
  - "Save as…" copies the whole instrument directory (`patch.json`, local units, all other files) to the new
    location and writes the new details into the copy's `instrument.toml`. It works for examples and for your own
    instruments. The new location must not exist yet and must not be inside the source. Symbolic links in the source
    are refused. If copying fails, nothing is left at the new location.
  - Changing the handle of a saved instrument asks whether the directory is renamed after the handle or stays where
    it is. Choosing another parent directory moves the instrument there (the directory is named after the handle) without
    asking. The directory is moved as a whole, also across drives, and the instrument is loaded from the new place.
  - The examples come from the `kahuna-examples` crate. The app writes them to its cache directory at start and
    opens them read-only.
  - The recent list (paths with the last known name), the last used parent directory and the last creator handle are
    kept in `recent-instruments.json` in the config directory of the app (see "App files" below).
- Patch view: displays the patch of the loaded instrument as nodes and wires, with zoom and an optional grid. Patches
  cannot be edited yet. A new instrument starts with a default patch (MIDI input → voice manager → oscillator →
  audio output).
- Execution: the run/stop button is always disabled until the compiler and the audio engine are connected. The toolbar
  shows the CPU load of the machine, read by the backend command `cpu_load` once per second (in a browser, where it
  cannot be measured, it shows `CPU –`). Audio and MIDI indicators will return together with the engine.
- Settings: five themes (Velvet, Slate, Ember, Moss, Paper), font size, and the audio output, audio input, MIDI input
  and MIDI output. Each device kind has a select with the system default (for MIDI: "None") and the devices that are
  connected; "Refresh" lists them again. The last selection is stored in `settings.json` in the config directory of the
  app (see "App files" below) under the keys `audioOutput`, `audioInput`, `midiInput` and `midiOutput`, as the device
  name or `null` for the default. A stored device that is not connected stays selected and the settings show an
  error. The engine does not use the selection yet. In a browser no devices can be listed.
- App files: the Studio keeps `settings.json` and `recent-instruments.json` in the config directory of the user
  (`%APPDATA%\kahuna` on Windows, `~/Library/Application Support/kahuna` on macOS, `~/.config/kahuna` on Linux). The
  files are read once at start and written after every change by the backend commands `read_app_file` and
  `write_app_file` (`src-tauri/src/app_files.rs`), which accept plain file names only. In a browser (`npm run dev`)
  the data is kept in memory only and is gone after a reload. The browser's local storage is not used; settings and
  recent instruments saved there by earlier versions are not migrated.

Not implemented yet: `patch.json` is not read or written (every instrument shows the default patch), libraries
referenced by a relative path are not rewritten in a copy, patch editing, module code editor, UI editor, compilation,
audio output, export.

The development follows the principle of achieving an early end-to-end integration, rather than fully developing
each subsystem in isolation. In other words, the goal is to have a thin but complete path from instrument definition to
execution, even if individual components are still minimal.

---

## Installation

Before running Kahuna Studio, ensure the prerequisites are installed:

- Node.js (including npm): See https://docs.npmjs.com/downloading-and-installing-node-js-and-npm to install.
- Rust (including cargo): See https://rustup.rs to install.
- The system libraries required by Tauri: See https://tauri.app/start/prerequisites/.

Then, from the repository root:

1. Install dependencies
    ```bash
    npm install
    ```
2. Start the Tauri app
    ```bash
    npm start
    ```

To work on the user interface only, `npm run dev` serves the frontend in a browser. Unit tests run with
`npx vitest run`.

---

## License

MIT
