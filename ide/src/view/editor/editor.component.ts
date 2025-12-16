import {Component, Input} from '@angular/core'
import {CommonModule} from '@angular/common'
import {File, FileType} from '../../domain/file/File'
import {VisualPatchEditorComponent} from './visual-patch-editor/visual-patch-editor.component'
import {ModuleEditor} from './module-editor/module-editor.component'

@Component({
  selector: 'kh-editor',
  standalone: true,
  imports: [CommonModule, VisualPatchEditorComponent, ModuleEditor, VisualPatchEditorComponent, ModuleEditor],
  templateUrl: './editor.component.html',
  styleUrl: './editor.component.scss'
})
export class EditorComponent {

  @Input()
  public file!: File

  public FileType = FileType
}
