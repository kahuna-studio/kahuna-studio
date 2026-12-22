/* One error of a patch, with the place it can be shown at. */
export interface Diagnostic {
  code: string;
  message: string;
  node?: string;
  /* A port of `node`. */
  port?: string;
  edge?: { from: string; to: string };
}
