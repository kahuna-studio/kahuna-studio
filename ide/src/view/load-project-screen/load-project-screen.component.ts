import {CommonModule, NgOptimizedImage} from '@angular/common'
import {Component} from '@angular/core'
import {invoke} from '@tauri-apps/api/core'
import {ButtonModule} from 'primeng/button'
import {BehaviorSubject, filter, from, Observable} from 'rxjs'
import {ApplicationContext} from '../../application/application-context'
import {RecentProject, RecentProjectsService} from '../../application/recent-projects.service'
import {ProgressBar} from 'primeng/progressbar'

@Component({
  selector: 'kh-load-project-screen',
  standalone: true,
  imports: [CommonModule, ButtonModule, NgOptimizedImage, ProgressBar],
  templateUrl: './load-project-screen.component.html'
})
export class LoadProjectScreenComponent {

  public readonly recentProjects$: Observable<RecentProject[]>
  public readonly loading$ = new BehaviorSubject<boolean>(false)

  constructor(
    private readonly applicationContext: ApplicationContext,
    recentProjectsService: RecentProjectsService) {

    this.recentProjects$ = recentProjectsService.recentProjects$
  }

  public onOpenRecentProjectClicked(project: RecentProject) {
    this.loadProject(project.path)
  }

  public onLoadProjectClicked() {
    from(invoke<string | null>('select_directory', {}))
      .pipe(filter(path => path !== null))
      .subscribe(path => {
        this.loadProject(path)
      })
  }

  private loadProject(path: string) {
    this.loading$.next(true)
    setTimeout(() => {
      this.applicationContext.loadProject(path).subscribe()
    })
  }
}
