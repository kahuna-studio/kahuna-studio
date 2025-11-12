import {File, FileId, FileType} from './File'

export class PatchFile extends File {
  
  public override readonly movable = true
  public override readonly type = FileType.patch
  
  public constructor(id: FileId, name: string) {
    super(id, name)
  }
}
