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
import {takeUntil} from 'rxjs'
import {ProjectCodeBaseRepository} from '../../../domain/project/project-code-base-repository'
import {ApplicationService} from '../../../application/application.service'
import {BaseComponent} from '../../base-component'
import {File} from '../../../domain/file/file'
import * as monaco from 'monaco-editor'

@Component({
  selector: 'kh-text-editor',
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
  templateUrl: './text-editor.component.html',
  styleUrls: ['./text-editor.component.scss']
})
export class TextEditorComponent extends BaseComponent implements AfterViewInit {

  @Input()
  public file!: File

  @ViewChild('editor')
  protected editorElement!: ElementRef

  private editor!: monaco.editor.IStandaloneCodeEditor

  constructor(
    private readonly applicationService: ApplicationService,
    private readonly projectCodeBaseRepository: ProjectCodeBaseRepository) {
    super()
  }

  public async ngAfterViewInit(): Promise<void> {

    this.editor = monaco.editor.create(this.editorElement.nativeElement, {
      language: "javascript",
      automaticLayout: true,
      theme: 'kahuna',
    });

    this.projectCodeBaseRepository.getModuleCode(this.file.path)
      .pipe(takeUntil(this.onDestroy$))
      .subscribe(code => {
        this.editor.setValue(code)
      })

    this.applicationService.saveChanges$
      .pipe(takeUntil(this.onDestroy$))
      .subscribe(() => {
        this.saveCurrentFile().subscribe()
      })
  }

  public override ngOnDestroy() {
    this.saveCurrentFile().subscribe()
    super.ngOnDestroy()
  }

  private saveCurrentFile = () =>
    this.projectCodeBaseRepository.saveFile(this.file.path, this.editor!.getValue())
}
