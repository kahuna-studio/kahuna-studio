import {Observable, ReplaySubject, take} from 'rxjs'
import {Injectable} from '@angular/core'
import {RecentProjectsJsonService} from '../infrastructure/recent-projects-json.service'
import {map} from 'rxjs/operators'

@Injectable({
  providedIn: 'root',
})
export class RecentProjectsService {

  protected readonly maxItems = 3

  private readonly _recentProjects$ = new ReplaySubject<RecentProject[]>(1)
  public readonly recentProjects$ = this._recentProjects$.asObservable()

  constructor(private readonly recentProjectsJsonService: RecentProjectsJsonService) {
    this.recentProjectsJsonService.getRecentProjects()
      .subscribe(recentProjects => {
        this._recentProjects$.next(recentProjects)
      })
  }

  public addRecentProject(project: RecentProject): Observable<void> {
    const update$ = this.recentProjects$
      .pipe(
        take(1),
        map(recentProjects => recentProjects.filter(i => i.path !== project.path)),
        map(filteredProjects => [project, ...filteredProjects]),
        map(updatedProjects => updatedProjects.slice(0, this.maxItems)))

    update$.subscribe(recentProjects => {
      this._recentProjects$.next(recentProjects)
      this.recentProjectsJsonService.writeRecentProjects(recentProjects).subscribe()
    })

    return update$.pipe(map(_ => void 0))
  }
}

export interface RecentProject {
  name: string
  path: string
}
