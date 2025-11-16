import {File, FileId, FileType} from './File'

export class ModuleFile extends File {
  
  public override readonly movable = true
  public override readonly type = FileType.module
  
  public constructor(id: FileId, name: string) {
    super(id, name)
  }
}
