import {switchMap} from 'rxjs'
import {Injectable} from '@angular/core'
import {ApplicationContext} from './application-context'
import {map} from 'rxjs/operators'
import {FileSystem} from '../infrastructure/file-system'
import {Manifest} from '../domain/project/manifest'
import {stringify} from 'smol-toml'

@Injectable({providedIn: 'root'})
export class NewProjectService {
  public constructor(
    private readonly fileSystem: FileSystem,
    private readonly applicationContext: ApplicationContext) {
  }

  public createProject(parentDirectory: string, manifest: Manifest) {

    this.fileSystem.createDirectory(parentDirectory, manifest.projectHandle)
      .pipe(
        map(() => this.toProjectTomlFileContents(manifest)),
        switchMap(fileContents => this.fileSystem.saveFile(this.createProjectTomlFilePath(parentDirectory, manifest), fileContents)),
        switchMap(() => this.applicationContext.loadProject(this.createProjectDirectoryPath(parentDirectory, manifest))))
      .subscribe()
  }

  private toProjectTomlFileContents(manifest: Manifest) {
    return stringify({
      id: manifest.creatorHandle + '.' + manifest.projectHandle,
      name: manifest.projectName,
      version: manifest.version.toString()
    })
  }

  private createProjectDirectoryPath(parentDirectory: string, manifest: Manifest) {
    return parentDirectory + '/' + manifest.projectHandle
  }

  private createProjectTomlFilePath(parentDirectory: string, manifest: Manifest) {
    return this.createProjectDirectoryPath(parentDirectory, manifest) + '/project.toml'
  }
}
