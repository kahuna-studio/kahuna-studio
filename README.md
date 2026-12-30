# Kahuna Studio

Kahuna Studio is an experimental environment for building interactive audio instruments and effects using a modular, patch-based workflow.

It combines visual patching with the Kahuna compiler, allowing instruments to be created, played and modified in real time.

---

## Basic concept

- Instruments are built by connecting modules in visual patches, similar to a modular synthesizer.
- Patches have a readable, version-control-friendly textual representation that can also be generated or modified using AI.
- Instruments can be played while patching, allowing changes to be heard immediately.
- Patches are saved as you work, and changes made to their files outside of the Studio are not overwritten unasked. Examples can be changed freely and open unchanged the next time; to keep the changes, save a copy.
- The Kahuna compiler exports standalone executables and DAW plugins (VST3, CLAP). Integration into Kahuna Studio is planned.
- The application is self-contained: it brings along the compiler and sets up the required toolchain itself. Managing several compiler versions is planned.

---

## Current state

Kahuna Studio is in an early stage of development, but its core functionality is already usable. The current MVP allows users to create instruments by visually connecting modules, configure their parameters, diagnose patches and play instruments while editing.

### MVP

| Feature | kahuna-compiler | Kahuna Studio |
|---|---|---|
| Workbench (keyboard, themes) | – | ✅ |
| Settings persistence | – | ✅ |
| Instrument management | ✅ | ✅ |
| Patching | ✅ | ✅ Prototype |
| Patch diagnostics | ✅ | ✅ |
| Audio and MIDI devices | ✅ | ✅ |
| Running and live patching | ✅ | ✅ |
| Standard units | ✅ | ✅ |
| Polyphony and unison | ✅ | ✅ |

### Version 1.0

| Feature | kahuna-compiler | Kahuna Studio |
|---|---|---|
| Installer and updates | – | ✅ |
| Plugin export (VST3, CLAP) | 🟡 `build` exports, without automation and UI | ❌ |
| Automation parameters | 🟡 Read and checked, without effect yet | ❌ |
| Instrument UI editor | – | ❌ |
| Presets | ❌ | ❌ |
| Standalone export | ✅ | ❌ |
| Patch format versioning | ❌ | ❌ |
| Library versioning and compatibility | ❌ | ❌ |
| Toolchain version per instrument | ✅ | 🟡 Written, not selectable |
| Toolchain management | – | 🟡 One compiler version |

### Further Development

| Feature | kahuna-compiler | Kahuna Studio |
|---|---|---|
| Custom units and libraries | 🟡 Only `kahuna-std` usable | ❌ |
| Kahuna DSL | 🟡 Parser only | – |
| Module code editor | – | ❌ |

✅ Done · 🟡 Partial · ❌ Not yet · – Not part of this component

---

## Design principles & philosophy

### 1. Focus & Minimalism

Kahuna aims to keep the creative workflow focused by reducing unnecessary configuration and making common tasks straightforward, while preserving access to advanced functionality when needed.

The application should provide everything necessary to get started without requiring users to evaluate, install or configure additional components. At the same time, individual components such as the compiler and package manager should remain usable independently.

### 2. Engineering Excellence & Reliability

Kahuna is built on strong engineering foundations, emphasizing type safety, composability, validation and predictable behavior.

Patches should be readable, diffable and suitable for collaboration. Visual representation should remain separate from semantic functionality, and errors should be detected early and communicated clearly. Technical tasks that do not require creative decisions should be automated wherever possible.

### 3. Aesthetics & Usability

Creating instruments should be an intuitive and enjoyable experience. The interface should combine visual clarity, ergonomic interaction and aesthetic consistency without compromising functionality.

Beauty is not a luxury, but an essential part of the creative experience.

---

## Technology

Kahuna Studio is built with:

- **Frontend:** TypeScript and React
- **Desktop application:** Tauri
- **Backend:** Rust
- **Patching interface:** React Flow

