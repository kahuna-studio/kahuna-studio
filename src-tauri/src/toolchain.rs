//! The toolchain an installed Studio brings along: the bundled compilers, and a Rust toolchain of its own that
//! it sets up in its data directory. Nothing on the system is changed, apart from what the system itself must
//! provide to link a program (see `check_system`).
//!
//! An installation has one directory per compiler version, `compilers/<version>/`, with `bin/kahuna-compiler`,
//! `crates/` and `rust-version`. A Studio without that directory (built from source) uses the compiler named by
//! `KAHUNA_COMPILER` or found on the `PATH`, and the Rust toolchain of the developer.
//!
//! No Tauri types in here, so everything can be tested without a window.

use crate::compiler::Compiler;
use crate::process::background_command;
use sha2::{Digest, Sha256};
use std::ffi::OsString;
use std::fs;
use std::io::{BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::{Mutex, PoisonError};

/// The directory of the bundled compilers inside the resource directory of the app.
const COMPILERS_DIRECTORY: &str = "compilers";

/// On Windows the GNU/LLVM toolchain is used: it links with the `rust-lld` it brings along, without Visual Studio.
const HOST: &str = if cfg!(all(windows, target_arch = "x86_64")) {
    "x86_64-pc-windows-gnullvm"
} else if cfg!(all(target_os = "macos", target_arch = "aarch64")) {
    "aarch64-apple-darwin"
} else if cfg!(target_os = "macos") {
    "x86_64-apple-darwin"
} else if cfg!(target_arch = "aarch64") {
    "aarch64-unknown-linux-gnu"
} else {
    "x86_64-unknown-linux-gnu"
};

/// The platform of the `rustup-init` that is run. It need not be the one of the toolchain it installs.
const RUSTUP_HOST: &str = if cfg!(windows) { "x86_64-pc-windows-msvc" } else { HOST };

#[derive(Default)]
pub struct Toolchains {
    /// Only one caller at a time installs; the others wait for it.
    installing: Mutex<()>,
}

impl Toolchains {
    /// The compiler, ready to use. With a bundled compiler, the first call installs its Rust toolchain into
    /// `data_directory`, which downloads several hundred megabytes; `report` gets the progress.
    pub fn compiler(&self, resources: &Path, data_directory: &Path, report: impl Fn(&str)) -> Result<Compiler, String> {
        let Some(bundled) = BundledCompiler::find(&resources.join(COMPILERS_DIRECTORY)) else {
            return Ok(Compiler::from_environment());
        };
        let rust = RustToolchain::new(data_directory.join("rust"), bundled.rust_version()?);

        let _turn = self.installing.lock().unwrap_or_else(PoisonError::into_inner);
        check_system()?;
        if !rust.is_installed() {
            rust.install(&report)?;
        }
        Ok(Compiler::new(bundled.executable()).with_environment(rust.environment()))
    }
}

/// Sets up the toolchain like the first start of an installed Studio does and builds every example with it, into
/// all targets. The release workflow runs this on every platform.
pub fn verify(resources: &Path, work: &Path) -> Result<(), String> {
    if BundledCompiler::find(&resources.join(COMPILERS_DIRECTORY)).is_none() {
        return Err(format!("There is no bundled compiler in {}", resources.display()));
    }
    let compiler = Toolchains::default().compiler(resources, work, |line| eprintln!("{line}"))?;
    let examples = crate::instruments::prepare_examples(work).map_err(|error| error.to_string())?;
    if examples.is_empty() {
        return Err("There is no example instrument".into());
    }
    // One output directory for all examples, so the dependencies are compiled once.
    let output = work.join("build");
    examples.iter().try_for_each(|example| compiler.build(Path::new(example), &output, &["standalone", "clap", "vst3"]))
}

struct BundledCompiler {
    directory: PathBuf,
}

impl BundledCompiler {
    /// The newest bundled compiler. There is only one so far; choosing the one an instrument asks for belongs here.
    fn find(compilers: &Path) -> Option<Self> {
        fs::read_dir(compilers)
            .ok()?
            .filter_map(|entry| entry.ok().map(|entry| entry.path()))
            .filter_map(|directory| {
                let version = directory.file_name()?.to_str()?.split('.').map(|part| part.parse::<u64>().ok()).collect::<Option<Vec<_>>>()?;
                Some((version, directory))
            })
            .max()
            .map(|(_, directory)| Self { directory })
    }

    fn executable(&self) -> PathBuf {
        self.directory.join("bin").join(executable_name("kahuna-compiler"))
    }

    fn rust_version(&self) -> Result<String, String> {
        let file = self.directory.join("rust-version");
        fs::read_to_string(&file)
            .map(|version| version.trim().to_string())
            .map_err(|error| format!("The installation is incomplete, cannot read {}: {error}", file.display()))
    }
}

struct RustToolchain {
    directory: PathBuf,
    version: String,
}

impl RustToolchain {
    fn new(directory: PathBuf, version: String) -> Self {
        Self { directory, version }
    }

    fn is_installed(&self) -> bool {
        self.marker().is_file() && self.cargo().is_file()
    }

    fn install(&self, report: &impl Fn(&str)) -> Result<(), String> {
        fs::create_dir_all(&self.directory).map_err(|error| format!("Cannot create {}: {error}", self.directory.display()))?;
        report("Downloading the Rust installer");
        let rustup_init = self.download_rustup_init()?;
        report("Installing the Rust toolchain, this happens once and takes a few minutes");
        self.run_rustup_init(&rustup_init, report)?;
        let _ = fs::remove_file(&rustup_init);
        fs::write(self.marker(), "").map_err(|error| format!("Cannot write {}: {error}", self.marker().display()))
    }

    /// The variables that make the compiler, and the cargo it runs, use this toolchain.
    fn environment(&self) -> Vec<(OsString, OsString)> {
        let mut variables: Vec<(OsString, OsString)> = vec![
            ("RUSTUP_HOME".into(), self.rustup_home().into()),
            ("CARGO_HOME".into(), self.cargo_home().into()),
            ("RUSTUP_TOOLCHAIN".into(), format!("{}-{HOST}", self.version).into()),
            ("CARGO".into(), self.cargo().into()),
        ];
        let inherited = std::env::var_os("PATH").unwrap_or_default();
        let paths = std::iter::once(self.cargo_home().join("bin")).chain(std::env::split_paths(&inherited));
        if let Ok(path) = std::env::join_paths(paths) {
            variables.push(("PATH".into(), path));
        }
        if cfg!(windows) {
            variables.push(("CARGO_TARGET_X86_64_PC_WINDOWS_GNULLVM_LINKER".into(), "rust-lld".into()));
        }
        variables
    }

    fn download_rustup_init(&self) -> Result<PathBuf, String> {
        let name = executable_name("rustup-init");
        let url = format!("https://static.rust-lang.org/rustup/dist/{RUSTUP_HOST}/{name}");
        let installer = download(&url)?;
        let checksum = String::from_utf8_lossy(&download(&format!("{url}.sha256"))?).into_owned();
        verify_checksum(&installer, &checksum)?;

        let file = self.directory.join(name);
        fs::write(&file, installer).map_err(|error| format!("Cannot write {}: {error}", file.display()))?;
        make_executable(&file).map_err(|error| format!("Cannot make {} executable: {error}", file.display()))?;
        Ok(file)
    }

    fn run_rustup_init(&self, rustup_init: &Path, report: &impl Fn(&str)) -> Result<(), String> {
        let mut command = background_command(rustup_init);
        command
            .args(["-y", "--no-modify-path", "--profile", "minimal"])
            .args(["--default-host", HOST, "--default-toolchain", &self.version])
            .env("RUSTUP_HOME", self.rustup_home())
            .env("CARGO_HOME", self.cargo_home())
            // a Rust that the user has installed is none of our business
            .env("RUSTUP_INIT_SKIP_PATH_CHECK", "yes")
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::piped());
        if cfg!(windows) {
            command.args(["--component", "rust-mingw"]);
        }

        let mut process = command.spawn().map_err(|error| format!("Cannot run {}: {error}", rustup_init.display()))?;
        let mut last_line = String::new();
        if let Some(stderr) = process.stderr.take() {
            for line in BufReader::new(stderr).lines().map_while(Result::ok) {
                report(&line);
                last_line = line;
            }
        }
        let status = process.wait().map_err(|error| format!("Cannot wait for rustup-init: {error}"))?;
        status.success().then_some(()).ok_or_else(|| format!("The Rust toolchain could not be installed: {last_line}"))
    }

    fn cargo(&self) -> PathBuf {
        self.cargo_home().join("bin").join(executable_name("cargo"))
    }

    fn rustup_home(&self) -> PathBuf {
        self.directory.join("rustup")
    }

    fn cargo_home(&self) -> PathBuf {
        self.directory.join("cargo")
    }

    /// Written after a complete installation. Another version in a later release means installing again.
    fn marker(&self) -> PathBuf {
        self.directory.join(format!("installed-{}-{HOST}", self.version))
    }
}

