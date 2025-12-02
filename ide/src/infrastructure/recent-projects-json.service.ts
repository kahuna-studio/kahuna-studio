import {Injectable} from '@angular/core'
import {RecentProject} from '../application/recent-projects.service'
import {Observable, switchMap} from 'rxjs'
import {JsonConfigFileService} from './json-config-file.service'
import {map} from 'rxjs/operators'


@Injectable({
  providedIn: 'root'
})
export class RecentProjectsJsonService {

  private readonly fileName = 'recent-projects.json'

  constructor(private readonly jsonConfigFileService: JsonConfigFileService) {
  }

  public getRecentProjects(): Observable<RecentProject[]> {
    return this.jsonConfigFileService.readOrCreate<RecentProject[]>(this.fileName, [])
  }

  public addRecentProject(project: RecentProject, listSize: number): Observable<void> {
    const update$ = this.getRecentProjects().pipe(
      map(recentProjects => recentProjects.filter(i => i.path !== project.path)),
      map(filteredProjects => [project, ...filteredProjects]),
      map(updatedProjects => updatedProjects.slice(0, listSize)),
      switchMap(list => this.jsonConfigFileService.write(this.fileName, list)))
    update$.subscribe()
    return update$
  }
}
