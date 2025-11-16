import {ModuleInstance} from './ModuleInstance'

export class Connection {
  constructor(
    public readonly sourceModuleInstance: ModuleInstance,
    public readonly sourcePortId: string,
    public readonly targetModuleInstance: ModuleInstance,
    public readonly targetPortId: string) {
  }
}