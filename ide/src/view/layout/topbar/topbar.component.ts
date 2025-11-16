import {Component} from '@angular/core';
import {RouterModule} from '@angular/router';
import {CommonModule} from '@angular/common';
import {StyleClassModule} from 'primeng/styleclass';
import {LayoutService} from '../layout.service';
import {Menubar} from 'primeng/menubar'
import {Ripple} from 'primeng/ripple'
import {FileId} from '../../../domain/file/File'
import {InstrumentWorkspace} from '../../../application/InstrumentWorkspace'
import {MenuItem} from 'primeng/api'
import {filter, map} from 'rxjs/operators'
import {combineLatest, forkJoin, Observable, of, switchMap, tap} from 'rxjs'
import {InstrumentCodeBaseRepository} from '../../../domain/instrument/InstrumentCodeBaseRepository'
import {ApplicationContext} from '../../../application/ApplicationContext'

@Component({
  selector: 'kh-topbar',
  standalone: true,
  imports: [RouterModule, CommonModule, StyleClassModule, Menubar, Ripple],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss'
})
export class TopbarComponent {
  
  public hoveredTab: FileId | null = null
  public hoveredCloseIcon: FileId | null = null
  
  public readonly menuItems$: Observable<MenuItem[]>
  
  constructor(
    public readonly layoutService: LayoutService,
    public readonly instrumentWorkspace: InstrumentWorkspace,
    applicationContext: ApplicationContext,
    instrumentCodeBaseRepository: InstrumentCodeBaseRepository) {
    
    this.menuItems$ = combineLatest([applicationContext.instrument$, instrumentWorkspace.openFiles$]).pipe(
      filter(([instrumentId, _]) => instrumentId !== null),
      switchMap(([instrumentId, fileIds]) =>
        fileIds.length > 0
          ? forkJoin(fileIds.map(fileId => instrumentCodeBaseRepository.getFile(instrumentId!, fileId)))
          : of(([]))),
      map(files => files
        .filter(file => file !== null)
        .map(file => ({
          id: file.id,
          label: file.getLabel(),
          type: file.type
        } as MenuItem))))
  }
  
  public onClick(item: MenuItem) {
    this.instrumentWorkspace.openFile(item.id!)
  }
  
  public removeTab(id: FileId) {
    this.instrumentWorkspace.closeFile(id)
  }
}
