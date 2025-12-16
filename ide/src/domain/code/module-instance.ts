import {Module} from './module'


export class ModuleInstance {
  constructor(
    public readonly id: string,
    public readonly module: Module) {
  }
}
