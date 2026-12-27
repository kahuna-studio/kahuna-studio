# Kahuna Studio

Kahuna Studio is an experimental environment for building interactive audio instruments and effects using a modular, patch-based workflow.

It combines visual patching with the Kahuna compiler, allowing instruments to be created, played and modified in real time.

---

## Basic concept

- Instruments are built by connecting modules in visual patches, similar to a modular synthesizer.
- Patches have a readable, version-control-friendly textual representation that can also be generated or modified using AI.
- Instruments can be played while patching, allowing changes to be heard immediately.
- The Kahuna compiler supports standalone executable export. Integration into Kahuna Studio is planned.
- DAW plugin export (VST3, CLAP) is planned.
- The long-term goal is a self-contained application that bundles the required toolchain and manages compiler versions and dependencies automatically.

---

## Current state

Kahuna Studio is in an early stage of development, but its core functionality is already usable. The current MVP allows users to create instruments by visually connecting modules, configure their parameters, diagnose patches and play instruments while editing.

### MVP

The following functionality is implemented and available:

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

### Backlog

| Feature | kahuna-compiler | Kahuna Studio |
|---|---|---|
| Installer | ❌ | ❌ |
| Plugin export (VST3, CLAP) | ❌ | ❌ |
| Automation parameters | ❌ | ❌ |
| Instrument UI editor | – | ❌ |
| Presets | ❌ | ❌ |
| Standalone export | ✅ | ❌ |
| Patch format versioning | ❌ | ❌ |
| Library versioning and compatibility | ❌ | ❌ |
| Toolchain version per instrument | ✅ | 🟡 Written, not selectable |
| Toolchain management | – | ❌ |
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

### Regions and merges

A region is drawn as a frame around its nodes. Its entrance at the left side holds the inputs of the region and the ports it offers to each lane. The merge section at the right side holds its merge units, the way signals leave the region.

- A click in the merge section, or a cable dropped there, offers the merge units.
- `⇄` on a merge replaces its unit and keeps the cables.
- Merges have a fixed place in their section. In the unit library they are listed right below the regions.
- `Escape` closes the unit library.

---

## Development setup

Kahuna Studio is currently intended to be built from source.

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

---

## License

MIT