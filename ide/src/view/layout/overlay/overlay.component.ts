import {AfterViewInit, Component, ViewChild} from '@angular/core'
import {FileTree} from './file-tree/file-tree.component'
import {LayoutService, Theme} from '../layout.service'
import {AsyncPipe} from '@angular/common'
import {Card} from 'primeng/card'
import {FormsModule, ReactiveFormsModule} from '@angular/forms'
import {InputText} from 'primeng/inputtext'
import {Splitter} from 'primeng/splitter'
import {PrimeTemplate} from 'primeng/api'

import {SelectButtonModule} from 'primeng/selectbutton'
import {Select} from 'primeng/select'
import {Observable, take} from 'rxjs'
import {ApplicationContext} from '../../../application/application-context'
import {ManifestFormComponent} from '../../project/manifest-form.component'
import {Manifest} from '../../../domain/project/manifest'
import {map} from 'rxjs/operators'

@Component({
  selector: 'kh-overlay',
  standalone: true,
  imports: [FileTree, AsyncPipe, Card, InputText, Splitter, PrimeTemplate, ReactiveFormsModule, SelectButtonModule, FormsModule, Select, ManifestFormComponent],
  templateUrl: './overlay.component.html',
  styleUrl: 'overlay.component.scss'
})
export class OverlayComponent implements AfterViewInit {

  @ViewChild(ManifestFormComponent) formComponent!: ManifestFormComponent

  protected readonly manifest$: Observable<Manifest | null>

  projectActions = [
    {label: 'My Project', value: 'open:/foo/bar', command: 'open', path: '/foo/bar'},
    {label: 'Another Project', value: 'open:/foo/baz', command: 'open', path: '/foo/bar'},
    {label: 'New Project', value: 'new', command: 'new'},
    {label: 'Load Project', value: 'open', command: 'open', path: null},
    {label: 'Close Project', value: 'close', command: 'close'}
  ]

  selectedProjectAction: string | null = null
  selectedProjectLabel = this.projectActions[1].label

  themeOptions = [
    {label: 'Light', value: Theme.LIGHT},
    {label: 'Dark', value: Theme.DARK}
  ]
  public selectedTheme: Theme | null = null

  public constructor(
    public readonly applicationContext: ApplicationContext,
    public readonly layoutService: LayoutService) {

    this.manifest$ = this.applicationContext.project$
      .pipe(map(project => project?.manifest || null))

    this.layoutService.theme$
      .pipe(take(1))
      .subscribe(theme => {
        this.selectedTheme = theme
      })
  }

  public ngAfterViewInit(): void {

    setTimeout(() => {
      this.formComponent.formResult$.subscribe(result => {
        console.log(result)
      })
    })
  }

  public changeTheme() {
    this.layoutService.setTheme(this.selectedTheme!)
  }

  public projectActionSelected() {
    if (this.selectedProjectAction === 'close') {
      this.applicationContext.unLoadProject().subscribe()
    }
    console.log(this.selectedProjectAction)
  }
}
