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
| Plugin export (VST3, CLAP) | ❌ | ❌ |
| Automation parameters | ❌ | ❌ |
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

---

## Installation

Download the installer for your system from the [latest release](https://github.com/kahuna-studio/kahuna-studio/releases/latest). Nothing has to be installed beforehand.

| System | File |
|---|---|
| Windows (x86_64) | `*-setup.exe` |
| macOS (Apple silicon, Intel) | `*aarch64.dmg`, `*x64.dmg` |
| Debian, Ubuntu (x86_64) | `*.deb`, installed with `sudo apt install ./<file>.deb` |
| Fedora and relatives (x86_64) | `*.rpm`, installed with `sudo dnf install ./<file>.rpm` |

The Linux packages need glibc 2.35 or newer. The packages are not signed with a certificate of Microsoft or Apple: Windows SmartScreen asks for confirmation (*More info*, *Run anyway*), and macOS has to be told to open the app (*System Settings*, *Privacy & Security*, *Open Anyway*).

**First start.** Kahuna Studio downloads its own Rust toolchain into its data directory, which needs a network connection and takes a few minutes. A Rust installation of your own is neither used nor changed. The first build of an instrument also downloads its dependencies. What the system has to provide comes from:

- **Windows:** nothing, Visual Studio is not needed.
- **macOS:** Apple's Command Line Tools. If they are missing, Kahuna Studio opens Apple's dialog that installs them; confirm it and then choose *Try again*.
- **Linux:** a C compiler, pkg-config and the ALSA headers, which are dependencies of the packages.

**Updates.** Kahuna Studio looks for a newer release when it starts and offers to install it. The compiler is updated with it. On Linux, installing the update asks for the administrator password.

Uninstalling leaves the data directory with the toolchain behind (`com.kahuna-studio.desktop` in the local application data of your system).

---

## Releases

The workflow [installers.yml](.github/workflows/installers.yml) builds the installers for all systems. Before it uploads them, it installs the toolchain like a first start does and builds an example instrument with the bundled compiler. Pull requests only get the installers as workflow artifacts; every push to `main` publishes them as a new release. The release number is `0.1.<run number>`, so there is no version to maintain.

The bundled compiler is built from the revision of `kahuna-compiler` in [src-tauri/Cargo.toml](src-tauri/Cargo.toml), and its Rust version is set in [scripts/bundle-compiler.mjs](scripts/bundle-compiler.mjs) (and in the workflow).

### Signing key for updates

Installed Studios only accept signed updates. Create the key pair once:

```bash
npm run tauri signer generate -- -w kahuna-updater.key
```

In the settings of the GitHub repository, under *Secrets and variables* → *Actions*:

- secret `TAURI_SIGNING_PRIVATE_KEY`: the content of `kahuna-updater.key`
- secret `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: its password, if it has one
- variable `TAURI_UPDATER_PUBKEY`: the content of `kahuna-updater.key.pub`

Keep the private key: Studios that are already installed cannot update to releases signed with another one. Without the key, releases contain the installers only.

### Building an installer locally

```bash
node scripts/bundle-compiler.mjs
npm run tauri build -- --config src-tauri/tauri.bundle.conf.json
```

To bundle a compiler checkout with local changes, set `KAHUNA_COMPILER_SOURCE` to its directory.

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

---

## License

MIT