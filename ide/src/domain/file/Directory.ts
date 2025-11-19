import {DirectoryItem, DirectoryItemType} from './DirectoryItem'

export class Directory extends DirectoryItem {

  public readonly directoryItemType = DirectoryItemType.directory
  public readonly movable = true

  public constructor(
    path: string,
    subDirectories: DirectoryItem[]) {

    super(path, subDirectories)
  }
}
