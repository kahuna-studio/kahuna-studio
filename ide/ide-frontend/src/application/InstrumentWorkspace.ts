import {BehaviorSubject, distinctUntilChanged} from 'rxjs'
import {propagateModification} from '../utils/streamLib'
import {FileId} from '../domain/file/File'
import {Injectable} from '@angular/core'
import {ApplicationContext} from './ApplicationContext'
import {InstrumentCodeBase, InstrumentId} from '../domain/instrument/InstrumentCodeBase'
import {InstrumentCodeBaseRepository} from '../domain/instrument/InstrumentCodeBaseRepository'
import {map} from 'rxjs/operators'

@Injectable({providedIn: 'root'})
export class InstrumentWorkspace {
  
  
  private _codeBase$ = new BehaviorSubject<InstrumentCodeBase | null>(null)
  public codeBase$ = this._codeBase$.pipe(distinctUntilChanged())
  
  
  private _openFiles$ = new BehaviorSubject<FileId[]>([])
  public openFiles$ = this._openFiles$.pipe(distinctUntilChanged())
  
  private _currentFile$ = new BehaviorSubject<FileId | null>(null)
  public currentFile$ = this._currentFile$.pipe(distinctUntilChanged())
  
  public constructor(
    private readonly applicationContext: ApplicationContext,
    private readonly instrumentCodeBaseRepository: InstrumentCodeBaseRepository) {
    
    applicationContext.instrument$.subscribe(_ => {
      this._currentFile$.next(null)
      this._openFiles$.next([])
    })
    
    const dummyInstrumentId = '4aeedea0-0997-4e9d-a326-4104e8048f80'
    this.openInstrumentCodeBase(dummyInstrumentId)
  }
  
  private openInstrumentCodeBase = (instrumentId: InstrumentId) => {
    const getter = this.instrumentCodeBaseRepository.get(instrumentId)
    getter.subscribe(codeBase => {
      this._codeBase$.next(codeBase)
    })
    return getter.pipe(map(_ => {}))
  }
  
  public openFile = (fileId: FileId) => {
    propagateModification(this._openFiles$, openFiles => [...openFiles, fileId])
    this._currentFile$.next(fileId)
  }
  
  public closeFile = (fileId: FileId) => {
    propagateModification(this._openFiles$, openFiles => {
      const index = openFiles.findIndex(f => f == fileId)
      const updatedOpenFiles = openFiles.filter(f => f !== fileId)
      const nextFileIndex = Math.min(index, updatedOpenFiles.length - 1)
      this._currentFile$.next(updatedOpenFiles.length > 0 ? updatedOpenFiles[nextFileIndex] : null)
      return updatedOpenFiles
    })
  }
  public moveFile = (fileId: FileId, newIndex: number) => {
    propagateModification(this._openFiles$, openFiles => {
      
      const index = openFiles.findIndex(f => f == fileId)
      const updatedOpenFiles = openFiles.filter(f => f !== fileId)
      const nextFileIndex = Math.min(index, updatedOpenFiles.length - 1)
      this._currentFile$.next(updatedOpenFiles.length > 0 ? updatedOpenFiles[nextFileIndex] : null)
      const otherFilesLeft = openFiles.slice(0, Math.max(index, 0)).filter(f => f != fileId)
      const otherFilesRight = openFiles.slice(index).filter(f => f != fileId)
      return [...otherFilesLeft, fileId, ...otherFilesRight]
    })
  }
}
