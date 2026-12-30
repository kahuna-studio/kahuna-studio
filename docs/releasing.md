# Releasing

The workflow [installers.yml](../.github/workflows/installers.yml) builds the installers for all systems. Before it uploads them, it installs the toolchain like a first start does and builds the example instruments with the bundled compiler, as executables and as CLAP and VST3 plugins. Pull requests only get the installers as workflow artifacts; every push to `main` publishes them as a new release. The release number is `0.1.<run number>`, so there is no version to maintain.

The bundled compiler is built from the revision of `kahuna-compiler` in [src-tauri/Cargo.toml](../src-tauri/Cargo.toml), and its Rust version is set in [scripts/bundle-compiler.mjs](../scripts/bundle-compiler.mjs) (and in the workflow).

## Signing key for updates

Installed Studios only accept signed updates. Create the key pair once:

```bash
npm run tauri signer generate -- -w kahuna-updater.key
```

In the settings of the GitHub repository, under *Secrets and variables* → *Actions*:

- secret `TAURI_SIGNING_PRIVATE_KEY`: the content of `kahuna-updater.key`
- secret `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: its password, if it has one
- variable `TAURI_UPDATER_PUBKEY`: the content of `kahuna-updater.key.pub`

Keep the private key: Studios that are already installed cannot update to releases signed with another one. Without the key, releases contain the installers only.

## Building an installer locally

```bash
node scripts/bundle-compiler.mjs
npm run tauri build -- --config src-tauri/tauri.bundle.conf.json
```

To bundle a compiler checkout with local changes, set `KAHUNA_COMPILER_SOURCE` to its directory.
