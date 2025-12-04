import {Component, Input, OnInit} from '@angular/core'
import {FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule} from '@angular/forms'
import {InputText} from 'primeng/inputtext'
import {Textarea} from 'primeng/textarea'

import {SelectButtonModule} from 'primeng/selectbutton'
import {Project} from '../../domain/project/project'
import {filter, Observable, Subject, take} from 'rxjs'
import {map} from 'rxjs/operators'

@Component({
  selector: 'kh-project-manifest-form',
  standalone: true,
  imports: [InputText, ReactiveFormsModule, SelectButtonModule, Textarea, FormsModule],
  templateUrl: './project-manifest-form.component.html'
})
export class ProjectManifestFormComponent implements OnInit {

  @Input()
  public initialProjectManifest$!: Observable<Project | null>

  private readonly _formResult$ = new Subject<Project>()
  public readonly formResult$ = this._formResult$.asObservable()

  public projectManifestForm: FormGroup<FormControls>

  public constructor(
    private readonly fb: FormBuilder) {

    this.projectManifestForm = this.fb.nonNullable.group<FormControls>({
      path: this.fb.nonNullable.control(''),
      id: this.fb.nonNullable.control(''),
      name: this.fb.nonNullable.control(''),
      description: this.fb.nonNullable.control(''),
      version: this.fb.nonNullable.control('')
    })
  }

  public ngOnInit(): void {
    this.initialProjectManifest$
      .pipe(
        filter(x => x !== null),
        take(1))
      .subscribe(project => {
        this.projectManifestForm.controls['path'].setValue(project.path)
        this.projectManifestForm.controls['id'].setValue(project.id)
        this.projectManifestForm.controls['name'].setValue(project.name)
        this.projectManifestForm.controls['description'].setValue(project.description)
        this.projectManifestForm.controls['version'].setValue(project.version)

        this.projectManifestForm.valueChanges
          .pipe(
            map(form => new Project(
              form.path!,
              form.id!,
              form.name!,
              form.description!,
              form.version!)))
          .subscribe(project => {
            this._formResult$.next(project)
          })
      })
  }
}

type FormModel = {
  path: string
  id: string
  name: string
  description: string
  version: string
}

type FormControls = {
  [K in keyof FormModel]: FormControl<FormModel[K]>
}
