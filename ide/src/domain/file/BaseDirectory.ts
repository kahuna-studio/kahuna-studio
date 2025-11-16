import {DirectoryItem} from './DirectoryItem'

export class BaseDirectory {
  
  public constructor(
    public readonly path: string,
    public readonly content: DirectoryItem[]) {
  }
}
