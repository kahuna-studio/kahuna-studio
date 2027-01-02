//! How the Studio starts other programs.

use std::ffi::OsStr;
use std::io::{BufRead, BufReader, Read};
use std::process::{Command, ExitStatus};

/// A command for a program that works in the background: it never opens a window of its own.
///
/// Every process of the Studio is started through this. On Windows, the Studio has no console, so each
/// console program would otherwise get a new, visible one. What the program starts itself shares its
/// hidden console.
pub fn background_command(program: impl AsRef<OsStr>) -> Command {
    let mut command = Command::new(program);
    hide_console(&mut command);
    command
}

/// The lines of a stream, also those that are not UTF-8.
pub fn lines(stream: impl Read) -> impl Iterator<Item = String> {
    BufReader::new(stream)
        .split(b'\n')
        .map_while(Result::ok)
        .map(|line| String::from_utf8_lossy(&line).trim_end().to_string())
}

/// The compiler's `Error: …`, which can continue over several lines, else how it exited.
pub fn exit_reason(status: std::io::Result<ExitStatus>, last_lines: &[String]) -> String {
    if let Some(start) = last_lines.iter().rposition(|line| line.starts_with("Error: ")) {
        return last_lines[start..].join("\n").trim_start_matches("Error: ").to_string();
    }
    match status {
        Ok(status) => format!("The Kahuna compiler stopped ({status})"),
        Err(error) => format!("Lost the Kahuna compiler: {error}"),
    }
}

/* Cargo and the host are children of the compiler, which killing it alone would leave running. */

#[cfg(unix)]
pub fn separate_process_tree(command: &mut Command) {
    use std::os::unix::process::CommandExt;
    command.process_group(0);
}

#[cfg(unix)]
pub fn kill_process_tree(process_id: u32) {
    // SAFETY: `kill` has no memory effects; a negative id names the process group made at the start.
    unsafe {
        libc::kill(-(process_id as libc::pid_t), libc::SIGKILL);
    }
}

/// `taskkill /T` follows the parent processes, so there is nothing to prepare.
#[cfg(windows)]
pub fn separate_process_tree(_command: &mut Command) {}

#[cfg(windows)]
pub fn kill_process_tree(process_id: u32) {
    // nothing to do about a failure: the processes are gone already, or cannot be killed
    let _ = background_command("taskkill").args(["/T", "/F", "/PID", &process_id.to_string()]).status();
}

#[cfg(windows)]
fn hide_console(command: &mut Command) {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    command.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
fn hide_console(_command: &mut Command) {}
