import {Observable, ReplaySubject} from 'rxjs'
import {Injectable} from '@angular/core'
import {RecentProjectsJsonService} from '../infrastructure/recent-projects-json.service'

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
    return this.recentProjectsJsonService.addRecentProject(project, this.maxItems)
  }
}

export interface RecentProject {
  name: string
  path: string
}
