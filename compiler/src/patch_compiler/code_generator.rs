use std::collections::{HashMap, HashSet};
use crate::patch_compiler::connection_parser::{Connection, Endpoint};
use crate::patch_compiler::patch_code_parser::{ModuleInstance, Patch};

type ModuleId = String;
type PortName = String;

pub fn generate_code(patch: &Patch) -> String {
  
  println!("Generating code for patch: {:?}", patch);

  String::new()
  /*
  let graph = build_graph(patch);

  let connected: HashSet<_> = patch.connections.iter()
    .flat_map(|c| [&c.source, &c.target])
    .cloned()
    .collect();

  let modules: Vec<_> = patch.modules
    .iter()
    .filter(|m| connected
      .iter()
      .filter_map(|e| match e {
        Endpoint::ModuleInstance(id) => Some(id),
        _ => None,
      })
      .any(|id| id == &m.id))
    .cloned()
    .collect();

  let order = topo_sort(&modules, &graph);
  let outputs = collect_outputs(&modules, &graph);

  let mut code = String::new();
  code.push_str("// GENERATED FILE — DO NOT EDIT\n\n");

  for m in &modules {
    code.push_str(&format!(
      "use crate::{}_module::{}Module;\n",
      m.module.name.to_lowercase(),
      m.module.name
    ));
  }

  code.push('\n');
  code.push_str(&gen_struct(&modules, &outputs));
  code.push_str(&gen_new_fn(&modules, &outputs));
  code.push_str(&gen_process_fn(&order, &graph, &outputs));

  code
}

#[derive(Default, Debug)]
struct Graph<'a> {
  incoming: HashMap<Endpoint, Vec<&'a Connection>>,
  outgoing: HashMap<Endpoint, Vec<&'a Connection>>,
}

fn build_graph(patch: &Patch) -> Graph {
  let mut g = Graph::default();

  for c in &patch.connections {
    g.outgoing.entry(c.source.clone()).or_default().push(c);
    g.incoming.entry(c.target.clone()).or_default().push(c);
  }

  g
}

fn collect_outputs(
  modules: &[ModuleInstance],
  graph: &Graph,
) -> HashMap<ModuleId, Vec<PortName>> {
  let mut map = HashMap::<ModuleId, HashSet<PortName>>::new();

  for m in modules {
    map.entry(m.id.clone()).or_default();
  }

  for (module_id, conns) in &graph.outgoing {
    for c in conns {
      map.entry(module_id.clone())
        .or_default()
        .insert(c.source_port.clone());
    }
  }

  map.into_iter()
    .map(|(k, v)| (k, v.into_iter().collect()))
    .collect()
}

fn topo_sort(modules: &[ModuleInstance], graph: &Graph) -> Vec<ModuleId> {
  
  let mut indegree = HashMap::<ModuleId, usize>::new();

  for m in modules {
    let count = graph.incoming.get(&m.id).map(|v| v.len()).unwrap_or(0);
    indegree.insert(m.id.clone(), count);
  }

  let mut queue: Vec<_> = indegree
    .iter()
    .filter(|(_, d)| **d == 0)
    .map(|(k, _)| k.clone())
    .collect();

  let mut result = Vec::new();

  println!("Queue: {:?}", queue);
  println!("Graph: {:?}", graph);
  
  while let Some(id) = queue.pop() {
    result.push(id.clone());

    if let Some(edges) = graph.outgoing.get(&id) {
      for e in edges {
        let d = indegree.get_mut(&e.target).unwrap();
        *d -= 1;
        if *d == 0 {
          queue.push(e.target.clone());
        }
      }
    }
  }

  assert!(result.len() == modules.len(), "Cycle detected");
  result
}

fn gen_struct(
  modules: &[ModuleInstance],
  outputs: &HashMap<ModuleId, Vec<PortName>>,
) -> String {
  let mut s = String::new();

  s.push_str("pub struct Patch {\n");

  for m in modules {
    s.push_str(&format!(
      "  {}: {}Module,\n",
      m.id, m.module.name
    ));
  }

  s.push('\n');

  for (module, ports) in outputs {
    for port in ports {
      s.push_str(&format!(
        "  {}__{}: Vec<f32>,\n",
        module, port
      ));
    }
  }

  s.push_str("}\n\n");
  s
}

fn gen_new_fn(
  modules: &[ModuleInstance],
  outputs: &HashMap<ModuleId, Vec<PortName>>,
) -> String {
  let mut s = String::new();

  s.push_str("impl Patch {\n");
  s.push_str("  pub fn new(buffer_size: usize) -> Self {\n");
  s.push_str("    let sample_rate = 44100.0;\n");
  s.push_str("    Self {\n");

  for m in modules {
    s.push_str(&format!(
      "      {}: {}Module::new(buffer_size, sample_rate),\n",
      m.id, m.module.name
    ));
  }

  s.push('\n');

  for (module, ports) in outputs {
    for port in ports {
      s.push_str(&format!(
        "      {}__{}: vec![0.0; buffer_size],\n",
        module, port
      ));
    }
  }

  s.push_str("    }\n  }\n\n");
  s
}

fn gen_process_fn(
  order: &[ModuleId],
  graph: &Graph,
  outputs: &HashMap<ModuleId, Vec<PortName>>,
) -> String {
  let mut s = String::new();

  s.push_str("  pub fn process(&mut self, audio_output: &mut [f32]) {\n");
  s.push_str("    let buffer_size = audio_output.len();\n\n");

  for module in order {
    let inputs: Vec<String> = graph
      .incoming
      .get(module)
      .map(|conns| {
        conns.iter().map(|c| {
          format!(
            "Some(self.{}__{}.as_slice())",
            c.source, c.source_port
          )
        }).collect()
      })
      .unwrap_or_default();

    let outputs_code: Vec<String> = outputs
      .get(module)
      .unwrap_or(&vec![])
      .iter()
      .map(|p| {
        format!(
          "&mut self.{}__{}[..buffer_size]",
          module, p
        )
      })
      .collect();

    s.push_str(&format!(
      "    self.{module}.process(\n      &[{}],\n      &mut [{}],\n    );\n\n",
      inputs.join(", "),
      outputs_code.join(", "),
    ));
  }

  if let Some(last) = order.last() {
    if let Some(ports) = outputs.get(last) {
      let port = &ports[0];
      s.push_str(&format!(
        "    for i in 0..buffer_size {{ audio_output[i] = self.{last}__{port}[i]; }}\n"
      ));
    }
  }

  s.push_str("  }\n}\n");
  s
   */
}
