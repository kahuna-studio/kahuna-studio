import {CommonModule, NgOptimizedImage} from '@angular/common'
import {Component} from '@angular/core'
import {invoke} from '@tauri-apps/api/core'
import {ButtonModule} from 'primeng/button'
import {BehaviorSubject, filter, from, Observable} from 'rxjs'
import {ApplicationContext} from '../../application/application-context'
import {RecentProject, RecentProjectsService} from '../../application/recent-projects.service'
import {ProgressBar} from 'primeng/progressbar'
import {ExampleProject, ExampleProjectsService} from '../../application/example-projects.service'

@Component({
  selector: 'kh-start-screen',
  standalone: true,
  imports: [CommonModule, ButtonModule, NgOptimizedImage, ProgressBar],
  templateUrl: './start-screen.component.html'
})
export class StartScreenComponent {

  protected readonly recentProjects$: Observable<RecentProject[]>
  protected readonly exampleProjects$: Observable<ExampleProject[]>

  protected readonly view$ = new BehaviorSubject<View>(View.DEFAULT)
  protected readonly View = View

  constructor(
    private readonly applicationContext: ApplicationContext,
    recentProjectsService: RecentProjectsService,
    exampleProjectsService: ExampleProjectsService) {

    this.recentProjects$ = recentProjectsService.recentProjects$
    this.exampleProjects$ = exampleProjectsService.exampleProjects$
  }

  public onOpenProjectClicked(project: RecentProject) {
    this.loadProject(project.path)
  }

  protected onLoadProjectClicked() {
    from(invoke<string | null>('select_directory', {}))
      .pipe(filter(path => path !== null))
      .subscribe(path => {
        this.loadProject(path)
      })
  }

  protected onShowExamplesViewClicked() {
    this.view$.next(View.EXAMPLES)
  }

  protected onBackClicked() {
    this.view$.next(View.DEFAULT)
  }

  protected onNewProjectClicked() {
    this.view$.next(View.NEW_PROJECT)
  }

  protected onCancelClicked() {
    this.view$.next(View.DEFAULT)
  }


  private loadProject(path: string) {
    this.view$.next(View.LOADING)
    setTimeout(() => {
      this.applicationContext.loadProject(path).subscribe()
    })
  }
}

enum View {
  DEFAULT,
  EXAMPLES,
  NEW_PROJECT,
  LOADING
}
