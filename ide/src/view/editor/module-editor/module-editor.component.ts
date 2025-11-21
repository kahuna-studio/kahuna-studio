import {AfterViewInit, Component, ElementRef, ViewChild} from '@angular/core'
import {BreadcrumbModule} from 'primeng/breadcrumb'
import {TieredMenuModule} from 'primeng/tieredmenu'
import {ContextMenuModule} from 'primeng/contextmenu'
import {CommonModule} from '@angular/common'
import {MenuModule} from 'primeng/menu'
import {ButtonModule} from 'primeng/button'
import {MegaMenuModule} from 'primeng/megamenu'
import {PanelMenuModule} from 'primeng/panelmenu'
import {TabsModule} from 'primeng/tabs'
import {MenubarModule} from 'primeng/menubar'
import {InputTextModule} from 'primeng/inputtext'
import {StepperModule} from 'primeng/stepper'
import {IconFieldModule} from 'primeng/iconfield'
import {InputIconModule} from 'primeng/inputicon'
import {MonacoEditorLanguageClientWrapper} from 'monaco-editor-wrapper'
import {helloConfig} from '../../configs/hello-ls.config'
import {filter, Observable, of, switchMap, takeUntil, tap} from 'rxjs'
import {InstrumentCodeBaseRepository} from '../../../domain/instrument/InstrumentCodeBaseRepository'
import {InstrumentWorkspace} from '../../../application/InstrumentWorkspace'
import * as monaco from '@codingame/monaco-vscode-editor-api'
import {map} from 'rxjs/operators'
import {ApplicationService} from '../../../application/ApplicationService'
import {BaseComponent} from '../../BaseComponent'

@Component({
  selector: 'kh-module-editor',
  standalone: true,
  imports: [
    CommonModule,
    BreadcrumbModule,
    TieredMenuModule,
    IconFieldModule,
    InputIconModule,
    MenuModule,
    ButtonModule,
    ContextMenuModule,
    MegaMenuModule,
    PanelMenuModule,
    TabsModule,
    MenubarModule,
    InputTextModule,
    TabsModule,
    StepperModule,
    TabsModule
  ],
  templateUrl: './module-editor.component.html',
  styleUrls: ['./module-editor.component.scss']
})
export class ModuleEditor extends BaseComponent implements AfterViewInit {

  @ViewChild('editor')
  editorElement!: ElementRef

  private editor: monaco.editor.IStandaloneCodeEditor | null = null
  private currentFilePath: string | null = null

  constructor(
    private readonly applicationService: ApplicationService,
    private readonly instrumentWorkspace: InstrumentWorkspace,
    private readonly instrumentCodeBaseRepository: InstrumentCodeBaseRepository) {
    super()
  }

  public async ngAfterViewInit(): Promise<void> {

    const wrapper = new MonacoEditorLanguageClientWrapper()

    try {
      await wrapper.dispose()
      await wrapper.initAndStart({...helloConfig, htmlContainer: this.editorElement.nativeElement})
      this.editor = wrapper.getEditor()!

      this.instrumentWorkspace.currentFilePath$
        .pipe(
          filter(path => path !== null),
          switchMap(path => this.saveCurrentFile().pipe(map(_ => path))),
          tap(path => { this.currentFilePath = path }),
          switchMap(path => this.instrumentCodeBaseRepository.getModuleCode(path!)))
        .subscribe(code => {
          this.editor!.setValue(code)
        })
    } catch (e) {
      console.error(e)
    }

    this.applicationService.saveChanges$
      .pipe(
        takeUntil(this.onDestroy$),
        switchMap(() => this.saveCurrentFile()))
      .subscribe(() => {})
  }

  private saveCurrentFile = (): Observable<void> =>
    this.currentFilePath !== null
      ? this.instrumentCodeBaseRepository.saveFile(this.currentFilePath, this.editor!.getValue())
      : of(void 0)
}
