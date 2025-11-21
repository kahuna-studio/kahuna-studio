import {Injectable} from '@angular/core'
import {InstrumentCodeBase} from './InstrumentCodeBase'
import {InstrumentFile} from '../file/InstrumentFile'
import {Directory} from '../file/Directory'
import {PatchFile} from '../file/PatchFile'
import {ModuleFile} from '../file/ModuleFile'
import {BehaviorSubject, filter, Observable, switchMap, take} from 'rxjs'
import {File} from '../file/File'
import {map} from 'rxjs/operators'
import {DirectoryItem, DirectoryItemType} from '../file/DirectoryItem'
import {fromPromise} from 'rxjs/internal/observable/innerFrom'
import {invoke} from '@tauri-apps/api/core'
import {ExternalFile} from '../file/ExternalFile'

@Injectable({providedIn: 'root'})
export class InstrumentCodeBaseRepository {

  private readonly _currentCodeBase$ = new BehaviorSubject<InstrumentCodeBase | null>(null)
  public readonly currentCodeBase$ = this._currentCodeBase$.asObservable()

  public load(instrumentPath: string): Observable<void> {
    const directoryContents$ = fromPromise(invoke('get_directory_contents', {
      path: instrumentPath,
      ignoreDirectories: ['.git']
    }))
    return directoryContents$.pipe(
      map(directoryContents => {
        this._currentCodeBase$.next(new InstrumentCodeBase(instrumentPath, this.mapDirectoryContents(directoryContents as any[])))
        return void 0
      }))
  }

  private mapDirectoryContents(items: any[], pathPrefix = ''): DirectoryItem[] {

    if (pathPrefix !== '')
      pathPrefix = pathPrefix + '/'

    return items.map(item => {

      const path = pathPrefix + item.name

      if (item.children !== null) {
        return new Directory(
          path,
          this.mapDirectoryContents(item.children, path))
      } else if (item.name.endsWith('.kmod')) {
        return new ModuleFile(path)
      } else if (item.name.endsWith('.kpatch')) {
        return new PatchFile(path)
      } else if (item.name.endsWith('.kinst')) {
        return new InstrumentFile(path)
      } else {
        return new ExternalFile(path)
      }
    })
  }

  public getFile(path: string): Observable<File | null> {
    return this._currentCodeBase$.pipe(
      take(1),
      filter(codeBase => codeBase !== null),
      map(codeBase => codeBase.content),
      map(directoryItems => this.findFileByPath(directoryItems, path)))
  }

  private findFileByPath(directoryItems: DirectoryItem[], path: string): File | null {
    for (const item of directoryItems) {
      if (item.directoryItemType === DirectoryItemType.file && item.path === path) {
        return item as unknown as File
      }
      if (item.directoryItemType === DirectoryItemType.directory && item.subDirectories!.length) {
        const found = this.findFileByPath(item.subDirectories!, path)
        if (found) return found
      }
    }
    return null
  }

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
      switchMap(path => fromPromise(invoke<string | null>('save_file_contents', {path: path, contents: contents}))),
      map(_ => void 0))

  public withAbsolutePath = (path: string): Observable<string> =>
    this.currentCodeBase$.pipe(
      take(1),
      filter(codeBase => codeBase !== null),
      map(codeBase => codeBase.path),
      map(basePath => basePath + '/' + path))
}

