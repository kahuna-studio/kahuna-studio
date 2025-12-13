import {Manifest} from './manifest'

export class Project {

  public constructor(
    public readonly path: string,
    public readonly manifest: Manifest) {
  }
}
