import {Component} from '@angular/core'
import {CommonModule} from '@angular/common'
import {Observable} from 'rxjs'
import {TopbarComponent} from './topbar/topbar.component'
import {OverlayComponent} from './overlay/overlay.component'
import {ProjectWorkspace} from '../../application/project-workspace'
import {FileType} from '../../domain/file/File'
import {VisualPatchEditorComponent} from '../editor/visual-patch-editor/visual-patch-editor.component'
import {ModuleEditor} from '../editor/module-editor/module-editor.component'

@Component({
  selector: 'kh-layout',
  standalone: true,
  imports: [CommonModule, OverlayComponent, TopbarComponent, VisualPatchEditorComponent, ModuleEditor],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.scss'
})
export class LayoutComponent {

  //breadcrumbHome = {icon: 'pi pi-home', to: '/'};
  //breadcrumbItems = [{label: 'Computer'}, {label: 'Notebook'}, {label: 'Accessories'}, {label: 'Backpacks'}, {label: 'Item'}];

  public currentFileType$: Observable<FileType | null>
  public FileType = FileType

  constructor(projectWorkspace: ProjectWorkspace) {
    this.currentFileType$ = projectWorkspace.currentFileType$
  }
}