The Kahuna compiler is maintained in a separate repository: [kahuna-compiler](https://github.com/kahuna-studio/kahuna-compiler).

Kahuna Studio communicates with the compiler through its command-line interface. The compiler handles patch analysis, validation and audio execution, while Kahuna Studio provides the graphical environment for creating and managing instruments.

Patches use a textual representation defined by the compiler. Visual layout information is stored separately, keeping functional changes independent of the arrangement of modules on the canvas.

### Input and output indicators

The toolbar shows MIDI activity and audio peak levels, the latter on a scale from -60 dBFS to full scale.

The input indicators follow the devices selected in the settings, with or without a loaded instrument. The Studio therefore keeps the selected audio input (or the system default) open, for which macOS asks for access to the microphone. MIDI input is shown only for a selected port. On Windows, a MIDI port can be open only once: while an instrument plays, it has the port and reports note events only.

The output indicators show what the running instrument sends to its devices.

---

## Installation

Download the installer for your system from the [latest release](https://github.com/kahuna-studio/kahuna-studio/releases/latest) and follow the section for your system.

### Windows (x86_64)

1. Run `*-setup.exe`.
2. The installer is not signed, so Windows SmartScreen asks for confirmation: choose *More info*, then *Run anyway*.

Nothing else is needed, including Visual Studio.

### macOS (Apple silicon, Intel)

1. Open `*aarch64.dmg` on Apple silicon or `*x64.dmg` on Intel, and drag the app into *Applications*.
2. The app is not notarized by Apple, so macOS blocks the first start: allow it under *System Settings*, *Privacy & Security*, *Open Anyway*.

Kahuna Studio needs Apple's Command Line Tools. If they are missing, it opens Apple's dialog that installs them: confirm it, then choose *Try again*.

### Linux (x86_64, glibc 2.35 or newer)

Debian, Ubuntu and relatives:

```bash
sudo apt install ./<file>.deb
```

Fedora and relatives:

```bash
sudo dnf install ./<file>.rpm
```

The package installs everything Kahuna Studio needs.

### First start

Kahuna Studio downloads its own Rust toolchain, which needs a network connection and takes a few minutes. A Rust installation of your own is neither used nor changed. The first build of an instrument also downloads its dependencies.

### Updates

Kahuna Studio looks for a newer release when it starts and offers to install it, including the compiler. On Linux, this asks for the administrator password.

### Uninstalling

Remove the app as usual on your system. The downloaded toolchain stays behind; delete this directory to remove it:

| System | Directory |
|---|---|
| Windows | `%LOCALAPPDATA%\com.kahuna-studio.desktop` |
| macOS | `~/Library/Application Support/com.kahuna-studio.desktop` |
| Linux | `~/.local/share/com.kahuna-studio.desktop` |

---

## Development setup

For development, Kahuna Studio is built from source and uses your Rust toolchain.

### Prerequisites

Before running Kahuna Studio, ensure the following prerequisites are installed:

- **Node.js (including npm):** [Installation instructions](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm)
- **Rust (including Cargo):** [rustup.rs](https://rustup.rs)
- **Tauri system dependencies:** [Tauri prerequisites](https://tauri.app/start/prerequisites/)

### Kahuna compiler

The Kahuna compiler is maintained in a separate repository:

[kahuna-compiler](https://github.com/kahuna-studio/kahuna-compiler)

Build it from a checkout of that repository:

```bash
cargo build --release -p kahuna-compiler
```

Keep the compiler checkout, as the compiler uses the crates located alongside its sources.

Set the `KAHUNA_COMPILER` environment variable to the resulting executable:

```bash
export KAHUNA_COMPILER=/path/to/kahuna-compiler/target/release/kahuna-compiler
```

Alternatively, make `kahuna-compiler` available through your system's `PATH`.

### Run Kahuna Studio

From the repository root:

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the Tauri application:

   ```bash
   npm start
   ```

For browser-based development, use:

```bash
npm run dev
```

The browser environment uses mocks in place of the native compiler process.

Building installers and setting up the release pipeline is described in [docs/releasing.md](docs/releasing.md).

---

## License

MIT