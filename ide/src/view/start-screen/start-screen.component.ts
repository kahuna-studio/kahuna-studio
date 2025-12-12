import {CommonModule, NgOptimizedImage} from '@angular/common'
import {Component} from '@angular/core'
import {invoke} from '@tauri-apps/api/core'
import {ButtonModule} from 'primeng/button'
import {BehaviorSubject, filter, from, Observable} from 'rxjs'
import {ApplicationContext} from '../../application/application-context'
import {RecentProject, RecentProjectsService} from '../../application/recent-projects.service'
import {ProgressBar} from 'primeng/progressbar'
import {ExampleProject, ExampleProjectsService} from '../../application/example-projects.service'
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule, ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms'
import {MessageService} from 'primeng/api'
import {Toast} from 'primeng/toast'

@Component({
  selector: 'kh-start-screen',
  standalone: true,
  imports: [CommonModule, ButtonModule, NgOptimizedImage, ProgressBar, ReactiveFormsModule, Toast],
  providers: [MessageService],
  templateUrl: './start-screen.component.html',
  styleUrls: ['./start-screen.component.scss']
})
export class StartScreenComponent {

  protected readonly recentProjects$: Observable<RecentProject[]>
  protected readonly exampleProjects$: Observable<ExampleProject[]>

  protected readonly view$ = new BehaviorSubject<View>(View.DEFAULT)
  protected readonly View = View

  protected readonly newProjectForm: FormGroup<FormControls>
  protected readonly formSubmitAttempted$ = new BehaviorSubject(false)

  protected get path() {
    return this.newProjectForm.get('path')!
  }

  protected get projectName() {
    return this.newProjectForm.get('projectName')!
  }

  protected get creatorHandle() {
    return this.newProjectForm.get('creatorHandle')!
  }

  protected get projectHandle() {
    return this.newProjectForm.get('projectHandle')!
  }

  protected get version() {
    return this.newProjectForm.get('version')!
  }

  errors: { path?: string; id?: string; name?: string } = {}

  protected onSelectPathClicked() {
    from(invoke<string | null>('select_directory', {}))
      .pipe(filter(path => path !== null))
      .subscribe(path => {
        this.newProjectForm.controls.path.setValue(path!)
        this.validateForm()
      })
  }

  validateForm() {
    this.errors = {}
  }

  protected onCreateProjectClicked() {

    if (!this.newProjectForm.valid) {
      this.formSubmitAttempted$.next(true)
      return
    }

    this.view$.next(View.LOADING)
    this.messageService.add({ severity: 'error', summary: 'Note', detail: 'Creating new projects not yet implemented' })
    setTimeout(() => {
      this.view$.next(View.DEFAULT)
    }, 5000)
  }

  constructor(
    private readonly applicationContext: ApplicationContext,
    private readonly fb: FormBuilder,
    recentProjectsService: RecentProjectsService,
    exampleProjectsService: ExampleProjectsService,
    private readonly messageService: MessageService) {

    this.recentProjects$ = recentProjectsService.recentProjects$
    this.exampleProjects$ = exampleProjectsService.exampleProjects$

    this.newProjectForm = this.fb.nonNullable.group<FormControls>({
      path: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(64)]),
      creatorHandle: this.fb.nonNullable.control('', [this.validateHandle()]),
      projectHandle: this.fb.nonNullable.control('', [this.validateHandle()]),
      projectName: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(64)]),
      version: this.fb.nonNullable.control('', [this.validateVersion()])
    })

    this.newProjectForm.controls.projectName.valueChanges
      .subscribe(projectName => {
        if (!this.newProjectForm.controls.projectHandle.dirty) {
          this.newProjectForm.controls.projectHandle.setValue(
            this.toHandle(projectName))
        }
      })
  }

  private validateHandle(): ValidatorFn {
    return (control: AbstractControl<string>): ValidationErrors | null => {

      const value = control.value.trim()

      if (value.length === 0)
        return { 'required': {} }

      if (value.length > 64)
        return { 'tooLong': {} }

      if (!/^[a-z0-9-]+$/.test(value))
        return { 'wrongCharacters': {} }

      if (!/^[a-z]/.test(value))
        return { 'mustStartWithAlpha': {} }

      if (/--/.test(value))
        return { 'noConsecutiveHyphens': {} }

      if (!/[a-z0-9]$/.test(value))
        return { 'mustEndWithAlphaNum': {} }

      return null
    }
  }

  private validateVersion(): ValidatorFn {
    return (control: AbstractControl<string>): ValidationErrors | null => {

      const value = control.value.trim()

      if (value.length === 0)
        return { 'required': {} }

      if (value.length > 64)
        return { 'tooLong': {} }

      if (!this.isSemVer(value))
        return { 'invalidFormat': {} }

      return null
    }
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

  private toHandle(input: string): string {
    return input
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .toLowerCase()
      .replace(/[\s_-]+/g, '-')
      .replace(/[^a-z0-9-]/g, '')
      .replace(/^-*(([a-z0-9][a-z0-9-]*[a-z0-9])?)-*$/, '$1')
  }

  private isSemVer(input: string) {
    return /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?$/.test(input)
  }
}

enum View {
  DEFAULT,
  EXAMPLES,
  NEW_PROJECT,
  LOADING
}

type FormModel = {
  path: string
  creatorHandle: string
  projectHandle: string
  projectName: string
  version: string
}

type FormControls = {
  [K in keyof FormModel]: FormControl<FormModel[K]>
}
