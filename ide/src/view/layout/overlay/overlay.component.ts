import {Component} from '@angular/core';
import {FileTree} from './file-tree/file-tree.component';
import {LayoutService, Theme} from '../layout.service'
import {AsyncPipe} from '@angular/common'
import {Card} from 'primeng/card'
import {FormBuilder, FormGroup, FormsModule, ReactiveFormsModule} from '@angular/forms'
import {InputText} from 'primeng/inputtext'
import {Splitter} from 'primeng/splitter'
import {PrimeTemplate} from 'primeng/api'
import {Textarea} from 'primeng/textarea'

import {SelectButtonModule} from 'primeng/selectbutton';
import {Select} from 'primeng/select'
import {take} from 'rxjs'
import {ApplicationContext} from '../../../application/ApplicationContext'

@Component({
  selector: 'kh-overlay',
  standalone: true,
  imports: [FileTree, AsyncPipe, Card, InputText, Splitter, PrimeTemplate, ReactiveFormsModule, SelectButtonModule, Textarea, FormsModule, Select],
  templateUrl: './overlay.component.html',
  styleUrl: 'overlay.component.scss'
})
export class OverlayComponent {

  projectActions = [
    {label: 'My Instrument', value: 'open:/foo/bar', command: 'open', path: '/foo/bar'},
    {label: 'Another Instrument', value: 'open:/foo/baz', command: 'open', path: '/foo/bar'},
    {label: 'New Project', value: 'new', command: 'new'},
    {label: 'Load Project', value: 'open', command: 'open', path: null},
    {label: 'Close Project', value: 'close', command: 'close'}
  ];

  selectedProjectAction: string | null = null
  selectedProjectLabel = this.projectActions[1].label

  metaForm: FormGroup;

  themeOptions = [
    {label: 'Light', value: Theme.LIGHT},
    {label: 'Dark', value: Theme.DARK}
  ]
  public selectedTheme: Theme | null = null

  public constructor(
    public readonly applicationContext: ApplicationContext,
    public readonly layoutService: LayoutService,
    private fb: FormBuilder) {

    this.layoutService.theme$
      .pipe(take(1))
      .subscribe(theme => {
        this.selectedTheme = theme
      })

    this.metaForm = this.fb.group({
      name: [''],
      description: [''],
      version: ['0.1.0'],
      dependencies: [[]]
    })
  }

  public changeTheme() {
    this.layoutService.setTheme(this.selectedTheme!)
  }

  public projectActionSelected() {
    if (this.selectedProjectAction === 'close') {
      this.applicationContext.setInstrumentPath(null)
    }
    console.log(this.selectedProjectAction)
  }
}
