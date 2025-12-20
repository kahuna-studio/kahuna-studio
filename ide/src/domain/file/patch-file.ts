import {File, FileType} from './file'

export class PatchFile extends File {

  public override readonly movable = true
  public override readonly type = FileType.patch

  public constructor(path: string) {
    super(path)
  }
}
