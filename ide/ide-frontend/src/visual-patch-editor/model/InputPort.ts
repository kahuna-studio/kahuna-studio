import {Port} from './Port'
import {PortType} from './PortType'

export class InputPort extends Port {
  public constructor(
    public readonly id: string,
    public readonly type: PortType,
    public readonly defaultValue: number | null = null) {
    super()
  }
}