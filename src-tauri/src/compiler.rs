//! The Kahuna compiler as a process: the commands the Studio needs, with their JSON output passed on as it is.
//!
//! No Tauri types in here, so everything can be tested without a window.

use crate::devices::SelectedDevices;
use crate::process::background_command;
use serde_json::Value;
use std::ffi::{OsStr, OsString};
use std::fs;
use std::io::Write;
use std::path::Path;
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicUsize, Ordering};

/// Names the compiler executable to use in a Studio without a bundled compiler. Without it, `kahuna-compiler` is taken from the `PATH`.
const COMPILER_VARIABLE: &str = "KAHUNA_COMPILER";
const COMPILER_ON_PATH: &str = "kahuna-compiler";

pub struct Compiler {
    program: OsString,
    environment: Vec<(OsString, OsString)>,
}

impl Compiler {
    pub fn from_environment() -> Self {
        let configured = std::env::var_os(COMPILER_VARIABLE).filter(|program| !program.is_empty());
        Self::new(configured.unwrap_or_else(|| COMPILER_ON_PATH.into()))
    }

    pub fn new(program: impl Into<OsString>) -> Self {
        Self { program: program.into(), environment: Vec::new() }
    }

    /// Sets variables for every compiler process.
    pub fn with_environment(mut self, environment: Vec<(OsString, OsString)>) -> Self {
        self.environment = environment;
        self
    }

    /// The units, interfaces and merges a patch of the instrument can be made of. The compiler gets a
    /// directory below `cache_directory` for its files, so nothing is written into the instrument.
    pub fn catalog(&self, instrument: &Path, cache_directory: &Path) -> Result<Value, String> {
        static CALLS: AtomicUsize = AtomicUsize::new(0);
        let call = CALLS.fetch_add(1, Ordering::Relaxed);
        let output_directory = cache_directory.join(format!("catalog-{}-{call}", std::process::id()));

        let arguments = ["catalog".as_ref(), instrument.as_os_str(), "--output-dir".as_ref(), output_directory.as_os_str()];
        let catalog = self.run(&arguments, "");
        // a leftover in the cache directory is not worth failing for
        let _ = fs::remove_dir_all(&output_directory);
        catalog
    }

    /// The errors and warnings of `patch`, the text of a `patch.json` that need not be saved, and the
    /// values that can arrive at its ports.
    pub fn analyze(&self, instrument: &Path, patch: &str) -> Result<Value, String> {
        self.run(&["analyze".as_ref(), "--ranges".as_ref(), instrument.as_os_str()], patch)
    }

    /// The command that plays `instrument` on `devices`, building the host below `output_directory`.
    pub fn live_command(&self, instrument: &Path, output_directory: &Path, devices: &SelectedDevices) -> Command {
        let mut command = self.command();
        command.arg("live").arg(instrument).arg("--output-dir").arg(output_directory);
        command.args(devices.live_options());
        command
    }

    /// Builds `instrument` into `targets`, as `build --target` names them, with the generated files below
    /// `output_directory`.
    pub fn build(&self, instrument: &Path, output_directory: &Path, targets: &[&str]) -> Result<(), String> {
        let mut command = self.build_command(instrument, targets);
        command.arg("--output-dir").arg(output_directory);
        let status = command.status().map_err(|error| self.cannot_run(&error))?;
        status.success().then_some(()).ok_or_else(|| format!("The build failed: {status}"))
    }

    /// The command that builds `instrument` into `targets`, with the results in the instrument directory.
    pub fn build_command(&self, instrument: &Path, targets: &[impl AsRef<str>]) -> Command {
        let mut command = self.command();
        command.arg("build").arg(instrument);
        command.args(targets.iter().flat_map(|target| ["--target", target.as_ref()]));
        command
    }

    /// The message for a compiler process that cannot be started.
    pub fn cannot_run(&self, error: &std::io::Error) -> String {
        let program = self.program.to_string_lossy();
        format!("Cannot run the Kahuna compiler '{program}': {error}. Set {COMPILER_VARIABLE} to its executable")
    }

    fn command(&self) -> Command {
        let mut command = background_command(&self.program);
        command.envs(self.environment.iter().map(|(name, value)| (name, value)));
        command
    }