/// What the system must provide to link an instrument, and cannot be brought along.
fn check_system() -> Result<(), String> {
    if cfg!(target_os = "macos") && !succeeds("xcode-select", &["--print-path"]) {
        // opens Apple's dialog that installs the tools
        let _ = background_command("xcode-select").arg("--install").status();
        return Err("Apple's Command Line Tools are needed. Confirm the dialog that installs them, then try again".into());
    }
    if cfg!(target_os = "linux") && !(succeeds("cc", &["--version"]) && succeeds("pkg-config", &["--exists", "alsa"])) {
        return Err("A C compiler, pkg-config and the ALSA headers are needed; reinstall the package of Kahuna Studio".into());
    }
    Ok(())
}

fn succeeds(program: &str, arguments: &[&str]) -> bool {
    background_command(program)
        .args(arguments)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .is_ok_and(|status| status.success())
}

fn download(url: &str) -> Result<Vec<u8>, String> {
    let cannot_download = |error: &dyn std::fmt::Display| format!("Cannot download {url}: {error}");
    let mut response = ureq::get(url).call().map_err(|error| cannot_download(&error))?;
    let mut bytes = Vec::new();
    response.body_mut().as_reader().read_to_end(&mut bytes).map_err(|error| cannot_download(&error))?;
    Ok(bytes)
}

