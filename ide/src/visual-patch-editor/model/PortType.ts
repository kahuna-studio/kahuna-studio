import {StreamType} from './StreamType'
import {ValueType} from './ValueType'

export class PortType {
  
  public constructor(
    public readonly streamType: StreamType,
    public readonly valueType: ValueType,
    public readonly min?: number,
    public readonly max?: number) {
  }
}