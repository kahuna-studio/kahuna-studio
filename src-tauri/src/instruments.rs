//! Instruments on disk as the Studio needs them: the metadata in `instrument.toml`, copies and
//! moves of whole instrument directories, and the example instruments that are written to a directory so
//! they can be opened like any other.
//!
//! No Tauri types in here, so everything can be tested without a window. The commands in
//! `lib.rs` only pass arguments through.

use crate::app_files;
use kahuna_compiler::pipeline::GENERATED_DIR;
use kahuna_patch::instrument::{INSTRUMENT_FILE, InstrumentMetadata};
use kahuna_patch::patch_graph::PatchGraph;
use semver::Version;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

/// The toolchain requirement written into new instruments. It has to include the version of the
/// pinned compiler.
const NEW_INSTRUMENT_TOOLCHAIN: &str = "0.1";

/// The toolchain whose `patch.json` the Studio reads and writes.
const STUDIO_TOOLCHAIN: Version = Version::new(0, 1, 0);
const PATCH_FILE: &str = "patch.json";
/// Where the nodes of the patch are drawn. Not part of the patch, so the compiler never reads it.
const LAYOUT_FILE: &str = "patch.layout.json";

/// What the Studio finds at a stored path. Sent to the webview as `{ "status": "found", ... }`.
#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum InstrumentStatus {
    /// There is a valid `instrument.toml`. Examples are throwaway copies, see `reset_example`.
    Found { metadata: InstrumentInfo, example: bool },
    /// The directory or its `instrument.toml` does not exist (any more).
    Missing,
    /// `instrument.toml` exists but cannot be read or is not valid.
    Invalid { message: String },
}

/// The metadata of an instrument as the webview needs it.
#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstrumentInfo {
    pub name: String,
    pub creator: String,
    pub handle: String,
    pub version: String,
}

/// The metadata the webview can change. Libraries and the toolchain requirement stay as they are in
/// the file.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstrumentDetails {
    pub name: String,
    pub creator: String,
    pub handle: String,
    pub version: String,
}

/// Reads the instrument in `directory`. Instruments below `examples_directory` are examples.
pub fn read_instrument(directory: &Path, examples_directory: &Path) -> InstrumentStatus {
    match read_metadata(directory) {
        Ok(Some(metadata)) => InstrumentStatus::Found {
            metadata: InstrumentInfo::from(&metadata),
            example: directory.starts_with(examples_directory),
        },
        Ok(None) => InstrumentStatus::Missing,
        Err(message) => InstrumentStatus::Invalid { message },
    }
}

/// The texts of `patch.json` and `patch.layout.json`, `None` for a file the instrument does not have.
#[derive(Debug, PartialEq, Serialize)]
pub struct PatchFiles {
    pub patch: Option<String>,
    pub layout: Option<String>,
}

/// Reads the patch and layout of the instrument in `directory`. Refused if the instrument requires a
/// toolchain whose patches the Studio does not know, or if one of the files cannot be read.
pub fn read_patch(directory: &Path) -> Result<PatchFiles, String> {
    ensure_known_toolchain(directory)?;

    let patch = read_file(directory, PATCH_FILE)?;
    if let Some(contents) = &patch {
        check_patch(contents).map_err(|problem| format!("Cannot read {}:\n{problem}", directory.join(PATCH_FILE).display()))?;
    }
    let layout = read_file(directory, LAYOUT_FILE)?;
    if let Some(contents) = &layout {
        check_layout(contents).map_err(|problem| format!("Cannot read {}: {problem}", directory.join(LAYOUT_FILE).display()))?;
    }
    Ok(PatchFiles { patch, layout })
}

/// Replaces `patch.json` of the instrument in `directory` and, if `layout` is given,
/// `patch.layout.json`. Nothing is written for an instrument of another toolchain,
/// or if one of the two texts could not be read back.
pub fn save_patch(directory: &Path, patch: &str, layout: Option<&str>) -> Result<(), String> {
    ensure_known_toolchain(directory)?;
    check_patch(patch).map_err(|problem| format!("Not a valid patch:\n{problem}"))?;
    layout.map(check_layout).transpose().map_err(|problem| format!("Not a valid layout: {problem}"))?;

    app_files::write(directory, PATCH_FILE, patch)?;
    layout.map_or(Ok(()), |contents| app_files::write(directory, LAYOUT_FILE, contents))
}

