export abstract class DirectoryItem {

  public abstract readonly directoryItemType: DirectoryItemType
  public abstract readonly movable: boolean

  public abstract readonly label: string
  public readonly name: string

  protected constructor(
    public readonly path: string,
    public readonly subDirectories: DirectoryItem[] | null) {

    const parts = this.path.split('/')
    this.name = parts[parts.length - 1]
  }
}

export enum DirectoryItemType {
  directory,
  file
}
