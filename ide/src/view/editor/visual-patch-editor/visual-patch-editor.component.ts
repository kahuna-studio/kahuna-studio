import {AfterViewInit, Component, ElementRef, Input, ViewChild} from '@angular/core'
import {VisualPatchEditor} from '../../../visual-patch-editor/visual-patch-editor'
import {ProjectCodeBaseRepository} from '../../../domain/project/project-code-base-repository'
import {BaseComponent} from '../../base-component'
import {File} from '../../../domain/file/file'
import {PatchCodeParser} from '../../../domain/code/parser/patch-code-parser'
import {map} from 'rxjs/operators'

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

  private editor!: VisualPatchEditor

  constructor(
    private readonly projectCodeBaseRepository: ProjectCodeBaseRepository,
    private readonly parser: PatchCodeParser) {
    super()
  }

  public ngAfterViewInit() {

    this.editor = new VisualPatchEditor(this.editorHtmlElement.nativeElement)

    this.projectCodeBaseRepository.getPatchCode(this.file.path)
      .pipe(map(code => this.parser.parse(code)))
      .subscribe(patch => {
        this.editor.loadPatch(patch)
      })
  }

  public override ngOnDestroy() {
    super.ngOnDestroy()
    this.editor.destroy()
  }
}
