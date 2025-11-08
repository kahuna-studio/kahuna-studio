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
import {combineLatest, takeUntil} from 'rxjs'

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
    private route: ActivatedRoute) {
    
    this.route.paramMap.subscribe(params => {
      console.log('File ID:', params.get('fileId'));
    })
  }
  
  async ngAfterViewInit(): Promise<void> {
    
    const wrapper = new MonacoEditorLanguageClientWrapper();
    
    try {
      await wrapper.dispose();
      await wrapper.initAndStart({...helloConfig, htmlContainer: this.editorElement.nativeElement});
      wrapper.getEditor()?.setValue('module WhiteNoise:\n' +
        '\n' +
        '  outputs:\n' +
        '    ~output: Signal<AudioRate>\n' +
        '\n' +
        '  ~output = Signal<AudioRate>()\n' +
        '    |> random(-1.0, 1.0)\n')
    } catch (e) {
      console.error(e);
    }
  }
}
