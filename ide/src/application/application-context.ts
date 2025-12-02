import {BehaviorSubject, distinctUntilChanged} from 'rxjs'
import {Injectable} from '@angular/core'
import {ProjectCodeBaseRepository} from '../domain/project/ProjectCodeBaseRepository'

@Injectable({ providedIn: 'root' })
export class ApplicationContext {

  private _projectPath$ = new BehaviorSubject<string | null>(null)
  public projectPath$ = this._projectPath$.pipe(distinctUntilChanged())

  public constructor(private readonly projectCodeBaseRepository: ProjectCodeBaseRepository) {
  }

  public setProjectPath = (path: string | null) => {
    if (path) {
      this.projectCodeBaseRepository.load(path)
        .subscribe(() => {
          this._projectPath$.next(path)
        })
    } else {
      this._projectPath$.next(null)
    }
  }
}
