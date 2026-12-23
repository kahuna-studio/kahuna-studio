/* Where the nodes of a patch are drawn, as `patch.layout.json` holds it. It is kept apart from the
   patch, so that moving a node changes nothing the compiler reads. As in the patch, fields that these
   types don't name are kept. */

export interface PatchLayout {
  /** By node id, which is unique across all regions. A node without an entry is placed automatically. */
  readonly nodes?: Readonly<Record<string, Position>>;
}

/** Relative to the enclosing region, or to the canvas outside of all regions. */
export interface Position {
  readonly x: number;
  readonly y: number;
}
