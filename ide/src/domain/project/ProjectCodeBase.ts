
import {DirectoryItem} from '../file/DirectoryItem'

export class ProjectCodeBase {
  public constructor(
    public readonly path: string,
    public readonly content: DirectoryItem[]) {
  }
}
