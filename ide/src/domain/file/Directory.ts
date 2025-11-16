import {DirectoryItem, DirectoryItemType} from './DirectoryItem'

export class Directory extends DirectoryItem {
  
  public readonly directoryItemType = DirectoryItemType.directory
  public readonly movable = true
  
  public constructor(
    id: DirectoryId,
    name: string,
    subDirectories: DirectoryItem[]) {
    
    super(id, name, subDirectories)
  }
}
export type DirectoryId = string
