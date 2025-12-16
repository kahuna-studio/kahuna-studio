import {AfterViewInit, Component, ElementRef, Input, ViewChild} from '@angular/core'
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
import {Observable, switchMap, takeUntil} from 'rxjs'
import {ProjectCodeBaseRepository} from '../../../domain/project/project-code-base-repository'
import * as monaco from '@codingame/monaco-vscode-editor-api'
import {ApplicationService} from '../../../application/application.service'
import {BaseComponent} from '../../BaseComponent'
import {File} from '../../../domain/file/File'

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

  @Input()
  public file!: File

  @ViewChild('editor')
  editorElement!: ElementRef

  private editor: monaco.editor.IStandaloneCodeEditor | null = null

  constructor(
    private readonly applicationService: ApplicationService,
    private readonly projectCodeBaseRepository: ProjectCodeBaseRepository) {
    super()
  }

  public async ngAfterViewInit(): Promise<void> {

    const wrapper = new MonacoEditorLanguageClientWrapper()

    try {
      await wrapper.dispose()
      await wrapper.initAndStart({...helloConfig, htmlContainer: this.editorElement.nativeElement})
      this.editor = wrapper.getEditor()!

      this.projectCodeBaseRepository.getModuleCode(this.file.path)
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

  public override ngOnDestroy() {
    this.saveCurrentFile().subscribe()
    super.ngOnDestroy()
  }

  private saveCurrentFile = (): Observable<void> =>
    this.projectCodeBaseRepository.saveFile(this.file.path, this.editor!.getValue())
}
