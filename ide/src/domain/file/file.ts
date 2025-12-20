import {DirectoryItem, DirectoryItemType} from './directory-item'

export abstract class File extends DirectoryItem {

  public readonly directoryItemType = DirectoryItemType.file
  abstract readonly type: FileType

  public override readonly label = this.name

  protected constructor(
    path: string) {

    super(path,null)
  }
}

export enum FileType {
  module = 'module',
  patch = 'patch',
  projectManifest = 'projectManifest',
  external = 'external'
}