/// `checksum` is the content of a `.sha256` file: the hash, optionally followed by the file name.
fn verify_checksum(bytes: &[u8], checksum: &str) -> Result<(), String> {
    let actual = Sha256::digest(bytes).iter().map(|byte| format!("{byte:02x}")).collect::<String>();
    let expected = checksum.split_whitespace().next().unwrap_or_default();
    (actual == expected).then_some(()).ok_or_else(|| "The downloaded Rust installer is damaged, try again".into())
}

fn executable_name(name: &str) -> String {
    format!("{name}{}", std::env::consts::EXE_SUFFIX)
}

#[cfg(unix)]
fn make_executable(file: &Path) -> std::io::Result<()> {
    use std::os::unix::fs::PermissionsExt;
    fs::set_permissions(file, fs::Permissions::from_mode(0o755))
}

#[cfg(not(unix))]
fn make_executable(_file: &Path) -> std::io::Result<()> {
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_newest_bundled_compiler_is_used() {
        let compilers = temporary_directory("compilers");
        for version in ["0.9", "0.10", "not-a-version"] {
            fs::create_dir_all(compilers.join(version)).unwrap();
        }

        let newest = BundledCompiler::find(&compilers).unwrap();

        assert_eq!(newest.directory, compilers.join("0.10"));
        let _ = fs::remove_dir_all(&compilers);
    }

    #[test]
    fn without_bundled_compilers_the_environment_names_the_compiler() {
        assert!(BundledCompiler::find(Path::new("/nonexistent")).is_none());
    }

    #[test]
    fn a_download_must_match_its_checksum() {
        let checksum = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad *rustup-init\n";

        assert!(verify_checksum(b"abc", checksum).is_ok());
        assert!(verify_checksum(b"abd", checksum).is_err());
    }

    fn temporary_directory(name: &str) -> PathBuf {
        let directory = std::env::temp_dir().join(format!("kahuna-studio-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&directory);
        fs::create_dir_all(&directory).unwrap();
        directory
    }
}
