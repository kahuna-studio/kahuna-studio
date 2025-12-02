import {Component} from '@angular/core';
import {RouterModule} from '@angular/router';
import {CommonModule} from '@angular/common';
import {StyleClassModule} from 'primeng/styleclass';
import {LayoutService} from '../layout.service';
import {Menubar} from 'primeng/menubar'
import {Ripple} from 'primeng/ripple'
import {ProjectWorkspace} from '../../../application/project-workspace'
import {MenuItem} from 'primeng/api'
import {map} from 'rxjs/operators'
import {Observable} from 'rxjs'

@Component({
  selector: 'kh-topbar',
  standalone: true,
  imports: [RouterModule, CommonModule, StyleClassModule, Menubar, Ripple],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss'
})
export class TopbarComponent {

  public hoveredTab: string | null = null
  public hoveredCloseIcon: string | null = null

  public readonly menuItems$: Observable<MenuItem[]>

  constructor(
    public readonly layoutService: LayoutService,
    public readonly projectWorkspace: ProjectWorkspace) {

    this.menuItems$ = projectWorkspace.openFiles$.pipe(
      map(files => files
        .filter(file => file !== null)
        .map(file => ({
          id: file.path,
          label: file.getLabel(),
          type: file.type
        } as MenuItem))))
  }

  public onClick(item: MenuItem) {
    this.projectWorkspace.openFile(item.id!)
  }

  public removeTab(id: string) {
    this.projectWorkspace.closeFile(id)
  }
}
