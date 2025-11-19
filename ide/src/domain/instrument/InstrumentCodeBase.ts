
import {DirectoryItem} from '../file/DirectoryItem'

export class InstrumentCodeBase {
  public constructor(
    public readonly path: string,
    public readonly content: DirectoryItem[]) {
  }
}
