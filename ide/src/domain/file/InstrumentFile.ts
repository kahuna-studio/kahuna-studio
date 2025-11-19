import {File, FileType} from './File'

export class InstrumentFile extends File {

  public override readonly movable = false
  public override type = FileType.instrument

  public constructor(path: string) {
    super(path)
  }
}
