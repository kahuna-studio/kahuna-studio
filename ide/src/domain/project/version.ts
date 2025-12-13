export class Version {

  private static readonly SEMVER_REGEX =
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?$/

  public constructor(
    public readonly major: number,
    public readonly minor: number,
    public readonly patch: number,
    public readonly preReleaseIdentifier: string | null) {
  }

  public toString = () =>
    this.major.toString() + '.' + this.minor.toString() + '.' + this.patch.toString()
    + (this.preReleaseIdentifier === null ? '' : '-' + this.preReleaseIdentifier)

  public static parse(input: string): Version {

    const match = this.SEMVER_REGEX.exec(input)
    if (!match)
      throw new Error('Cannot parse invalid version string')

    const [, major, minor, patch, prerelease] = match

    return new Version(
      Number(major),
      Number(minor),
      Number(patch),
      prerelease ? prerelease : null)
  }

  public static isValid(input: string): boolean {
    return this.SEMVER_REGEX.test(input)
  }
}
