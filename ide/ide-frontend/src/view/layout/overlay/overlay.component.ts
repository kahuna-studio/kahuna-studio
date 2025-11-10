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

@Component({
  selector: 'kh-overlay',
  standalone: true,
  imports: [FileTree, AsyncPipe, Card, InputText, Splitter, PrimeTemplate, ReactiveFormsModule, SelectButtonModule, Textarea, FormsModule, Select],
  templateUrl: './overlay.component.html',
  styleUrl: 'overlay.component.scss'
})
export class OverlayComponent {
  
  projectActions = [
    {label: 'My Instrument', value: 'a'},
    {label: 'Another Instrument', value: 'b'},
    {label: 'New Project', value: 'new'},
    {label: 'Load Project', value: 'load'},
    {label: 'Close Project', value: 'close'}
  ];
  
  selectedProject = this.projectActions[0]
  
  
  metaForm: FormGroup;
  
  themeOptions = [
    {label: 'Light', value: Theme.LIGHT},
    {label: 'Dark', value: Theme.DARK}
  ]
  public selectedTheme: Theme | null = null
  
  public constructor(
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
  
  toggleDarkMode() {
    this.layoutService.layoutConfig.update((state) => ({...state, darkTheme: !state.darkTheme}))
  }
  
  changeTheme() {
    this.layoutService.setTheme(this.selectedTheme!)
  }
}
