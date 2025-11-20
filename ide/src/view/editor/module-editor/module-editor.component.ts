import {AfterViewInit, Component, ElementRef, ViewChild} from '@angular/core';
import {BreadcrumbModule} from 'primeng/breadcrumb';
import {TieredMenuModule} from 'primeng/tieredmenu';
import {ContextMenuModule} from 'primeng/contextmenu';
import {CommonModule} from '@angular/common';
import {MenuModule} from 'primeng/menu';
import {ButtonModule} from 'primeng/button';
import {MegaMenuModule} from 'primeng/megamenu';
import {PanelMenuModule} from 'primeng/panelmenu';
import {TabsModule} from 'primeng/tabs';
import {MenubarModule} from 'primeng/menubar';
import {InputTextModule} from 'primeng/inputtext';
import {StepperModule} from 'primeng/stepper';
import {IconFieldModule} from 'primeng/iconfield';
import {InputIconModule} from 'primeng/inputicon';
import {MonacoEditorLanguageClientWrapper} from 'monaco-editor-wrapper'
import {helloConfig} from '../../configs/hello-ls.config'
import {switchMap} from 'rxjs'
import {InstrumentCodeBaseRepository} from '../../../domain/instrument/InstrumentCodeBaseRepository'
import {InstrumentWorkspace} from '../../../application/InstrumentWorkspace'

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
export class ModuleEditor implements AfterViewInit {

  @ViewChild('editor')
  editorElement!: ElementRef

  constructor(
    private readonly instrumentWorkspace: InstrumentWorkspace,
    private readonly instrumentCodeBaseRepository: InstrumentCodeBaseRepository) {
  }

  public async ngAfterViewInit(): Promise<void> {

    const wrapper = new MonacoEditorLanguageClientWrapper();

    try {
      await wrapper.dispose();
      await wrapper.initAndStart({...helloConfig, htmlContainer: this.editorElement.nativeElement});

      this.instrumentWorkspace.currentFilePath$
        .pipe(switchMap(path => this.instrumentCodeBaseRepository.getModuleCode(path!)))
        .subscribe(code => {
          wrapper.getEditor()?.setValue(code)
        })
    } catch (e) {
      console.error(e);
    }
  }
}
