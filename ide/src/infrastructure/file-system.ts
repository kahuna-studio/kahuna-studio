import {Injectable} from '@angular/core'
import {Observable} from 'rxjs'
import {map} from 'rxjs/operators'
import {fromPromise} from 'rxjs/internal/observable/innerFrom'
import {invoke} from '@tauri-apps/api/core'

@Injectable({providedIn: 'root'})
export class FileSystem {

  public createDirectory = (path: string, name: string): Observable<void> =>
    fromPromise(invoke<string | null>('create_directory', {path: path, name: name}))
      .pipe(map(_ => void 0))

  public saveFile = (path: string, contents: string): Observable<void> =>
    fromPromise(invoke<string | null>('save_file_contents', {path: path, contents: contents}))
      .pipe(map(_ => void 0))
}

