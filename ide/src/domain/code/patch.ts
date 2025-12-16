import {ModuleInstance} from './module-instance'
import {Connection} from './connection'

export class Patch {
  constructor(
    public readonly moduleInstances: ModuleInstance[],
    public readonly connections: Connection[]) {
  }
}