/// Writes `instrument.toml` into `directory`, which is created if needed. A new instrument requires
/// the toolchain `NEW_INSTRUMENT_TOOLCHAIN`. The toolchain requirement and the libraries of an
/// existing `instrument.toml` are kept, because the webview does not edit them.
pub fn save_instrument(directory: &Path, details: InstrumentDetails) -> Result<(), String> {
    let settings = read_file_settings(directory)?.unwrap_or_else(FileSettings::for_new_instrument);
    let contents = validated(details, settings)?;

    fs::create_dir_all(directory).map_err(|error| format!("Cannot create {}: {error}", directory.display()))?;
    let file = directory.join(INSTRUMENT_FILE);
    fs::write(&file, contents).map_err(|error| format!("Cannot write {}: {error}", file.display()))
}

/// Copies the whole instrument directory `source` (`patch.json`, local units, everything else)
/// to the new directory `target` and writes `details` into the copy's `instrument.toml`.
/// `target` must not exist yet and must not be inside `source`. If anything fails, nothing is
/// left at `target`.
pub fn copy_instrument(source: &Path, target: &Path, details: InstrumentDetails) -> Result<(), String> {
    ensure_copyable(source, target)?;
    // Check the details before anything is written, so invalid ones leave no copy behind.
    validated(details.clone(), FileSettings::for_new_instrument())?;

    let result = copy_directory(source, target)
        .map_err(|error| format!("Cannot copy {} to {}: {error}", source.display(), target.display()))
        .and_then(|()| save_instrument(target, details));
    if result.is_err() {
        let _ = fs::remove_dir_all(target);
    }
    result
}

/// Moves the whole instrument directory `source` to the new directory `target` (created with
/// its parents) and writes `details` into the moved `instrument.toml`. The same rules as for
/// `copy_instrument` apply. If anything fails, the instrument is back at `source`.
pub fn move_instrument(source: &Path, target: &Path, details: InstrumentDetails) -> Result<(), String> {
    ensure_copyable(source, target)?;
    validated(details.clone(), FileSettings::for_new_instrument())?;

    move_directory(source, target)
        .map_err(|error| format!("Cannot move {} to {}: {error}", source.display(), target.display()))?;
    save_instrument(target, details).inspect_err(|_| {
        let _ = move_directory(target, source);
    })
}

/// Writes all example instruments into `<cache_directory>/examples/<handle>` and returns those
/// directories. Whatever an earlier version of the Studio left there is removed first.
pub fn prepare_examples(cache_directory: &Path) -> io::Result<Vec<String>> {
    let root = examples_directory(cache_directory);
    if root.exists() {
        fs::remove_dir_all(&root)?;
    }

    let mut directories = Vec::new();
    for example in kahuna_examples::examples() {
        let directory = root.join(&example.metadata.handle);
        example.write_to(&directory)?;
        directories.push(directory.to_string_lossy().to_string());
    }
    Ok(directories)
}

/// Writes the example in `directory` anew, dropping whatever was changed in it.
pub fn reset_example(cache_directory: &Path, directory: &Path) -> Result<(), String> {
    let root = examples_directory(cache_directory);
    let example = kahuna_examples::examples()
        .into_iter()
        .find(|example| root.join(&example.metadata.handle) == directory)
        .ok_or_else(|| format!("No example at {}", directory.display()))?;

    let write_error = |error: io::Error| format!("Cannot write {}: {error}", directory.display());
    if directory.exists() {
        fs::remove_dir_all(directory).map_err(write_error)?;
    }
    example.write_to(directory).map_err(write_error)
}

/// Where `prepare_examples` puts the examples.
pub fn examples_directory(cache_directory: &Path) -> std::path::PathBuf {
    cache_directory.join("examples")
}

fn ensure_known_toolchain(directory: &Path) -> Result<(), String> {
    InstrumentMetadata::from_dir_for_toolchain(directory, &STUDIO_TOOLCHAIN)
        .map(|_| ())
        .map_err(|error| format!("{error:#}"))
}

fn check_patch(contents: &str) -> Result<(), String> {
    contents.parse::<PatchGraph>().map(|_| ()).map_err(|diagnostics| diagnostics.to_string())
}

fn check_layout(contents: &str) -> Result<(), String> {
    serde_json::from_str::<serde_json::Map<String, serde_json::Value>>(contents)
        .map(|_| ())
        .map_err(|error| error.to_string())
}

