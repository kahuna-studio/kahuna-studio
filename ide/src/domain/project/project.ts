export class Project {

  public constructor(
    public readonly path: string,
    public readonly id: string,
    public readonly name: string,
    public readonly description: string | null,
    public readonly version: string
  ) {
  }
}
