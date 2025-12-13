import {Version} from './version'

export class Manifest {

  public constructor(
    public readonly creatorHandle: string,
    public readonly projectHandle: string,
    public readonly version: Version,
    public readonly projectName: string) {
  }

  public static isValidCreatorHandle(input: string) {
    return this.isValidHandle(input)
  }

  public static isValidProjectHandle(input: string) {
    return this.isValidHandle(input)
  }

  public static isProjectValidProjectName(input: string) {
    return input.length > 0 && input.length <= 64
  }

  private static isValidHandle(input: string) {

    if (input.length === 0 || input.length > 64)
      return false

    return /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(input);
  }
}


