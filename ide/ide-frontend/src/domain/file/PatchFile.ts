import {File, FileId} from './File'

export class PatchFile extends File {
  
  public override readonly movable = true
  
  public constructor(id: FileId, name: string) {
    super(id, name)
  }
}