    fn run(&self, arguments: &[&OsStr], input: &str) -> Result<Value, String> {
        let program = self.program.to_string_lossy();
        let cannot_run = |error: std::io::Error| self.cannot_run(&error);

        let mut process = self
            .command()
            .args(arguments)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(cannot_run)?;
        if let Some(mut stdin) = process.stdin.take() {
            // a compiler that fails early does not read its input; what it says is the error
            let _ = stdin.write_all(input.as_bytes());
        }
        let output = process.wait_with_output().map_err(cannot_run)?;

        if !output.status.success() {
            let message = String::from_utf8_lossy(&output.stderr);
            let message = message.trim();
            return Err(message.strip_prefix("Error: ").unwrap_or(message).to_string());
        }
        serde_json::from_slice(&output.stdout)
            .map_err(|error| format!("The Kahuna compiler '{program}' did not answer with JSON: {error}"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DEFAULT_PATCH: &str = include_str!("../../src/patching/domain/defaultPatch.json");

    #[test]
    fn the_default_patch_of_the_editor_can_be_read() {
        assert!(DEFAULT_PATCH.parse::<kahuna_patch::patch_graph::PatchGraph>().is_ok());
    }

    #[test]
    fn a_compiler_that_is_not_there_is_named_with_the_variable_that_sets_it() {
        let error = Compiler::new("/nonexistent/kahuna-compiler").analyze(Path::new("."), "{}").unwrap_err();

        assert!(error.contains("/nonexistent/kahuna-compiler") && error.contains("KAHUNA_COMPILER"), "{error}");
    }

    /// Needs a compiler with `catalog` and `analyze`: `KAHUNA_COMPILER=... cargo test -- --ignored`.
    #[test]
    #[ignore = "runs the Kahuna compiler"]
    fn the_compiler_describes_and_checks_an_example() {
        let cache = std::env::temp_dir().join(format!("kahuna-studio-compiler-{}", std::process::id()));
        let _ = fs::remove_dir_all(&cache);
        let instrument = crate::instruments::prepare_examples(&cache).unwrap().remove(0);
        let instrument = Path::new(&instrument);
        let compiler = Compiler::from_environment();

        let catalog = compiler.catalog(instrument, &cache).unwrap();
        let patch = fs::read_to_string(instrument.join("patch.json")).unwrap();

        assert!(!catalog["units"].as_array().unwrap().is_empty());
        assert_eq!(compiler.analyze(instrument, &patch).unwrap()["diagnostics"], Value::Array(Vec::new()));
        assert_eq!(compiler.analyze(instrument, DEFAULT_PATCH).unwrap()["diagnostics"], Value::Array(Vec::new()));
        assert_eq!(compiler.analyze(instrument, "not json").unwrap()["diagnostics"][0]["code"], "invalid_json");
        assert!(!instrument.join(".kahuna").exists());
        let _ = fs::remove_dir_all(&cache);
    }

    #[cfg(unix)]
    mod with_a_fake_compiler {
        use super::fake::FakeCompiler;
        use super::*;
        use std::path::PathBuf;

        #[test]
        fn analyze_passes_the_patch_on_stdin_and_returns_the_answer() {
            let fake = FakeCompiler::new("analyze", r#"printf '["%s","%s","%s","%s"]' "$1" "$2" "$3" "$(cat)""#);

            let answer = fake.compiler().analyze(Path::new("/instrument"), "patch").unwrap();

            assert_eq!(answer, serde_json::json!(["analyze", "--ranges", "/instrument", "patch"]));
        }

        #[test]
        fn catalog_has_the_compiler_write_into_the_cache_and_removes_it() {
            let fake = FakeCompiler::new("catalog", r#"mkdir -p "$4" && printf '["%s","%s","%s","%s"]' "$1" "$2" "$3" "$4""#);

            let answer = fake.compiler().catalog(Path::new("/instrument"), &fake.directory).unwrap();

            assert_eq!(answer[0], "catalog");
            assert_eq!(answer[2], "--output-dir");
            let output_directory = PathBuf::from(answer[3].as_str().unwrap());
            assert!(output_directory.starts_with(&fake.directory));
            assert!(!output_directory.exists());
        }

        #[test]
        fn a_failing_compiler_gives_its_own_message() {
            let fake = FakeCompiler::new("failing", "echo 'Error: requires Kahuna 9.0' >&2; exit 1");

            let error = fake.compiler().analyze(Path::new("/instrument"), "{}").unwrap_err();

            assert_eq!(error, "requires Kahuna 9.0");
        }

        #[test]
        fn output_that_is_not_json_is_an_error() {
            let fake = FakeCompiler::new("garbage", "echo hello");

            let error = fake.compiler().analyze(Path::new("/instrument"), "{}").unwrap_err();

            assert!(error.contains("did not answer with JSON"), "{error}");
        }

    }
}

/// Stands in for the compiler in tests.
#[cfg(all(test, unix))]
pub mod fake {
    use super::Compiler;
    use std::fs;
    use std::os::unix::fs::PermissionsExt;
    use std::path::PathBuf;
    use std::sync::{Mutex, MutexGuard};

    /// A shell script in place of the compiler. The tests take turns: a script that is being written
    /// while another test starts a process cannot be executed.
    pub struct FakeCompiler {
        pub directory: PathBuf,
        _turn: MutexGuard<'static, ()>,
    }

    impl FakeCompiler {
        pub fn new(name: &str, script: &str) -> Self {
            static TURNS: Mutex<()> = Mutex::new(());
            let turn = TURNS.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
            let directory = std::env::temp_dir().join(format!("kahuna-studio-fake-{name}-{}", std::process::id()));
            fs::create_dir_all(&directory).unwrap();
            let program = directory.join("kahuna-compiler");
            fs::write(&program, format!("#!/bin/sh\n{script}\n")).unwrap();
            fs::set_permissions(&program, fs::Permissions::from_mode(0o755)).unwrap();
            Self { directory, _turn: turn }
        }

        pub fn compiler(&self) -> Compiler {
            Compiler::new(self.directory.join("kahuna-compiler"))
        }
    }

    impl Drop for FakeCompiler {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.directory);
        }
    }
}
