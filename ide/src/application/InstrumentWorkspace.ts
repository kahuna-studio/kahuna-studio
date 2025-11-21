import {BehaviorSubject, distinctUntilChanged} from 'rxjs'
import {propagateModification} from '../utils/streamLib'
import {Injectable} from '@angular/core'
import {ApplicationContext} from './ApplicationContext'
import {InstrumentCodeBaseRepository} from '../domain/instrument/InstrumentCodeBaseRepository'
import {map} from 'rxjs/operators'
import {File} from '../domain/file/File'

@Injectable({providedIn: 'root'})
export class InstrumentWorkspace {

  private _openFiles$ = new BehaviorSubject<File[]>([])
  public openFiles$ = this._openFiles$.pipe(distinctUntilChanged())

  private _currentFile$ = new BehaviorSubject<File | null>(null)
  public currentFile$ = this._currentFile$.pipe(distinctUntilChanged())
  public currentFilePath$ = this.currentFile$.pipe(map(file => file !== null ? file.path : null))
  public currentFileName$ = this.currentFile$.pipe(map(file => file !== null ? file.getName() : null))
  public currentFileType$ = this.currentFile$.pipe(map(file => file !== null ? file.type : null))

  public constructor(
    applicationContext: ApplicationContext,
    private readonly instrumentCodeBaseRepository: InstrumentCodeBaseRepository) {

    applicationContext.instrumentPath$.subscribe(_ => {
      this._currentFile$.next(null)
      this._openFiles$.next([])
    })
  }

  public openFile = (path: string) => {

    const loadFile$ = this.instrumentCodeBaseRepository.getFile(path)

    loadFile$.subscribe(file => {
      propagateModification(this._openFiles$, openFiles =>
        file !== null && !openFiles.map(file => file.path).includes(file.path)
          ? [...openFiles, file]
          : openFiles)
      this._currentFile$.next(file)
    })

    return loadFile$.pipe(map(_ => void 0))
  }

  public closeFile = (path: string) => {
    propagateModification(this._openFiles$, openFiles => {
      const index = openFiles.findIndex(f => f.path == path)
      const updatedOpenFiles = openFiles.filter(f => f.path !== path)
      const nextFileIndex = Math.min(index, updatedOpenFiles.length - 1)
      if (updatedOpenFiles.length > 0) {
        this.openFile(updatedOpenFiles[nextFileIndex].path)
      } else {
        this._currentFile$.next(null)
      }
      return updatedOpenFiles
    })
  }

  public saveAllChangedFiles() {
    this.openFiles$
      .pipe()
  }
}