/// Refuses sources that are no valid instrument and targets that would clash with the source.
fn ensure_copyable(source: &Path, target: &Path) -> Result<(), String> {
    if read_metadata(source)?.is_none() {
        return Err(format!("No instrument at {}", source.display()));
    }
    if target.exists() {
        return Err(format!("{} already exists", target.display()));
    }
    if is_inside(target, source) {
        return Err(format!("Cannot copy {} into itself", source.display()));
    }
    Ok(())
}

/// `candidate` is `directory` or below it, also if `candidate` does not exist yet.
fn is_inside(candidate: &Path, directory: &Path) -> bool {
    let directory = fs::canonicalize(directory).unwrap_or_else(|_| directory.to_path_buf());
    let candidate = resolved(candidate);
    candidate.starts_with(directory)
}

/// The path with symbolic links resolved as far as it exists; the rest is appended as it is.
fn resolved(path: &Path) -> PathBuf {
    match fs::canonicalize(path) {
        Ok(canonical) => canonical,
        Err(_) => match (path.parent(), path.file_name()) {
            (Some(parent), Some(name)) => resolved(parent).join(name),
            _ => path.to_path_buf(),
        },
    }
}

/// Renames the directory; across file systems it is copied and the original is removed.
fn move_directory(source: &Path, target: &Path) -> io::Result<()> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)?;
    }
    match fs::rename(source, target) {
        Err(error) if error.kind() == io::ErrorKind::CrossesDevices => {
            if let Err(error) = copy_directory(source, target) {
                let _ = fs::remove_dir_all(target);
                return Err(error);
            }
            fs::remove_dir_all(source)
        }
        result => result,
    }
}

/// Copies files and directories recursively, leaving out what the compiler has built. Symbolic links are refused, because a link out of
/// the instrument would make the copy depend on the original.
fn copy_directory(source: &Path, target: &Path) -> io::Result<()> {
    fs::create_dir_all(target)?;
    for entry in fs::read_dir(source)? {
        let entry = entry?;
        let destination = target.join(entry.file_name());
        let kind = entry.file_type()?;
        if kind.is_dir() && entry.file_name() == GENERATED_DIR {
            continue;
        }
        if kind.is_dir() {
            copy_directory(&entry.path(), &destination)?;
        } else if kind.is_file() {
            fs::copy(entry.path(), &destination)?;
        } else {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                format!("{} is not a regular file or directory", entry.path().display()),
            ));
        }
    }
    Ok(())
}

/// `Ok(None)` if there is no `instrument.toml`, `Err` with a message if it cannot be used.
pub fn read_metadata(directory: &Path) -> Result<Option<InstrumentMetadata>, String> {
    read_contents(directory)?.map(|contents| parsed(&contents)).transpose()
}

/// The settings of an existing `instrument.toml`, with the same results as `read_metadata`. The
/// toolchain requirement is taken as written, because `semver` would turn `0.1` into `^0.1`.
fn read_file_settings(directory: &Path) -> Result<Option<FileSettings>, String> {
    let Some(contents) = read_contents(directory)? else {
        return Ok(None);
    };
    let metadata = parsed(&contents)?;
    let table: toml::Table = contents.parse().map_err(|error| format!("Invalid {INSTRUMENT_FILE}: {error}"))?;
    Ok(Some(FileSettings {
        toolchain: table.get("kahuna").and_then(toml::Value::as_str).unwrap_or_default().to_string(),
        libraries: metadata.libraries,
    }))
}

fn read_contents(directory: &Path) -> Result<Option<String>, String> {
    read_file(directory, INSTRUMENT_FILE)
}

/// The text of the file `name` of an instrument, `None` if there is no such file.
fn read_file(directory: &Path, name: &str) -> Result<Option<String>, String> {
    let file = directory.join(name);
    match fs::read_to_string(&file) {
        Ok(contents) => Ok(Some(contents)),
        Err(error) if is_absent(&error) => Ok(None),
        Err(error) => Err(format!("Cannot read {}: {error}", file.display())),
    }
}

fn parsed(contents: &str) -> Result<InstrumentMetadata, String> {
    let invalid = |problem: String| format!("Invalid {INSTRUMENT_FILE}: {problem}");
    let metadata = contents.parse::<InstrumentMetadata>().map_err(|error| invalid(error.to_string()))?;
    let table: toml::Table = contents.parse().map_err(|error: toml::de::Error| invalid(error.to_string()))?;
    if !table.contains_key("kahuna") {
        return Err(invalid(format!("the `kahuna` entry is missing, e.g. kahuna = \"{NEW_INSTRUMENT_TOOLCHAIN}\"")));
    }
    Ok(metadata)
}

