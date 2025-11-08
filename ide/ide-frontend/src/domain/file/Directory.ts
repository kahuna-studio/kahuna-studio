import {DirectoryItem} from './DirectoryItem'

export class Directory extends DirectoryItem {
  
  public readonly movable = true
  
  public constructor(
    id: DirectoryId,
    name: String,
    public readonly content: DirectoryItem[]) {
    
    super(id, name)
  }
}
export type DirectoryId = String
