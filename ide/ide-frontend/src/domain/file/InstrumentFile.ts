import {File, FileId, FileType} from './File'

export class InstrumentFile extends File {
  
  public override readonly movable = false
  public override type = FileType.instrument
  
  public constructor(id: FileId) {
    super(id, 'instrument.json5')
  }
}
