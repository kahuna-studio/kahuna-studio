import {Component, ElementRef, ViewChild} from '@angular/core';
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
import {ActivatedRoute} from '@angular/router'
import {switchMap} from 'rxjs'
import {InstrumentCodeBaseRepository} from '../../../domain/instrument/InstrumentCodeBaseRepository'
import {map} from 'rxjs/operators'
import {FileId} from '../../../domain/file/File'

@Component({
  selector: 'app-menu-demo',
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
export class ModuleEditor {
  
  @ViewChild('editor')
  editorElement!: ElementRef
  breadcrumbHome = {icon: 'pi pi-home', to: '/'};
  breadcrumbItems = [{label: 'Computer'}, {label: 'Notebook'}, {label: 'Accessories'}, {label: 'Backpacks'}, {label: 'Item'}];
  
  constructor(
    private readonly route: ActivatedRoute,
    private readonly instrumentCodeBaseRepository: InstrumentCodeBaseRepository) {
  }
  
  public async ngAfterViewInit(): Promise<void> {
    
    const wrapper = new MonacoEditorLanguageClientWrapper();
    
    try {
      await wrapper.dispose();
      await wrapper.initAndStart({...helloConfig, htmlContainer: this.editorElement.nativeElement});
      
      this.route.paramMap
        .pipe(
          map(parameMap => parameMap.get('fileId') as FileId),
          switchMap(moduleId => this.instrumentCodeBaseRepository.getModuleCode(moduleId)))
        .subscribe(code => {
          wrapper.getEditor()?.setValue(code)
      })
    } catch (e) {
      console.error(e);
    }
  }
}
