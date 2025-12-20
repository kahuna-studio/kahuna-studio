import {DirectoryItem, DirectoryItemType} from './directory-item'

export class Directory extends DirectoryItem {

  public readonly directoryItemType = DirectoryItemType.directory
  public readonly movable = true

  public override readonly label = this.name

  public constructor(
    path: string,
    subDirectories: DirectoryItem[]) {

    super(path, subDirectories)
  }
}
