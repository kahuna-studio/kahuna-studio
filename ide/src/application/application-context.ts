import {Observable, of, switchMap, tap} from 'rxjs'
import {Injectable} from '@angular/core'
import {ProjectCodeBaseRepository} from '../domain/project/project-code-base-repository'
import {Project} from '../domain/project/project'
import {RecentProjectsService} from './recent-projects.service'

@Injectable({providedIn: 'root'})
export class ApplicationContext {

  public readonly project$: Observable<Project | null>

  public constructor(
    private readonly projectCodeBaseRepository: ProjectCodeBaseRepository,
    recentProjectsService: RecentProjectsService) {

    this.project$ = projectCodeBaseRepository.currentCodeBase$
      .pipe(
        tap(codeBase => console.log('codeBase', codeBase)),
        switchMap(codeBase => codeBase === null ? of(null) : projectCodeBaseRepository.getProject()),
        tap(project => {
          if (project !== null) {
            recentProjectsService.addRecentProject({name: project.manifest.projectName, path: project.path})
          }
        }))
  }

  public loadProject(path: string): Observable<void> {
    return this.projectCodeBaseRepository.load(path)
  }

  public unLoadProject(): Observable<void> {
    return this.projectCodeBaseRepository.unLoad()
  }
}
