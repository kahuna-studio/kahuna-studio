import {DirectoryItem} from './DirectoryItem'

export class BaseDirectory {
  
  public constructor(
    public readonly path: String,
    public readonly content: DirectoryItem[]) {
  }
}
