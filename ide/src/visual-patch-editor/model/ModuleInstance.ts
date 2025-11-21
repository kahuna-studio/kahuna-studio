import {InputPort} from './InputPort'
import {OutputPort} from './OutputPort'

export class ModuleInstance {
  constructor(
    public readonly id: string,
    public readonly type: string,
    public readonly name: string,
    public readonly inputPorts: InputPort[],
    public readonly outputPorts: OutputPort[]) {
  }
}
