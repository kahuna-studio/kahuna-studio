import {DirectoryId} from './Directory'
import {FileId} from './File'

export abstract class DirectoryItem {
  
  public abstract readonly directoryItemType: DirectoryItemType
  public abstract readonly movable: boolean
  
  protected constructor(
    public readonly id: FileId | DirectoryId,
    public readonly name: string,
    public readonly subDirectories: DirectoryItem[] | null) {
  }
}

export enum DirectoryItemType {
  directory,
  file
}