fn is_absent(error: &io::Error) -> bool {
    matches!(error.kind(), io::ErrorKind::NotFound | io::ErrorKind::NotADirectory)
}

/// The text of `instrument.toml`, checked with the rules of `kahuna-patch`, the same ones that apply
/// when the file is read.
fn validated(details: InstrumentDetails, settings: FileSettings) -> Result<String, String> {
    let version: Version = details
        .version
        .parse()
        .map_err(|error| format!("Invalid version '{}': {error}", details.version))?;
    let file = InstrumentToml {
        name: details.name,
        handle: details.handle,
        creator: details.creator,
        version,
        kahuna: settings.toolchain,
        libraries: settings.libraries,
    };

    let text = toml::to_string(&file).map_err(|error| error.to_string())?;
    text.parse::<InstrumentMetadata>().map_err(|error| error.to_string())?;
    Ok(text)
}

/// The part of `instrument.toml` that the webview does not edit.
struct FileSettings {
    toolchain: String,
    libraries: BTreeMap<String, toml::Value>,
}

impl FileSettings {
    fn for_new_instrument() -> Self {
        Self {
            toolchain: NEW_INSTRUMENT_TOOLCHAIN.to_string(),
            libraries: BTreeMap::new(),
        }
    }
}

/// `instrument.toml` as the Studio writes it. `libraries` is last, because it is a TOML table.
#[derive(Serialize)]
struct InstrumentToml {
    name: String,
    handle: String,
    creator: String,
    version: Version,
    kahuna: String,
    libraries: BTreeMap<String, toml::Value>,
}

