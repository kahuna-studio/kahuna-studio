import {Injectable} from '@angular/core'
import {ProjectCodeBase} from './project-code-base'
import {ProjectManifestFile} from '../file/project-manifest-file'
import {Directory} from '../file/directory'
import {PatchFile} from '../file/patch-file'
import {ModuleFile} from '../file/module-file'
import {BehaviorSubject, filter, from, Observable, of, switchMap, take, tap} from 'rxjs'
import {File} from '../file/file'
import {map} from 'rxjs/operators'
import {DirectoryItem, DirectoryItemType} from '../file/directory-item'
import {fromPromise} from 'rxjs/internal/observable/innerFrom'
import {invoke} from '@tauri-apps/api/core'
import {ExternalFile} from '../file/external-file'
import {Project} from './project'
import {parse} from 'smol-toml'
import {FileSystem} from '../../infrastructure/file-system'
import {Manifest} from './manifest'
import {Version} from './version'
import { join } from "@tauri-apps/api/path"

@Injectable({providedIn: 'root'})
export class ProjectCodeBaseRepository {

  private readonly _currentCodeBase$ = new BehaviorSubject<ProjectCodeBase | null>(null)
  public readonly currentCodeBase$ = this._currentCodeBase$.asObservable()

  public constructor(private readonly fileSystem: FileSystem) {
  }

  public load(path: string): Observable<void> {
    return fromPromise(
      invoke(
        'get_directory_contents',
        {
          path,
          ignoreDirectories: ['.git']
        }
      )).pipe(
      map(directoryContents => this.mapDirectoryContents(directoryContents as any[])),
      tap(x => console.log(x)),
      map(directoryItems => new ProjectCodeBase(path, directoryItems)),
      tap(projectCodeBase => {
        console.log('projectCodeBase', projectCodeBase)
        this._currentCodeBase$.next(projectCodeBase)
      }),
      map(_ => void 0))
  }

  public unLoad(): Observable<void> {
    this._currentCodeBase$.next(null)
    return of(void 0)
  }

  public getFile(path: string): Observable<File | null> {
    return this._currentCodeBase$.pipe(
      take(1),
      filter(codeBase => codeBase !== null),
      map(codeBase => codeBase.content),
      map(directoryItems => this.findFileByPath(directoryItems, path)))
  }

  public getProject = (): Observable<Project | null> =>
    this.withAbsolutePath('package.toml').pipe(
      switchMap(path => fromPromise(invoke<string | null>('get_file_contents', {path: path}))
        .pipe(map(fileContents => fileContents !== null
          ? this.parseProject(path.substring(0, path.length - 'package.toml'.length - 1), fileContents)
          : null))))

  public getModuleCode = (path: string): Observable<string> =>
    this.withAbsolutePath(path).pipe(
      switchMap(path => fromPromise(invoke<string | null>('get_file_contents', {path: path}))),
      map(fileContents => fileContents === null ? '' : fileContents))

  public getPatchCode = (path: string): Observable<string> =>
    this.withAbsolutePath(path).pipe(
      switchMap(path => fromPromise(invoke<string | null>('get_file_contents', {path: path}))),
      map(fileContents => fileContents === null ? '' : fileContents))

  public saveFile = (path: string, contents: string): Observable<void> =>
    this.withAbsolutePath(path).pipe(
      switchMap(path => this.fileSystem.saveFile(path, contents)))

  private mapDirectoryContents(items: any[], pathPrefix = ''): DirectoryItem[] {

    if (pathPrefix !== '')
      pathPrefix = pathPrefix + '/'

    return items.map(item => {

      const path = pathPrefix + item.name

      if (item.children !== null) {
        return new Directory(
          path,
          this.mapDirectoryContents(item.children, path))
      } else if (item.name.endsWith('.module.kh')) {
        return new ModuleFile(path)
      } else if (item.name.endsWith('.patch.kh')) {
        return new PatchFile(path)
      } else if (item.name === 'package.toml' && pathPrefix === '') {
        return new ProjectManifestFile(path)
      } else {
        return new ExternalFile(path)
      }
    })
  }

  private findFileByPath(directoryItems: DirectoryItem[], path: string): File | null {
    for (const item of directoryItems) {
      if (item.directoryItemType === DirectoryItemType.file && item.path === path) {
        return item as unknown as File
      }
      if (item.directoryItemType === DirectoryItemType.directory && item.children!.length) {
        const found = this.findFileByPath(item.children!, path)
        if (found) return found
      }
    }
    return null
  }

  private withAbsolutePath = (path: string): Observable<string> =>
    this.currentCodeBase$.pipe(
      take(1),
      filter(codeBase => codeBase !== null),
      map(codeBase => codeBase.path),
      switchMap(basePath => from(join(basePath, path))))

  private parseProject = (path: string, fileContents: string) =>
    new Project(
      path,
      this.parseManifest(fileContents))

  private parseManifest(fileContents: string): Manifest {

    const tomlTable = parse(fileContents)

    const version = Version.parse(tomlTable['version'] as string)

    const [creatorHande, projectHandle] = (tomlTable['id'] as string).split('.', 2)

    return new Manifest(
      creatorHande,
      projectHandle,
      version,
      tomlTable['name'] as string)
  }
}

