//! Instruments on disk as the Studio needs them: the metadata in `instrument.toml`, and the
//! example instruments that are written to a directory so they can be opened like any other.
//!
//! No Tauri types in here, so everything can be tested without a window. The commands in
//! `lib.rs` only pass arguments through.

use kahuna_patch::instrument::{INSTRUMENT_FILE, InstrumentMetadata};
use semver::Version;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::io;
use std::path::Path;

/// What the Studio finds at a stored path. Sent to the webview as `{ "status": "found", ... }`.
#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum InstrumentStatus {
    /// There is a valid `instrument.toml`. Examples are read-only.
    Found { metadata: InstrumentInfo, read_only: bool },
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
    /// Names of the libraries listed in `[libraries]`.
    pub libraries: Vec<String>,
}

/// The metadata the webview can change. Libraries stay as they are in the file.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstrumentDetails {
    pub name: String,
    pub creator: String,
    pub handle: String,
    pub version: String,
}

/// Reads the instrument in `directory`. Instruments below `examples_directory` are read-only.
pub fn read_instrument(directory: &Path, examples_directory: &Path) -> InstrumentStatus {
    match read_metadata(directory) {
        Ok(Some(metadata)) => InstrumentStatus::Found {
            metadata: InstrumentInfo::from(&metadata),
            read_only: directory.starts_with(examples_directory),
        },
        Ok(None) => InstrumentStatus::Missing,
        Err(message) => InstrumentStatus::Invalid { message },
    }
}

/// Writes `instrument.toml` into `directory`, which is created if needed. The libraries of an
/// existing `instrument.toml` are kept, because the webview only knows their names.
pub fn save_instrument(directory: &Path, details: InstrumentDetails) -> Result<(), String> {
    let libraries = read_metadata(directory)?.map(|existing| existing.libraries).unwrap_or_default();
    let metadata = validated(details, libraries)?;
    let contents = toml::to_string(&metadata).map_err(|error| error.to_string())?;

    fs::create_dir_all(directory).map_err(|error| format!("Cannot create {}: {error}", directory.display()))?;
    let file = directory.join(INSTRUMENT_FILE);
    fs::write(&file, contents).map_err(|error| format!("Cannot write {}: {error}", file.display()))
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

/// Where `prepare_examples` puts the examples; the instruments below it are read-only.
pub fn examples_directory(cache_directory: &Path) -> std::path::PathBuf {
    cache_directory.join("examples")
}

/// `Ok(None)` if there is no `instrument.toml`, `Err` with a message if it cannot be used.
fn read_metadata(directory: &Path) -> Result<Option<InstrumentMetadata>, String> {
    let file = directory.join(INSTRUMENT_FILE);
    match fs::read_to_string(&file) {
        Ok(contents) => contents
            .parse::<InstrumentMetadata>()
            .map(Some)
            .map_err(|error| format!("Invalid {INSTRUMENT_FILE}: {error}")),
        Err(error) if is_absent(&error) => Ok(None),
        Err(error) => Err(format!("Cannot read {}: {error}", file.display())),
    }
}

fn is_absent(error: &io::Error) -> bool {
    matches!(error.kind(), io::ErrorKind::NotFound | io::ErrorKind::NotADirectory)
}

/// Builds the metadata and checks it with the rules of `kahuna-patch`, the same ones that apply
/// when the file is read.
fn validated(
    details: InstrumentDetails,
    libraries: BTreeMap<String, toml::Value>,
) -> Result<InstrumentMetadata, String> {
    let version: Version = details
        .version
        .parse()
        .map_err(|error| format!("Invalid version '{}': {error}", details.version))?;
    let metadata = InstrumentMetadata {
        name: details.name,
        handle: details.handle,
        creator_handle: details.creator,
        version,
        libraries,
    };

    let text = toml::to_string(&metadata).map_err(|error| error.to_string())?;
    text.parse::<InstrumentMetadata>().map_err(|error| error.to_string())
}

impl From<&InstrumentMetadata> for InstrumentInfo {
    fn from(metadata: &InstrumentMetadata) -> Self {
        Self {
            name: metadata.name.clone(),
            creator: metadata.creator_handle.clone(),
            handle: metadata.handle.clone(),
            version: metadata.version.to_string(),
            libraries: metadata.libraries.keys().cloned().collect(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    const VALID: &str = "name = \"Aurora Veil\"\nhandle = \"aurora-veil\"\ncreator = \"kahuna-studio\"\nversion = \"0.1.0\"\n";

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
                    libraries: vec![],
                },
                read_only: false,
            }
        );
    }

    #[test]
    fn instruments_below_the_examples_directory_are_read_only() {
        let directory = TestDirectory::with_instrument(VALID);

        let status = read_instrument(directory.path(), directory.path().parent().unwrap());

        assert!(matches!(status, InstrumentStatus::Found { read_only: true, .. }));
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
                libraries: vec!["my-units".into()],
            },
            read_only: true,
        };

        assert_eq!(
            serde_json::to_string(&found).unwrap(),
            r#"{"status":"found","metadata":{"name":"A","creator":"c","handle":"a","version":"1.0.0","libraries":["my-units"]},"readOnly":true}"#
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
    fn prepares_every_example_as_a_read_only_instrument() {
        let cache = TestDirectory::empty();
        fs::create_dir_all(cache.path().join("examples/left-over")).unwrap();

        let directories = prepare_examples(cache.path()).unwrap();

        assert_eq!(directories.len(), kahuna_examples::examples().len());
        assert!(!cache.path().join("examples/left-over").exists());
        for directory in &directories {
            let status = read_instrument(Path::new(directory), &examples_directory(cache.path()));
            assert!(matches!(status, InstrumentStatus::Found { read_only: true, .. }), "{directory}");
        }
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
