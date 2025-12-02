import {Injectable} from '@angular/core'
import {exists, mkdir, readTextFile, writeTextFile} from '@tauri-apps/plugin-fs'
import {configDir, join} from '@tauri-apps/api/path'
import {catchError, Observable, of, ReplaySubject, switchMap, take} from 'rxjs'
import {fromPromise} from 'rxjs/internal/observable/innerFrom'

@Injectable({
  providedIn: 'root',
})
export class JsonConfigFileService {

  private applicationConfigDirPath$ = new ReplaySubject<string>(1)

  public constructor() {
    this.init()
  }

  private async init() {

    const configDirPath = await configDir()
    const applicationConfigDirPath = await join(configDirPath, 'kahuna', 'kahuna-studio')

    const dirExists = await exists(applicationConfigDirPath)
    if (!dirExists) {
      await mkdir(applicationConfigDirPath, { recursive: true })
    }

    this.applicationConfigDirPath$.next(applicationConfigDirPath)
  }

  public readOrCreate<T>(fileName: string, defaultValue: T): Observable<T> {
    return this.applicationConfigDirPath$.pipe(
      take(1),
      switchMap(applicationConfigDirPath => fromPromise(join(applicationConfigDirPath, fileName))),
      switchMap(filePath => fromPromise(this.ensureFile(filePath, defaultValue)).pipe(
          switchMap(() => fromPromise(readTextFile(filePath)).pipe(
              switchMap(raw => {
                try {
                  return of(JSON.parse(raw) as T)
                } catch (err) {
                  console.error(`Error parsing ${fileName}:`, err)
                  return of(defaultValue)
                }
              }),
              catchError(err => {
                console.error(`Error reading ${fileName}:`, err)
                return of(defaultValue)
              }))))))
  }

  public write<T>(fileName: string, data: T): Observable<void> {
    return this.applicationConfigDirPath$.pipe(
      take(1),
      switchMap(applicationConfigDirPath => fromPromise(join(applicationConfigDirPath, fileName))),
      switchMap(path => fromPromise(writeTextFile(path, JSON.stringify(data, null, 2)))))
  }

  private async ensureFile<T>(path: string, defaultValue: T): Promise<string> {

    const fileExists = await exists(path)
    if (!fileExists) {
      await writeTextFile(path, JSON.stringify(defaultValue, null, 2))
    }

    return path
  }
}
