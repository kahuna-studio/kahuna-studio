import {Injectable} from '@angular/core'
import {RecentProject} from '../application/recent-projects.service'
import {Observable} from 'rxjs'
import {JsonConfigFileService} from './json-config-file.service'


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

  public writeRecentProjects(recentProjects: RecentProject[]) {
    return this.jsonConfigFileService.write(this.fileName, recentProjects)
  }
}
