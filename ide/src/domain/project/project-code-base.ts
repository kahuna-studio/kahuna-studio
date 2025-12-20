
import {DirectoryItem} from '../file/directory-item'

export class ProjectCodeBase {
  public constructor(
    public readonly path: string,
    public readonly content: DirectoryItem[]) {
  }
}
