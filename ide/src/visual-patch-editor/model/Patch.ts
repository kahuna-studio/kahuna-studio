import {ModuleInstance} from './ModuleInstance'
import {Connection} from './Connection'

export class Patch {
  constructor(
    public readonly moduleInstances: ModuleInstance[],
    public readonly connections: Connection[]) {
  }
}