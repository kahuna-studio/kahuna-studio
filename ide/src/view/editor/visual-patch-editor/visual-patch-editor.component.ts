import {AfterViewInit, Component, ElementRef, Input, ViewChild} from '@angular/core'
import {VisualPatchEditor} from '../../../visual-patch-editor/VisualPatchEditor'
import {ReplaySubject} from 'rxjs'
import {ProjectWorkspace} from '../../../application/project-workspace'
import {ProjectCodeBaseRepository} from '../../../domain/project/project-code-base-repository'
import {BaseComponent} from '../../BaseComponent'
import {File} from '../../../domain/file/File'

@Component({
  selector: 'kh-visual-patch-editor',
  standalone: true,
  imports: [],
  templateUrl: './visual-patch-editor.component.html',
  styleUrls: ['./visual-patch-editor.component.scss']
})
export class VisualPatchEditorComponent extends BaseComponent implements AfterViewInit {
  @Input()
  public file!: File

  @ViewChild('editor')
  public editorHtmlElement!: ElementRef

  private readonly editor$ = new ReplaySubject<VisualPatchEditor>(1)

  constructor(
    private readonly projectWorkspace: ProjectWorkspace,
    private readonly projectCodeBaseRepository: ProjectCodeBaseRepository) {
    super()
  }

  public ngAfterViewInit() {

    const editor = new VisualPatchEditor(this.editorHtmlElement.nativeElement)

    this.editor$.next(editor)

    this.projectCodeBaseRepository.getPatchCode(this.file.path)
      .subscribe(code => {
        editor.loadPatch(code)
      })
  }
}
