import {Component, Input, OnInit} from '@angular/core'
import {FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule} from '@angular/forms'
import {InputText} from 'primeng/inputtext'

import {SelectButtonModule} from 'primeng/selectbutton'
import {filter, Observable, Subject, take} from 'rxjs'
import {map} from 'rxjs/operators'
import {Manifest} from '../../domain/project/manifest'
import {Version} from '../../domain/project/version'

@Component({
  selector: 'kh-project-manifest-form',
  standalone: true,
  imports: [InputText, ReactiveFormsModule, SelectButtonModule, FormsModule],
  templateUrl: './manifest-form.component.html'
})
export class ManifestFormComponent implements OnInit {

  @Input()
  public initialManifest$!: Observable<Manifest | null>

  private readonly _formResult$ = new Subject<Manifest | null>()
  public readonly formResult$ = this._formResult$.asObservable()

  public manifestForm: FormGroup<FormControls>

  public constructor(
    private readonly fb: FormBuilder) {

    this.manifestForm = this.fb.nonNullable.group<FormControls>({
      creatorHandle: this.fb.nonNullable.control(''),
      projectHandle: this.fb.nonNullable.control(''),
      projectName: this.fb.nonNullable.control(''),
      version: this.fb.nonNullable.control('')
    })
  }

  public ngOnInit(): void {
    this.initialManifest$
      .pipe(
        filter(x => x !== null),
        take(1))
      .subscribe(manifest => {
        this.manifestForm.controls['creatorHandle'].setValue(manifest.creatorHandle)
        this.manifestForm.controls['projectHandle'].setValue(manifest.projectHandle)
        this.manifestForm.controls['projectName'].setValue(manifest.projectName)
        this.manifestForm.controls['version'].setValue(manifest.version.toString())

        this.manifestForm.valueChanges
          .pipe(
            map(form => {

              if (!form.creatorHandle || !Manifest.isValidCreatorHandle(form.creatorHandle))
                return null

              if (!form.projectHandle || !Manifest.isValidProjectHandle(form.projectHandle))
                return null

              if (!form.version || !Version.isValid(form.version))
                return null

              if (!form.projectName || !Manifest.isProjectValidProjectName(form.projectName))
                return null

              return new Manifest(
                form.creatorHandle,
                form.projectHandle,
                Version.parse(form.version),
                form.projectName)
            }))
          .subscribe(manifest => {
            this._formResult$.next(manifest)
          })
      })
  }
}

type FormModel = {
  creatorHandle: string
  projectHandle: string
  projectName: string
  version: string
}

type FormControls = {
  [K in keyof FormModel]: FormControl<FormModel[K]>
}
