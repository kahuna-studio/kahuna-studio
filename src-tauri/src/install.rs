//! Puts what the compiler has built into the folders of an export, and knows the plugin folders of the
//! system.
//!
//! No Tauri types in here, so everything can be tested without a window.

use serde::{Deserialize, Serialize};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

/// A target of the compiler and the folder it is put into.
#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct Destination {
    pub target: String,
    pub directory: PathBuf,
}

/// Where hosts look for the plugins of the current user.
#[derive(Debug, PartialEq, Serialize)]
pub struct PluginDirectories {
    pub clap: PathBuf,
    pub vst3: PathBuf,
}

/// The folders that CLAP and VST3 define for `os`, named as in `std::env::consts::OS`.
pub fn plugin_directories(os: &str, home: &Path, local_data: &Path) -> PluginDirectories {
    let (clap, vst3) = match os {
        "windows" => {
            let common = local_data.join("Programs").join("Common");
            (common.join("CLAP"), common.join("VST3"))
        }
        "macos" => {
            let plugins = home.join("Library").join("Audio").join("Plug-Ins");
            (plugins.join("CLAP"), plugins.join("VST3"))
        }
        _ => (home.join(".clap"), home.join(".vst3")),
    };
    PluginDirectories { clap, vst3 }
}

/// Copies what `results` holds of the instrument `handle` into the destinations and returns the copies.
pub fn install(results: &Path, handle: &str, destinations: &[Destination]) -> Result<Vec<PathBuf>, String> {
    destinations
        .iter()
        .map(|destination| {
            let name = file_name(handle, &destination.target)?;
            let target = destination.directory.join(&name);
            replace(&results.join(&name), &target).map_err(|error| {
                format!("Cannot write {}: {error}. If a host has loaded the plugin, close it and export again.", target.display())
            })?;
            Ok(target)
        })
        .collect()
}

/// The names the compiler gives its results.
fn file_name(handle: &str, target: &str) -> Result<String, String> {
    match target {
        "clap" | "vst3" => Ok(format!("{handle}.{target}")),
        "standalone" => Ok(format!("{handle}{}", std::env::consts::EXE_SUFFIX)),
        other => Err(format!("Unknown export target: {other}")),
    }
}

/// Replaces `target` by a copy of `source`, which is a file or a directory. The copy is made next to the
/// target first, so that a failure leaves what was there.
fn replace(source: &Path, target: &Path) -> io::Result<()> {
    let staging = sibling(target, "new");
    let previous = sibling(target, "old");
    if let Some(directory) = target.parent() {
        fs::create_dir_all(directory)?;
    }
    remove_if_present(&staging)?;
    remove_if_present(&previous)?;
    copy(source, &staging)?;

    let replaced = target.symlink_metadata().is_ok();
    if replaced {
        fs::rename(target, &previous)?;
    }
    if let Err(error) = fs::rename(&staging, target) {
        if replaced {
            fs::rename(&previous, target)?;
        }
        return Err(error);
    }
    // The export has succeeded; a leftover of the earlier one is removed with the next.
    let _ = remove_if_present(&previous);
    Ok(())
}

/// A hidden neighbour of `path`, which hosts do not take for a plugin.
fn sibling(path: &Path, suffix: &str) -> PathBuf {
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    path.with_file_name(format!(".{name}.{suffix}"))
}

fn copy(source: &Path, target: &Path) -> io::Result<()> {
    if !source.is_dir() {
        return fs::copy(source, target).map(|_| ());
    }
    fs::create_dir_all(target)?;
    for entry in fs::read_dir(source)? {
        let entry = entry?;
        copy(&entry.path(), &target.join(entry.file_name()))?;
    }
    Ok(())
}

fn remove_if_present(path: &Path) -> io::Result<()> {
    match path.symlink_metadata() {
        Ok(metadata) if metadata.is_dir() => fs::remove_dir_all(path),
        Ok(_) => fs::remove_file(path),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn files_and_bundles_replace_what_an_earlier_export_left() {
        let root = temporary("replace");
        let results = root.join("bin");
        fs::create_dir_all(results.join("synth.vst3/Contents")).unwrap();
        fs::write(results.join("synth.vst3/Contents/library"), "new").unwrap();
        fs::write(results.join("synth.clap"), "new").unwrap();
        let plugins = root.join("plugins");
        fs::create_dir_all(plugins.join("synth.vst3/Contents")).unwrap();
        fs::write(plugins.join("synth.vst3/Contents/stale"), "old").unwrap();

        let files = install(&results, "synth", &[to("clap", &plugins), to("vst3", &plugins)]).unwrap();

        assert_eq!(files, [plugins.join("synth.clap"), plugins.join("synth.vst3")]);
        assert_eq!(fs::read_to_string(plugins.join("synth.clap")).unwrap(), "new");
        assert_eq!(fs::read_to_string(plugins.join("synth.vst3/Contents/library")).unwrap(), "new");
        assert!(!plugins.join("synth.vst3/Contents/stale").exists());
        assert_eq!(fs::read_dir(&plugins).unwrap().count(), 2);
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn a_missing_result_leaves_the_earlier_export() {
        let root = temporary("missing");
        fs::write(root.join("synth.clap"), "old").unwrap();

        let result = install(&root.join("bin"), "synth", &[to("clap", &root)]);

        assert!(result.is_err());
        assert_eq!(fs::read_to_string(root.join("synth.clap")).unwrap(), "old");
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn each_system_has_its_plugin_folders() {
        let directories = |os| plugin_directories(os, Path::new("/home"), Path::new("/local"));

        assert_eq!(directories("linux").vst3, Path::new("/home/.vst3"));
        assert_eq!(directories("windows").clap, Path::new("/local/Programs/Common/CLAP"));
        assert_eq!(directories("macos").vst3, Path::new("/home/Library/Audio/Plug-Ins/VST3"));
    }

    fn to(target: &str, directory: &Path) -> Destination {
        Destination { target: target.into(), directory: directory.into() }
    }

    fn temporary(label: &str) -> PathBuf {
        let path = std::env::temp_dir().join(format!("kahuna-install-{label}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&path);
        fs::create_dir_all(&path).unwrap();
        path
    }
}
