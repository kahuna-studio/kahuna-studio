import {DirectoryItem, DirectoryItemType} from './DirectoryItem'

export abstract class File extends DirectoryItem {
  
  public readonly directoryItemType = DirectoryItemType.file
  abstract readonly type: FileType
  
  protected constructor(
    id: FileId,
    name: string) {
    
    super(id, name, null)
  }
  
  public getLabel = () => this.name.replace(/\.[^/.]+$/, '')
}
export type FileId = string

export enum FileType {
  module = 'module',
  patch = 'patch',
  instrument = 'instrument',
}
