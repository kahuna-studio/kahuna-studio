import {Port} from './Port'
import {PortType} from './PortType'

export class OutputPort extends Port {
  public constructor(
    public readonly id: string,
    public readonly type: PortType) {
    super()
  }
}