import {File, FileType} from './file'

export class ExternalFile extends File {

  public override readonly movable = true
  public override readonly type = FileType.external

  public constructor(path: string) {
    super(path)
  }
}
