import {InputPort} from './input-port'
import { OutputPort } from './output-port';

export class Module {
  constructor(
    public readonly name: string,
    public readonly inputPorts: InputPort[],
    public readonly outputPorts: OutputPort[]) {
  }
}
