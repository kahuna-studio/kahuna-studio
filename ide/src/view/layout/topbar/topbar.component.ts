import {Component} from '@angular/core'
import {RouterModule} from '@angular/router'
import {CommonModule} from '@angular/common'
import {StyleClassModule} from 'primeng/styleclass'
import {LayoutService} from '../layout.service'
import {Menubar} from 'primeng/menubar'
import {Ripple} from 'primeng/ripple'
import {ProjectWorkspace} from '../../../application/project-workspace'
import {MenuItem} from 'primeng/api'
import {combineLatestWith, map} from 'rxjs/operators'
import {BehaviorSubject, filter, Observable, take} from 'rxjs'
import {BaseComponent} from '../../base-component'
import {invoke} from '@tauri-apps/api/core'
import {ApplicationContext} from '../../../application/application-context'
import {FormsModule} from '@angular/forms'

@Component({
  selector: 'kh-topbar',
  standalone: true,
  imports: [RouterModule, CommonModule, StyleClassModule, Menubar, Ripple, FormsModule],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss'
})
export class TopbarComponent extends BaseComponent {

  protected hoveredTab: string | null = null
  protected hoveredCloseIcon: string | null = null

  protected readonly menuItems$: Observable<MenuItem[]>

  private jobId$ = new BehaviorSubject<number | null>(null)

  protected RunState = RunState

  protected runState$ = new BehaviorSubject<RunState>(RunState.Stopped)

  protected modes: Mode[] = [
    { label: 'UI', value: 'ui' },
    { label: 'Patch', value: 'patch' },
    { label: 'Module', value: 'module' },
    { label: 'Docs', value: 'docs' }
  ]
  mode: 'ui' | 'patch' | 'module' | 'docs' = 'patch'

  constructor(
    protected readonly layoutService: LayoutService,
    private readonly projectWorkspace: ProjectWorkspace,
    private readonly applicationContext: ApplicationContext) {

    super()

    this.menuItems$ = projectWorkspace.openFiles$
      .pipe(
        map(files => files.filter(file => file !== null)),
        combineLatestWith(projectWorkspace.currentFile$),
        map(([files, openFile]) => files.map(file => ({
          id: file.path,
          label: file.label,
          type: file.type,
          styleClass: openFile && file.path === openFile.path ? 'active' : 'inactive'
        } as MenuItem))))
  }

  protected onTabClicked(item: MenuItem) {
    this.layoutService.closeOverlay()
    this.projectWorkspace.openFile(item.id!)
  }

  protected onCloseTabClicked(id: string) {
    this.projectWorkspace.closeFile(id)
  }

  protected async runClicked() {
    this.runState$.next(RunState.Loading)
    this.applicationContext.project$
      .pipe(
        take(1),
        map(project => project!.path))
      .subscribe(async projectPath => {
        const jobId = (await invoke('build_and_run', {projectPath})) as number
        this.jobId$.next(jobId)
        this.runState$.next(RunState.Running)
      })
  }

  protected stopClicked() {
    this.jobId$
      .pipe(
        take(1),
        filter(jobId => jobId !== null))
      .subscribe(jobId => {
        invoke('stop', {jobId}).then(() => {
          this.jobId$.next(null)
          this.runState$.next(RunState.Stopped)
        })
      })
  }
}

enum RunState {
  Stopped,
  Loading,
  Running
}

type Mode = { label: string, value: string}
