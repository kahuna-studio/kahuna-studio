import {File, FileId} from './File'

export class InstrumentFile extends File {
  
  public override readonly movable = false
  
  public constructor(id: FileId) {
    super(id, 'instrument.json5')
  }
}
