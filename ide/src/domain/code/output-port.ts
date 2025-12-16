import {Port} from './port'
import {PortType} from './port-type'

export class OutputPort extends Port {
  public constructor(
    public readonly id: string,
    public readonly type: PortType) {
    super()
  }
}
