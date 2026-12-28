import type { PortDescription } from './Catalog';
import type { Diagnostic } from './Diagnostic';

/* What the compiler finds out about a patch. */
export interface Analysis {
  diagnostics: readonly Diagnostic[];
  ranges: PortRanges;
}

/* The values that can arrive at the ports, by `node.port`. A port whose values are unknown is missing. */
export interface PortRanges {
  outputs: Readonly<Record<string, NonNullable<PortDescription['range']>>>;
}
