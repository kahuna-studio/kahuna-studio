use std::collections::HashMap;

#[derive(Debug, Clone)]
pub struct Patch {
    pub modules: Vec<ModuleInstance>,
    pub connections: Vec<Connection>,
}

#[derive(Debug, Clone)]
pub struct ModuleInstance {
    pub id: String,
    pub module: Module,
}

#[derive(Debug, Clone)]
pub struct Module {
    pub module_type: String,
    // You can add input/output port info here if needed
}

#[derive(Debug, Clone)]
pub struct Connection {
    pub from_module: String,
    pub from_port: String,
    pub to_module: String,
    pub to_port: String,
}

#[derive(Debug)]
pub enum PatchParseError {
    InvalidStart,
    MissingSection(&'static str),
    InvalidModuleLine(String),
    InvalidConnectionLine(String),
    Other(String),
}

impl std::fmt::Display for PatchParseError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            PatchParseError::InvalidStart => write!(f, "Patch must start with 'patch <name>'"),
            PatchParseError::MissingSection(s) => write!(f, "Missing section: {}", s),
            PatchParseError::InvalidModuleLine(l) => write!(f, "Invalid module line: {}", l),
            PatchParseError::InvalidConnectionLine(l) => write!(f, "Invalid connection line: {}", l),
            PatchParseError::Other(msg) => write!(f, "{}", msg),
        }
    }
}

impl std::error::Error for PatchParseError {}

pub fn parse_patch_code(code: &str) -> Result<Patch, PatchParseError> {
    let lines: Vec<&str> = code.lines().collect();
    if lines.is_empty() || !lines[0].trim_start().starts_with("patch ") {
        return Err(PatchParseError::InvalidStart);
    }

    // Find section headers and collect lines
    let mut section_lines: HashMap<&str, Vec<&str>> = HashMap::new();
    let mut section: Option<&str> = None;
    for line in lines.iter().skip(1) {
        let trimmed = line.trim_end();
        if trimmed == "  modules:" {
            section = Some("modules");
            section_lines.insert("modules", Vec::new());
            continue;
        } else if trimmed == "  patch:" {
            section = Some("patch");
            section_lines.insert("patch", Vec::new());
            continue;
        }
        if let Some(sec) = section {
            section_lines.get_mut(sec).unwrap().push(trimmed);
        }
    }
    let module_lines = section_lines.get("modules").ok_or(PatchParseError::MissingSection("modules"))?;
    let patch_lines = section_lines.get("patch").ok_or(PatchParseError::MissingSection("patch"))?;

    // Parse modules
    let mut modules = Vec::new();
    for line in module_lines {
        let line = line.trim();
        if line.is_empty() { continue; }
        if !line.starts_with("    ") {
            return Err(PatchParseError::InvalidModuleLine(line.to_string()));
        }
        let parts: Vec<&str> = line.trim().split(':').map(|s| s.trim()).collect();
        if parts.len() != 2 {
            return Err(PatchParseError::InvalidModuleLine(line.to_string()));
        }
        let id = parts[0].to_string();
        let module_type = parts[1].to_string();
        modules.push(ModuleInstance {
            id,
            module: Module { module_type },
        });
    }

    // Parse connections (simple: [from_module].[from_port] : [to_module].[to_port])
    let mut connections = Vec::new();
    for line in patch_lines {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') { continue; }
        // Example: [osc].out : [filter].in
        let parts: Vec<&str> = line.split(':').collect();
        if parts.len() != 2 {
            return Err(PatchParseError::InvalidConnectionLine(line.to_string()));
        }
        let from = parts[0].trim();
        let to = parts[1].trim();
        let (from_module, from_port) = parse_endpoint(from)?;
        let (to_module, to_port) = parse_endpoint(to)?;
        connections.push(Connection {
            from_module,
            from_port,
            to_module,
            to_port,
        });
    }

    Ok(Patch { modules, connections })
}

fn parse_endpoint(s: &str) -> Result<(String, String), PatchParseError> {
    // Accepts [module].port or [module] . port
    let s = s.trim();
    if let Some(idx) = s.find('.') {
        let (module, port) = s.split_at(idx);
        let module = module.trim().trim_start_matches('[').trim_end_matches(']');
        let port = port[1..].trim();
        Ok((module.to_string(), port.to_string()))
    } else {
        Err(PatchParseError::Other(format!("Invalid endpoint: {}", s)))
    }
}

