import {Port} from './port'
import {PortType} from './port-type'

export class InputPort extends Port {
  public constructor(
    public readonly id: string,
    public readonly type: PortType,
    public readonly defaultValue: number | null = null) {
    super()
  }
}
