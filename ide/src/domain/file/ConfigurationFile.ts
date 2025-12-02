import {File, FileType} from './File'

export class ConfigurationFile extends File {

  public override readonly movable = false
  public override type = FileType.configuration

  public constructor(path: string) {
    super(path)
  }
}