impl From<&InstrumentMetadata> for InstrumentInfo {
    fn from(metadata: &InstrumentMetadata) -> Self {
        Self {
            name: metadata.name.clone(),
            creator: metadata.creator_handle.clone(),
            handle: metadata.handle.clone(),
            version: metadata.version.to_string(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    const VALID: &str = "name = \"Aurora Veil\"\nhandle = \"aurora-veil\"\ncreator = \"kahuna-studio\"\nversion = \"0.1.0\"\nkahuna = \"0.1\"\n";

    #[test]
    fn reads_the_metadata_of_an_instrument() {
        let directory = TestDirectory::with_instrument(VALID);

        let status = read_instrument(directory.path(), Path::new("/examples"));

        assert_eq!(
            status,
            InstrumentStatus::Found {
                metadata: InstrumentInfo {
                    name: "Aurora Veil".into(),
                    creator: "kahuna-studio".into(),
                    handle: "aurora-veil".into(),
                    version: "0.1.0".into(),
                },
                example: false,
            }
        );
    }

    #[test]
    fn instruments_below_the_examples_directory_are_examples() {
        let directory = TestDirectory::with_instrument(VALID);

        let status = read_instrument(directory.path(), directory.path().parent().unwrap());

        assert!(matches!(status, InstrumentStatus::Found { example: true, .. }));
    }

    #[test]
    fn a_directory_without_instrument_toml_is_missing() {
        let directory = TestDirectory::empty();

        assert_eq!(read_instrument(directory.path(), Path::new("/examples")), InstrumentStatus::Missing);
        assert_eq!(read_instrument(&directory.path().join("gone"), Path::new("/examples")), InstrumentStatus::Missing);
    }

    #[test]
    fn an_instrument_toml_that_breaks_the_rules_is_invalid() {
        for contents in [VALID.replace("aurora-veil", "Aurora Veil"), format!("{VALID}vendor = \"x\"\n"), "[".into()] {
            let directory = TestDirectory::with_instrument(&contents);

            let status = read_instrument(directory.path(), Path::new("/examples"));

            assert!(matches!(status, InstrumentStatus::Invalid { .. }), "{contents}");
        }
    }

    #[test]
    fn serializes_for_the_webview() {
        let found = InstrumentStatus::Found {
            metadata: InstrumentInfo {
                name: "A".into(),
                creator: "c".into(),
                handle: "a".into(),
                version: "1.0.0".into(),
            },
            example: true,
        };

        assert_eq!(
            serde_json::to_string(&found).unwrap(),
            r#"{"status":"found","metadata":{"name":"A","creator":"c","handle":"a","version":"1.0.0"},"example":true}"#
        );
        assert_eq!(serde_json::to_string(&InstrumentStatus::Missing).unwrap(), r#"{"status":"missing"}"#);
        assert_eq!(
            serde_json::to_string(&InstrumentStatus::Invalid { message: "bad".into() }).unwrap(),
            r#"{"status":"invalid","message":"bad"}"#
        );
    }

    #[test]
    fn saves_a_new_instrument_into_a_new_directory() {
        let parent = TestDirectory::empty();
        let directory = parent.path().join("fat-bass");

        save_instrument(&directory, details("Fat Bass", "fat-bass", "0.2.0")).unwrap();

        match read_instrument(&directory, Path::new("/examples")) {
            InstrumentStatus::Found { metadata, .. } => {
                assert_eq!((metadata.name.as_str(), metadata.version.as_str()), ("Fat Bass", "0.2.0"));
            }
            other => panic!("unexpected {other:?}"),
        }
    }

    #[test]
    fn a_new_instrument_requires_the_current_toolchain() {
        let parent = TestDirectory::empty();
        let directory = parent.path().join("fat-bass");

        save_instrument(&directory, details("Fat Bass", "fat-bass", "0.1.0")).unwrap();

        let contents = fs::read_to_string(directory.join(INSTRUMENT_FILE)).unwrap();
        assert!(contents.contains("\nkahuna = \"0.1\"\n"), "{contents}");
    }

    #[test]
    fn saving_keeps_the_toolchain_requirement_as_written() {
        let directory = TestDirectory::with_instrument(&VALID.replace("\"0.1\"\n", "\">=0.1, <0.3\"\n"));

        save_instrument(directory.path(), details("Renamed", "aurora-veil", "0.1.0")).unwrap();

        let contents = fs::read_to_string(directory.path().join(INSTRUMENT_FILE)).unwrap();
        assert!(contents.contains("\nkahuna = \">=0.1, <0.3\"\n"), "{contents}");
    }

    #[test]
    fn an_instrument_without_toolchain_requirement_is_invalid_and_stays_as_it_is() {
        let contents = VALID.replace("kahuna = \"0.1\"\n", "");
        let directory = TestDirectory::with_instrument(&contents);

        let status = read_instrument(directory.path(), Path::new("/examples"));

        assert!(matches!(&status, InstrumentStatus::Invalid { message } if message.contains("`kahuna`")), "{status:?}");
        assert!(save_instrument(directory.path(), details("Renamed", "aurora-veil", "0.1.0")).is_err());
        assert_eq!(fs::read_to_string(directory.path().join(INSTRUMENT_FILE)).unwrap(), contents);
    }

    #[test]
    fn saving_keeps_the_libraries_of_the_file() {
        let directory = TestDirectory::with_instrument(&format!("{VALID}\n[libraries]\nmy-units = {{ path = \"../units\" }}\n"));

        save_instrument(directory.path(), details("Renamed", "aurora-veil", "0.1.1")).unwrap();

        let contents = fs::read_to_string(directory.path().join(INSTRUMENT_FILE)).unwrap();
        let metadata: InstrumentMetadata = contents.parse().unwrap();
        assert_eq!(metadata.name, "Renamed");
        assert_eq!(metadata.libraries["my-units"]["path"].as_str(), Some("../units"));
    }

    #[test]
    fn saving_rejects_what_reading_would_reject() {
        let parent = TestDirectory::empty();
        let directory = parent.path().join("x");

        assert!(save_instrument(&directory, details("X", "Not A Handle", "0.1.0")).unwrap_err().contains("handle"));
        assert!(save_instrument(&directory, details("X", "x", "1.0")).unwrap_err().contains("version"));
        assert!(!directory.exists(), "nothing is written for invalid details");
    }

    #[test]
    fn saving_does_not_overwrite_an_invalid_file() {
        let directory = TestDirectory::with_instrument("[");

        assert!(save_instrument(directory.path(), details("X", "x", "0.1.0")).is_err());
        assert_eq!(fs::read_to_string(directory.path().join(INSTRUMENT_FILE)).unwrap(), "[");
    }

    #[test]
    fn prepares_every_example_as_an_example_instrument() {
        let cache = TestDirectory::empty();
        fs::create_dir_all(cache.path().join("examples/left-over")).unwrap();

        let directories = prepare_examples(cache.path()).unwrap();

        assert_eq!(directories.len(), kahuna_examples::examples().len());
        assert!(!cache.path().join("examples/left-over").exists());
        for directory in &directories {
            let status = read_instrument(Path::new(directory), &examples_directory(cache.path()));
            assert!(matches!(status, InstrumentStatus::Found { example: true, .. }), "{directory}");
        }
    }

    #[test]
    fn reads_the_patch_of_every_example() {
        let cache = TestDirectory::empty();

        for example in prepare_examples(cache.path()).unwrap() {
            assert!(read_patch(Path::new(&example)).unwrap().patch.is_some(), "{example}");
        }
    }

    #[test]
    fn an_instrument_without_patch_file_has_no_patch_yet() {
        let directory = TestDirectory::with_instrument(VALID);

        assert_eq!(read_patch(directory.path()), Ok(PatchFiles { patch: None, layout: None }));
    }

    #[test]
    fn the_patch_of_another_toolchain_is_not_read() {
        let directory = TestDirectory::with_instrument(&VALID.replace("kahuna = \"0.1\"", "kahuna = \"0.2\""));
        fs::write(directory.path().join("patch.json"), r#"{"nodes":[]}"#).unwrap();

        let reason = read_patch(directory.path()).unwrap_err();

        assert!(reason.contains("0.2") && reason.contains("0.1.0"), "{reason}");
    }

    #[test]
    fn a_patch_that_cannot_be_parsed_is_refused_with_the_reason() {
        let directory = TestDirectory::with_instrument(VALID);
        fs::write(directory.path().join("patch.json"), r#"{"nodes":[{"id":"a","kind":"gadget"}]}"#).unwrap();

        let reason = read_patch(directory.path()).unwrap_err();

        assert!(reason.contains("gadget"), "{reason}");
    }

    #[test]
    fn saves_patch_and_layout_into_their_own_files() {
        let directory = TestDirectory::with_instrument(VALID);
        let patch = "{\n  \"nodes\": [],\n  \"future\": 1\n}\n";
        let layout = "{\"nodes\":{}}";

        save_patch(directory.path(), patch, Some(layout)).unwrap();

        assert_eq!(
            read_patch(directory.path()),
            Ok(PatchFiles { patch: Some(patch.into()), layout: Some(layout.into()) })
        );
    }

    #[test]
    fn saving_without_layout_leaves_the_layout_file_alone() {
        let directory = TestDirectory::with_instrument(VALID);
        fs::write(directory.path().join(LAYOUT_FILE), "{}").unwrap();

        save_patch(directory.path(), r#"{"nodes":[]}"#, None).unwrap();

        assert_eq!(fs::read_to_string(directory.path().join(LAYOUT_FILE)).unwrap(), "{}");
    }

    #[test]
    fn nothing_is_saved_that_could_not_be_read_back() {
        let directory = TestDirectory::with_instrument(VALID);
        let valid = r#"{"nodes":[]}"#;

        assert!(save_patch(directory.path(), "[]", None).is_err());
        assert!(save_patch(directory.path(), valid, Some("[]")).is_err());
        assert!(!directory.path().join(PATCH_FILE).exists());
    }

    #[test]
    fn instruments_of_another_toolchain_are_not_written() {
        let other = TestDirectory::with_instrument(&VALID.replace("kahuna = \"0.1\"", "kahuna = \"0.2\""));

        assert!(save_patch(other.path(), r#"{"nodes":[]}"#, None).is_err());
        assert!(!other.path().join(PATCH_FILE).exists());
    }

    #[test]
    fn resetting_an_example_drops_its_changes() {
        let cache = TestDirectory::empty();
        let example = PathBuf::from(prepare_examples(cache.path()).unwrap().remove(0));
        let original = read_patch(&example).unwrap();
        save_patch(&example, r#"{"nodes":[]}"#, Some("{}")).unwrap();

        reset_example(cache.path(), &example).unwrap();

        assert_eq!(read_patch(&example).unwrap(), original);
    }

    #[test]
    fn only_examples_can_be_reset() {
        let cache = TestDirectory::empty();
        let instrument = TestDirectory::with_instrument(VALID);

        assert!(reset_example(cache.path(), instrument.path()).is_err());
        assert!(instrument.path().join(INSTRUMENT_FILE).exists());
    }

    #[test]
    fn a_layout_that_cannot_be_parsed_is_refused_with_the_file_named() {
        let directory = TestDirectory::with_instrument(VALID);
        fs::write(directory.path().join(LAYOUT_FILE), "{").unwrap();

        let reason = read_patch(directory.path()).unwrap_err();

        assert!(reason.contains("patch.layout.json"), "{reason}");
    }

    #[test]
    fn copies_all_files_and_rewrites_the_details() {
        let source = TestDirectory::with_instrument(&format!("{VALID}\n[libraries]\nmy-units = {{ path = \"units\" }}\n"));
        fs::write(source.path().join("patch.json"), "{}").unwrap();
        fs::create_dir_all(source.path().join("units/deep")).unwrap();
        fs::write(source.path().join("units/deep/osc.rs"), "// unit").unwrap();
        let parent = TestDirectory::empty();
        let target = parent.path().join("my-veil");

        copy_instrument(source.path(), &target, details("My Veil", "my-veil", "0.2.0")).unwrap();

        assert_eq!(fs::read_to_string(target.join("patch.json")).unwrap(), "{}");
        assert_eq!(fs::read_to_string(target.join("units/deep/osc.rs")).unwrap(), "// unit");
        let metadata: InstrumentMetadata = fs::read_to_string(target.join(INSTRUMENT_FILE)).unwrap().parse().unwrap();
        assert_eq!((metadata.name.as_str(), metadata.handle.as_str()), ("My Veil", "my-veil"));
        assert_eq!(metadata.libraries["my-units"]["path"].as_str(), Some("units"));
        assert!(fs::read_to_string(source.path().join(INSTRUMENT_FILE)).unwrap().contains("Aurora Veil"), "source stays as it was");
    }

    #[test]
    fn copies_every_example_with_all_its_files_into_an_editable_instrument() {
        let cache = TestDirectory::empty();
        let examples = prepare_examples(cache.path()).unwrap();
        let parent = TestDirectory::empty();

        for (index, example) in examples.iter().enumerate() {
            let target = parent.path().join(format!("copy-{index}"));
            copy_instrument(Path::new(example), &target, details("Copy", "copy", "0.1.0")).unwrap();

            let status = read_instrument(&target, &examples_directory(cache.path()));
            assert!(matches!(status, InstrumentStatus::Found { example: false, .. }), "{example}");
            assert_eq!(file_names(Path::new(example)), file_names(&target), "{example}");
        }
    }

    #[test]
    fn refuses_an_existing_target_and_leaves_it_alone() {
        let source = TestDirectory::with_instrument(VALID);
        let target = TestDirectory::empty();
        fs::write(target.path().join("mine.txt"), "keep").unwrap();

        let error = copy_instrument(source.path(), target.path(), details("X", "x", "0.1.0")).unwrap_err();

        assert!(error.contains("already exists"), "{error}");
        assert_eq!(fs::read_to_string(target.path().join("mine.txt")).unwrap(), "keep");
    }

    #[test]
    fn refuses_a_target_inside_the_source() {
        let source = TestDirectory::with_instrument(VALID);
        let target = source.path().join("nested/copy");

        let error = copy_instrument(source.path(), &target, details("X", "x", "0.1.0")).unwrap_err();

        assert!(error.contains("into itself"), "{error}");
        assert!(!source.path().join("nested").exists());
    }

    #[test]
    fn refuses_a_source_that_is_no_valid_instrument() {
        let parent = TestDirectory::empty();
        let target = parent.path().join("copy");

        let missing = copy_instrument(&parent.path().join("gone"), &target, details("X", "x", "0.1.0")).unwrap_err();
        let broken = TestDirectory::with_instrument("[");
        let invalid = copy_instrument(broken.path(), &target, details("X", "x", "0.1.0")).unwrap_err();

        assert!(missing.contains("No instrument"), "{missing}");
        assert!(invalid.contains("Invalid"), "{invalid}");
        assert!(!target.exists());
    }

    #[test]
    fn invalid_details_leave_no_copy_behind() {
        let source = TestDirectory::with_instrument(VALID);
        let parent = TestDirectory::empty();
        let target = parent.path().join("copy");

        let error = copy_instrument(source.path(), &target, details("X", "Not A Handle", "0.1.0")).unwrap_err();

        assert!(error.contains("handle"), "{error}");
        assert!(!target.exists());
    }

    #[test]
    fn a_copy_leaves_out_what_the_compiler_has_built() {
        let source = TestDirectory::with_instrument(VALID);
        fs::create_dir_all(source.path().join(GENERATED_DIR).join("bin")).unwrap();
        let parent = TestDirectory::empty();
        let target = parent.path().join("copy");

        copy_instrument(source.path(), &target, details("X", "x", "0.1.0")).unwrap();

        assert!(!target.join(GENERATED_DIR).exists());
    }

    #[cfg(unix)]
    #[test]
    fn refuses_symbolic_links_and_removes_the_partial_copy() {
        let source = TestDirectory::with_instrument(VALID);
        std::os::unix::fs::symlink("/etc", source.path().join("link")).unwrap();
        let parent = TestDirectory::empty();
        let target = parent.path().join("copy");

        let error = copy_instrument(source.path(), &target, details("X", "x", "0.1.0")).unwrap_err();

        assert!(error.contains("not a regular file"), "{error}");
        assert!(!target.exists());
    }

    #[test]
    fn moves_the_directory_with_all_files_and_rewrites_the_details() {
        let source = TestDirectory::with_instrument(&format!("{VALID}\n[libraries]\nmy-units = {{ path = \"units\" }}\n"));
        fs::write(source.path().join("patch.json"), "{}").unwrap();
        let parent = TestDirectory::empty();
        let target = parent.path().join("new/place/my-veil");

        move_instrument(source.path(), &target, details("My Veil", "my-veil", "0.1.0")).unwrap();

        assert!(!source.path().exists(), "the original is gone");
        assert_eq!(fs::read_to_string(target.join("patch.json")).unwrap(), "{}");
        let metadata: InstrumentMetadata = fs::read_to_string(target.join(INSTRUMENT_FILE)).unwrap().parse().unwrap();
        assert_eq!(metadata.handle, "my-veil");
        assert_eq!(metadata.libraries["my-units"]["path"].as_str(), Some("units"));
    }

    #[test]
    fn a_move_that_is_refused_changes_nothing() {
        let source = TestDirectory::with_instrument(VALID);
        let existing = TestDirectory::empty();
        let inside = source.path().join("inside");

        assert!(move_instrument(source.path(), existing.path(), details("X", "x", "0.1.0")).is_err());
        assert!(move_instrument(source.path(), &inside, details("X", "x", "0.1.0")).is_err());
        assert!(move_instrument(source.path(), &existing.path().join("a"), details("X", "Not A Handle", "0.1.0")).is_err());
        assert!(fs::read_to_string(source.path().join(INSTRUMENT_FILE)).unwrap().contains("Aurora Veil"));
        assert!(!existing.path().join("a").exists());
    }

    /// Relative paths of all files below `directory`, sorted.
    fn file_names(directory: &Path) -> Vec<String> {
        fn collect(root: &Path, directory: &Path, names: &mut Vec<String>) {
            for entry in fs::read_dir(directory).unwrap() {
                let path = entry.unwrap().path();
                if path.is_dir() {
                    collect(root, &path, names);
                } else {
                    names.push(path.strip_prefix(root).unwrap().to_string_lossy().to_string());
                }
            }
        }
        let mut names = Vec::new();
        collect(directory, directory, &mut names);
        names.sort();
        names
    }

    fn details(name: &str, handle: &str, version: &str) -> InstrumentDetails {
        InstrumentDetails {
            name: name.into(),
            creator: "me".into(),
            handle: handle.into(),
            version: version.into(),
        }
    }

    /// A directory below the system temp directory that is removed afterwards.
    struct TestDirectory(PathBuf);

    impl TestDirectory {
        fn empty() -> Self {
            use std::sync::atomic::{AtomicUsize, Ordering};
            static COUNTER: AtomicUsize = AtomicUsize::new(0);
            let path = std::env::temp_dir().join(format!(
                "kahuna-studio-test-{}-{}",
                std::process::id(),
                COUNTER.fetch_add(1, Ordering::Relaxed)
            ));
            let _ = fs::remove_dir_all(&path);
            fs::create_dir_all(&path).unwrap();
            Self(path)
        }

        fn with_instrument(contents: &str) -> Self {
            let directory = Self::empty();
            fs::write(directory.path().join(INSTRUMENT_FILE), contents).unwrap();
            directory
        }

        fn path(&self) -> &Path {
            &self.0
        }
    }

    impl Drop for TestDirectory {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }
}
