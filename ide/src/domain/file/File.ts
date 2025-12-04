import {DirectoryItem, DirectoryItemType} from './DirectoryItem'

export abstract class File extends DirectoryItem {

  public readonly directoryItemType = DirectoryItemType.file
  abstract readonly type: FileType

  public override readonly label = this.name.replace(/\.[^/.]+$/, '')

  protected constructor(
    path: string) {

    super(path,null)
  }
}

export enum FileType {
  module = 'module',
  patch = 'patch',
  configuration = 'configuration',
  external = 'external'
}
