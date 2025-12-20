import {File, FileType} from './file'

export class ProjectManifestFile extends File {

  public override readonly movable = false
  public override type = FileType.projectManifest

  public constructor(path: string) {
    super(path)
  }
}
