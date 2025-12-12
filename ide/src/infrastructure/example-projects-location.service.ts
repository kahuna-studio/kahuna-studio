import {Injectable} from '@angular/core'
import {Observable} from 'rxjs'
import {fromPromise} from 'rxjs/internal/observable/innerFrom'
import {invoke} from '@tauri-apps/api/core'


@Injectable({
  providedIn: 'root'
})
export class ExampleProjectsLocationService {

  public getExampleProjectsLocation(): Observable<string> {
    return fromPromise(invoke('get_example_projects_location'))
  }
}
