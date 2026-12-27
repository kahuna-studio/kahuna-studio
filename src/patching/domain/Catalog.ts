/* What a patch of an instrument can be made of, as the compiler of the instrument describes it. */

export interface Catalog {
  units: UnitDescription[];
  interfaces: InterfaceDescription[];
  merge: MergeDescription;
  /* Units of the libraries that patches can't use yet. */
  unsupportedUnits: { unit: string; reason: string }[];
}

export interface UnitDescription {
  /* As patches refer to it, e.g. "kahuna-std/adsr". */
  unit: string;
  kind: 'module' | 'converter' | 'operator' | 'region';
  /* What node ids are built from, e.g. "adsr" for "adsr_0". */
  shortName: string;
  inputs: PortDescription[];
  outputs: PortDescription[];
}

export interface InterfaceDescription {
  interface: string;
  inputs: PortDescription[];
  outputs: PortDescription[];
}

export interface MergeDescription {
  modes: string[];
  inputs: PortDescription[];
  outputs: PortDescription[];
}

export interface PortDescription {
  name: string;
  /* Kind and value type are absent for the ports of a merge: they are those of what is connected. */
  kind?: 'event' | 'signal' | 'parameter' | 'number';
  valueType?: string;
  /* Ports of an enum type only: its variants. */
  options?: string[];
  /* Inputs only. */
  arity?: 'required' | 'optional' | 'variadic';
  /* Variadic inputs only. */
  minConnections?: number;
  default?: number | boolean;
  /* `null` is an open side. */
  range?: [number | null, number | null];
}
