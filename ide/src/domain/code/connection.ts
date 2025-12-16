export class Connection {
  constructor(
    public readonly sourceModuleId: string,
    public readonly sourcePortId: string,
    public readonly targetModuleId: string,
    public readonly targetPortId: string) {
  }
}
