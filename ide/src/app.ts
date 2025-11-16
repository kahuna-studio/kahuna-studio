import {Component, ElementRef, ViewChild} from '@angular/core'
import { MenubarModule } from 'primeng/menubar'
import { ButtonModule } from 'primeng/button'
import { helloConfig } from './configs/hello-ls.config'
import {MonacoEditorLanguageClientWrapper} from 'monaco-editor-wrapper'
import {Panel} from 'primeng/panel'
import {Card} from 'primeng/card'
import {MegaMenu} from 'primeng/megamenu'
import {Drawer} from 'primeng/drawer'
import {KahunaKeyboardComponent} from './kahuna-keyboard/kahuna-keyboard'
import {Splitter} from 'primeng/splitter'
import {Tab, TabList, TabPanel, TabPanels, TabsModule} from 'primeng/tabs'

@Component({
  selector: 'app-root',
  standalone: true,
  templateUrl: './app.html',
  styleUrl: './app.scss',
  imports: [
    MenubarModule,
    ButtonModule,
    Card,
    MegaMenu,
    Drawer,
    KahunaKeyboardComponent,
    Splitter,
    TabsModule,
    TabPanel,
    TabList,
    Tab,
    TabPanels
  ]
})
export class App {
  
  public menuItems = [
    { label: 'File' },
    { label: 'Edit' }
  ]
  
  @ViewChild('editor')
  editorElement!: ElementRef
  public isDrawerVisible = false
  public drawerTitle = ''
  public drawerBody = ''
  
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
  
  public run() {
    console.log("run")
  }
  
  public stop() {
    console.log("stop")
  }
}
