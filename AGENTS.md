# Instructions for coding agents

## Structure

`src/` is divided into contexts (`patching`, `execution`, `settings`, …), each with the layers `domain`, `application`, `infrastructure` and `presentation`. Other contexts import a context only through its `index.ts`. `app/` is the composition root; `shared/` and `infrastructure/` serve all contexts. The dependency rules are checked by `src/architecture.test.ts`.

The Rust backend in `src-tauri/src` has one module per concern.

## Where files go

Decide where a file belongs before creating it. Do not put it next to the file you happen to be editing.

- A `presentation` folder with more than one feature groups them in subfolders, named after the feature or UI element: `patching/presentation/catalog`, `execution/presentation/monitoring/cpu`.
- Only what stands for the context as a whole stays at the root of such a folder: its tile or root component with its stylesheet, its React context and its `tileInfo`.
- A context with a single feature stays flat (`export`, `installation`).
- A component keeps its stylesheet, view model, hooks and tests in its own folder.
- A view model used by several subfolders gets a folder of its own that imports none of them (`patching/presentation/view`).
- When a new file does not fit any subfolder, add a subfolder. When a flat folder gains a second feature, group it in the same change.
- Names: `PascalCase` for components, classes, types and `*View` modules, `useName` for hooks, `camelCase` for other modules, `kebab-case` for folders.

## Code

- Identifiers, comments and error messages are in English.
- Public and general functions come first, the details below them.
- Use descriptive names and prefer declarative pipelines to loops that accumulate.
- Comments describe the code or its intent, not the change that led to it.
- Omit parentheses for single-parameter lambdas.

## Documentation

Update the documentation together with the code. The README is for users and contributors: add only what they need, not a record of changes. Update its "Current state" tables when a feature in them changes.

## Checks

```bash
npm run build
npx vitest run
cargo test --manifest-path src-tauri/Cargo.toml   # after changes to the backend
npm run lint
```

## Commit messages

One line in the imperative mood, without a body.
