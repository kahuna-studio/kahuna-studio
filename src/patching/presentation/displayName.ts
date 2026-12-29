/* How the names of units and ports read in the editor. Pure functions. */

/** A name with spaces in place of its underscores and hyphens. */
export function displayName(name: string): string {
  return name.replace(/[_-]+/g, ' ');
}

/** The name of a port; the connections of a variadic input, such as `in[1]`, share the name `in`. */
export function portDisplayName(portId: string): string {
  return displayName(withoutIndex(portId));
}

export function withoutIndex(portId: string): string {
  return portId.replace(/\[\d+\]$/, '');
}
