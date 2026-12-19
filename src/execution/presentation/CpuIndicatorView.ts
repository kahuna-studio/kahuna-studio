/* Label of the toolbar CPU indicator. */

export function cpuLabel(load: number | undefined): string {
  return load === undefined ? '–' : `${Math.round(load * 100)}%`;
}
