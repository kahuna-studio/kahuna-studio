import {Directory} from './Directory'
import {DirectoryItem, DirectoryItemType} from './DirectoryItem'

export abstract class File extends DirectoryItem {
  
  public readonly directoryItemType = DirectoryItemType.file
  
  protected constructor(
    id: FileId,
    name: String) {
    
    super(id, name, null)
  }
}
export type FileId = String
