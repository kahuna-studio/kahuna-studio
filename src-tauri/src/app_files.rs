//! Small JSON files of the app (settings, recent instruments) in the user's config directory,
//! e.g. `%APPDATA%\kahuna` on Windows. The webview names the file; the directory is fixed.

use std::{
    fs, io,
    path::{Path, PathBuf},
};

/// The contents of the file `name` in `directory`, or `None` if it does not exist yet.
pub fn read(directory: &Path, name: &str) -> Result<Option<String>, String> {
    let path = file_path(directory, name)?;
    match fs::read_to_string(&path) {
        Ok(contents) => Ok(Some(contents)),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(format!("Cannot read {}: {error}", path.display())),
    }
}

/// Replaces the file `name` in `directory`, creating the directory if needed. The old contents
/// stay in place until the new ones are completely written.
pub fn write(directory: &Path, name: &str, contents: &str) -> Result<(), String> {
    let path = file_path(directory, name)?;
    let temporary = file_path(directory, &format!("{name}.tmp"))?;
    let write_error = |error: io::Error| format!("Cannot write {}: {error}", path.display());

    fs::create_dir_all(directory).map_err(write_error)?;
    fs::write(&temporary, contents).map_err(write_error)?;
    fs::rename(&temporary, &path).map_err(write_error)
}

/// Only plain file names: no separators and no `..`, so the webview cannot reach outside the directory.
fn file_path(directory: &Path, name: &str) -> Result<PathBuf, String> {
    let plain = !name.is_empty()
        && name != "."
        && name != ".."
        && !name.contains(['/', '\\', ':', '\0']);
    if plain {
        Ok(directory.join(name))
    } else {
        Err(format!("Not a valid file name: {name:?}"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_file_that_does_not_exist_yet_reads_as_none() {
        let directory = TempDirectory::new("none");
        assert_eq!(read(directory.path(), "settings.json"), Ok(None));
    }

    #[test]
    fn writes_into_a_directory_that_is_created_on_demand_and_reads_it_back() {
        let directory = TempDirectory::new("roundtrip");
        let nested = directory.path().join("kahuna");

        write(&nested, "settings.json", "{\"theme\":\"blue\"}").unwrap();

        assert_eq!(read(&nested, "settings.json"), Ok(Some("{\"theme\":\"blue\"}".to_string())));
    }

    #[test]
    fn replaces_the_contents_and_leaves_no_temporary_file() {
        let directory = TempDirectory::new("replace");

        write(directory.path(), "settings.json", "old").unwrap();
        write(directory.path(), "settings.json", "new").unwrap();

        assert_eq!(read(directory.path(), "settings.json"), Ok(Some("new".to_string())));
        let names: Vec<_> = fs::read_dir(directory.path()).unwrap().flatten().map(|entry| entry.file_name()).collect();
        assert_eq!(names, vec![std::ffi::OsString::from("settings.json")]);
    }

    #[test]
    fn refuses_names_that_leave_the_directory() {
        let directory = TempDirectory::new("names");

        for name in ["", ".", "..", "../x.json", "a/b.json", "a\\b.json", "C:x.json"] {
            assert!(read(directory.path(), name).is_err(), "{name:?}");
            assert!(write(directory.path(), name, "x").is_err(), "{name:?}");
        }
    }

    struct TempDirectory(PathBuf);

    impl TempDirectory {
        fn new(label: &str) -> Self {
            let path = std::env::temp_dir().join(format!("kahuna-app-files-{label}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&path);
            fs::create_dir_all(&path).unwrap();
            Self(path)
        }

        fn path(&self) -> &Path {
            &self.0
        }
    }

    impl Drop for TempDirectory {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }
}
