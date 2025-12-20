import {Component} from '@angular/core'
import {CommonModule} from '@angular/common'
import {Observable} from 'rxjs'
import {ProjectWorkspace} from '../../../application/project-workspace'
import {File} from '../../../domain/file/file'
import {EditorComponent} from '../../editor/editor.component'

@Component({
  selector: 'kh-editor-area',
  standalone: true,
  imports: [CommonModule, EditorComponent],
  templateUrl: './editor-area.component.html',
  styleUrl: './editor-area.component.scss'
})
export class EditorAreaComponent {

  protected currentFile$: Observable<File | null>
  protected openFiles$: Observable<File[]>

  constructor(projectWorkspace: ProjectWorkspace) {
    this.openFiles$ = projectWorkspace.openFiles$
    this.currentFile$ = projectWorkspace.currentFile$
  }
}
