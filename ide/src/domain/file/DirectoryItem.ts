export abstract class DirectoryItem {

  public abstract readonly directoryItemType: DirectoryItemType
  public abstract readonly movable: boolean

  protected constructor(
    public readonly path: string,
    public readonly subDirectories: DirectoryItem[] | null) {
  }

  public getName = () => this.path.replace(/\.[^/]+$/, '')
}

export enum DirectoryItemType {
  directory,
  file
}
