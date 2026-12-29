//! How the Studio starts other programs.

use std::ffi::OsStr;
use std::process::Command;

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

#[cfg(windows)]
fn hide_console(command: &mut Command) {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    command.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
fn hide_console(_command: &mut Command) {}
