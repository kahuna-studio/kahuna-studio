import {Component} from '@angular/core'
import {RouterModule} from '@angular/router'
import {CommonModule} from '@angular/common'
import {StyleClassModule} from 'primeng/styleclass'
import {LayoutService} from '../layout.service'
import {Menubar} from 'primeng/menubar'
import {Ripple} from 'primeng/ripple'
import {ProjectWorkspace} from '../../../application/project-workspace'
import {MenuItem} from 'primeng/api'
import {combineLatestWith, map} from 'rxjs/operators'
import {Observable} from 'rxjs'
import {BaseComponent} from '../../base-component'

@Component({
  selector: 'kh-topbar',
  standalone: true,
  imports: [RouterModule, CommonModule, StyleClassModule, Menubar, Ripple],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss'
})
export class TopbarComponent extends BaseComponent {

  public hoveredTab: string | null = null
  public hoveredCloseIcon: string | null = null

  public readonly menuItems$: Observable<MenuItem[]>

  constructor(
    public readonly layoutService: LayoutService,
    public readonly projectWorkspace: ProjectWorkspace) {

    super()

    this.menuItems$ = projectWorkspace.openFiles$
      .pipe(
        map(files => files.filter(file => file !== null)),
        combineLatestWith(projectWorkspace.currentFile$),
        map(([files, openFile]) => files.map(file => ({
          id: file.path,
          label: file.label,
          type: file.type,
          styleClass: openFile && file.path === openFile.path ? 'active' : 'inactive'
        } as MenuItem))))
  }

  public onClick(item: MenuItem) {
    this.layoutService.closeOverlay()
    this.projectWorkspace.openFile(item.id!)
  }

  public onCloseClicked(id: string) {
    this.projectWorkspace.closeFile(id)
  }
}
