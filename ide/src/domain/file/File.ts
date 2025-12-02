import {DirectoryItem, DirectoryItemType} from './DirectoryItem'

export abstract class File extends DirectoryItem {

  public readonly directoryItemType = DirectoryItemType.file
  abstract readonly type: FileType

  protected constructor(
    path: string) {

    super(path,null)
  }

  public getLabel = () => this.getName().replace(/\.[^/.]+$/, '')
}

export enum FileType {
  module = 'module',
  patch = 'patch',
  configuration = 'configuration',
  external = 'external'
}
