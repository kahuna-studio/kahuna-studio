import type { PatchCompiler } from '../application/PatchCompiler';
import type { Catalog, PortDescription } from '../domain/Catalog';
import type { Diagnostic } from '../domain/Diagnostic';

/** Calls a command of the Tauri backend (`invoke` of `@tauri-apps/api/core`). */
export type Invoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

/**
 * The Kahuna compiler, run by the backend as a process. The answers are the JSON of its `catalog` and
 * `analyze` commands.
 */
export class TauriPatchCompiler implements PatchCompiler {
  private readonly invoke: Invoke;

  constructor(invoke: Invoke) {
    this.invoke = invoke;
  }

  public async catalog(instrumentPath: string): Promise<Catalog> {
    return toCatalog(await this.invoke<CompilerCatalog>('compiler_catalog', { path: instrumentPath }));
  }

  public analyze(instrumentPath: string, patch: string): Promise<Diagnostic[]> {
    return this.invoke<Diagnostic[]>('compiler_analyze', { path: instrumentPath, patch });
  }
}

/* The catalog as the compiler writes it. */
interface CompilerCatalog {
  units: (Omit<Catalog['units'][number], 'shortName' | 'inputs' | 'outputs'> & {
    short_name: string;
    inputs: CompilerPort[];
    outputs: CompilerPort[];
  })[];
  interfaces: { interface: string; inputs: CompilerPort[]; outputs: CompilerPort[] }[];
  merge: { modes: string[]; inputs: CompilerPort[]; outputs: CompilerPort[] };
  unsupported_units: Catalog['unsupportedUnits'];
}

type CompilerPort = Omit<PortDescription, 'valueType' | 'minConnections'> & {
  value_type?: string;
  min_connections?: number;
};

function toCatalog({ units, interfaces, merge, unsupported_units }: CompilerCatalog): Catalog {
  return {
    units: units.map(({ short_name, ...unit }) => ({ ...withPorts(unit), shortName: short_name })),
    interfaces: interfaces.map(withPorts),
    merge: withPorts(merge),
    unsupportedUnits: unsupported_units,
  };
}

function withPorts<T extends { inputs: CompilerPort[]; outputs: CompilerPort[] }>(described: T) {
  return { ...described, inputs: described.inputs.map(toPort), outputs: described.outputs.map(toPort) };
}

function toPort({ value_type, min_connections, ...port }: CompilerPort): PortDescription {
  return {
    ...port,
    ...(value_type !== undefined && { valueType: value_type }),
    ...(min_connections !== undefined && { minConnections: min_connections }),
  };
}
