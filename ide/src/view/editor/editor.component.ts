import {Component, Input} from '@angular/core'
import {CommonModule} from '@angular/common'
import {File, FileType} from '../../domain/file/file'
import {VisualPatchEditorComponent} from './visual-patch-editor/visual-patch-editor.component'
import {TextEditorComponent} from './module-editor/text-editor.component'

@Component({
  selector: 'kh-editor',
  standalone: true,
  imports: [CommonModule, VisualPatchEditorComponent, TextEditorComponent, VisualPatchEditorComponent, TextEditorComponent],
  templateUrl: './editor.component.html',
  styleUrl: './editor.component.scss'
})
export class EditorComponent {

  @Input()
  public file!: File

  public FileType = FileType
}
