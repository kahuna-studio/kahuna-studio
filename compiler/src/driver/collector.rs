use std::path::{Path, PathBuf};

// Data Model

#[derive(Debug)]
pub struct ProjectLayout {
  pub project_toml: Option<PathBuf>,
  pub source_files: SourceFiles,
}

#[derive(Debug, Default)]
pub struct SourceFiles {
  pub patches: Vec<SourceFile>,
  pub modules: Vec<SourceFile>,
  pub libs: Vec<SourceFile>,
}

#[derive(Debug, Clone)]
pub struct SourceFile {
  pub path: PathBuf,
}

#[derive(Debug, Clone, Copy)]
pub struct Span {
  pub start: usize,
  pub end: usize,
}

#[derive(Debug)]
pub enum Location {
  Project,
  Directory(PathBuf),
  File(PathBuf),
  Span {
    file: PathBuf,
    span: Span,
  },
}

// Diagnostic Model and Mapping

#[derive(Debug)]
pub struct Diagnostic {
  pub id: String,
  pub message: String,
  pub location: Location,
}

#[derive(Debug)]
pub enum CollectorError {
  ProjectTomlMissing,
  SourceDirMissing,
  DirectoryReadFailed {
    path: PathBuf,
    cause: String,
  },
  UnknownKhFileType {
    path: PathBuf,
  },
}

pub trait ToDiagnostic {
  fn to_diagnostic(&self, namespace: &str) -> Diagnostic;
}

impl ToDiagnostic for CollectorError {
  fn to_diagnostic(&self, ns: &str) -> Diagnostic {
    match self {
      CollectorError::ProjectTomlMissing => Diagnostic {
        id: format!("{ns}/project-toml-missing"),
        message: "project.toml is missing".into(),
        location: Location::Project,
      },

      CollectorError::SourceDirMissing => Diagnostic {
        id: format!("{ns}/source-dir-missing"),
        message: "src directory is missing".into(),
        location: Location::Project,
      },

      CollectorError::DirectoryReadFailed { path, cause } => Diagnostic {
        id: format!("{ns}/directory-read-failed"),
        message: format!("failed to read directory: {cause}"),
        location: Location::Directory(path.clone()),
      },

      CollectorError::UnknownKhFileType { path } => Diagnostic {
        id: format!("{ns}/unknown-kh-file-type"),
        message: "unknown .kh file type".into(),
        location: Location::File(path.clone()),
      },
    }
  }
}

// Result Type

pub struct CollectResult {
  pub layout: ProjectLayout,
  pub diagnostics: Vec<Diagnostic>
}

// Entry Point

pub fn collect_project_layout(root: &Path) -> CollectResult {

  let mut semantic_errors = Vec::<CollectorError>::new();

  let project_toml_path = root.join("project.toml");

  let project_toml = if project_toml_path.exists() {
    Some(project_toml_path.strip_prefix(root).unwrap().to_path_buf())
  } else {
    semantic_errors.push(CollectorError::ProjectTomlMissing);
    None
  };

  let mut source_files = SourceFiles::default();
  let src_dir = root.join("src");

  if src_dir.exists() {
    collect_src_recursive(&src_dir, root, &mut source_files, &mut semantic_errors);
  } else {
    semantic_errors.push(CollectorError::SourceDirMissing);
  }

  let diagnostics = semantic_errors
    .into_iter()
    .map(|e| e.to_diagnostic("collector"))
    .collect();

  CollectResult {
    layout: ProjectLayout {
      project_toml,
      source_files
    },
    diagnostics
  }
}

// Recursive Traversal

fn collect_src_recursive(
  dir: &Path,
  root: &Path,
  out: &mut SourceFiles,
  errors: &mut Vec<CollectorError>,
) {
  let entries = match std::fs::read_dir(dir) {
    Ok(e) => e,
    Err(e) => {
      errors.push(CollectorError::DirectoryReadFailed {
        path: dir.to_path_buf(),
        cause: e.to_string(),
      });
      return;
    }
  };

  for entry in entries {
    let entry = match entry {
      Ok(e) => e,
      Err(e) => {
        errors.push(CollectorError::DirectoryReadFailed {
          path: dir.to_path_buf(),
          cause: e.to_string(),
        });
        continue;
      }
    };

    let path = entry.path();

    if path.is_dir() {
      collect_src_recursive(&path, root, out, errors);
    } else {
      classify_file(&path, root, out, errors);
    }
  }
}

// File Classification

fn classify_file(
  path: &Path,
  root: &Path,
  out: &mut SourceFiles,
  errors: &mut Vec<CollectorError>,
) {
  let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
    return;
  };

  let relative_path = path.strip_prefix(root).unwrap().to_path_buf();

  if name.ends_with(".patch.kh") {
    out.patches.push(SourceFile {
      path: relative_path,
    });
  } else if name.ends_with(".module.kh") {
    out.modules.push(SourceFile {
      path: relative_path,
    });
  } else if name.ends_with(".lib.kh") {
    out.libs.push(SourceFile {
      path: relative_path,
    });
  } else if name.ends_with(".kh") {
    errors.push(CollectorError::UnknownKhFileType {
      path: relative_path,
    });
  }
}
