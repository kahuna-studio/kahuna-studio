import {StreamType} from './stream-type'
import {ValueType} from './value-type'

export class PortType {

  public constructor(
    public readonly streamType: StreamType,
    public readonly valueType: ValueType,
    public readonly min?: number,
    public readonly max?: number) {
  }
}
