import {AfterViewInit, Component, ElementRef, ViewChild} from '@angular/core'
import {VisualPatchEditor} from '../../../visual-patch-editor/VisualPatchEditor'
import {filter, ReplaySubject, switchMap} from 'rxjs'
import {InstrumentWorkspace} from '../../../application/InstrumentWorkspace'
import {InstrumentCodeBaseRepository} from '../../../domain/instrument/InstrumentCodeBaseRepository'
import {BaseComponent} from '../../BaseComponent'

@Component({
  selector: 'kh-visual-patch-editor',
  standalone: true,
  imports: [
  ],
  templateUrl: './visual-patch-editor.component.html',
  styleUrls: ['./visual-patch-editor.component.scss']
})
export class VisualPatchEditorComponent extends BaseComponent implements AfterViewInit
{
  @ViewChild('editor')
  public editorHtmlElement!: ElementRef

  private readonly editor$ = new ReplaySubject<VisualPatchEditor>(1)

  constructor(
    private readonly instrumentWorkspace: InstrumentWorkspace,
    private readonly instrumentCodeBaseRepository: InstrumentCodeBaseRepository) {
    super()
  }

  public ngAfterViewInit() {

    const editor = new VisualPatchEditor(this.editorHtmlElement.nativeElement)

    this.editor$.next(editor)

    this.instrumentWorkspace.currentFilePath$
      .pipe(
        filter(path => path !== null),
       // switchMap(path => this.saveCurrentFile().pipe(map(_ => path))),
       // tap(path => { this.currentFilePath = path }),
        switchMap(path => this.instrumentCodeBaseRepository.getPatchCode(path!)))
      .subscribe(code => {
        editor.loadPatch(code)
      })
  }
}
