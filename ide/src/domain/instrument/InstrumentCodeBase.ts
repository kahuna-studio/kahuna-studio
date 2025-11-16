import {BaseDirectory} from '../file/BaseDirectory'

export class InstrumentCodeBase {
  public constructor(
    public readonly id: InstrumentId,
    public readonly name: string,
    public readonly fileStructure: BaseDirectory) {
  }
}
export type InstrumentId = String
