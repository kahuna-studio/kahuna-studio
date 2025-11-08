import {Directory} from './Directory'
import {DirectoryItem} from './DirectoryItem'

export abstract class File extends DirectoryItem {
  
  protected constructor(
    id: FileId,
    name: String,
    public readonly directory?: Directory) {
    
    super(id, name)
  }
}
export type FileId = String
