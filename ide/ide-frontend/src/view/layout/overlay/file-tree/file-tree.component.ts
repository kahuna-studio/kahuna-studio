import {Component} from '@angular/core';
import {CommonModule} from '@angular/common';
import {RouterModule} from '@angular/router';
import {MenuItem} from 'primeng/api';
import {AppMenuitem} from '../app.menuitem';
import {InstrumentWorkspace} from '../../../../application/InstrumentWorkspace'
import {Observable} from 'rxjs'
import {map} from 'rxjs/operators'
import {DirectoryItem} from '../../../../domain/file/DirectoryItem'
import {Directory} from '../../../../domain/file/Directory'
import {PatchFile} from '../../../../domain/file/PatchFile'
import {ModuleFile} from '../../../../domain/file/ModuleFile'

@Component({
    selector: 'kh-file-tree',
    standalone: true,
    imports: [CommonModule, AppMenuitem, RouterModule],
    templateUrl: './file-tree.component.html'
})
export class FileTree {
    
    public model$: Observable<MenuItem[]>

    public constructor(private readonly instrumentWorkspace: InstrumentWorkspace) {
        this.model$ = instrumentWorkspace.codeBase$.pipe(
          map(codeBase => codeBase?.fileStructure.content ?? []),
          map(directoryItems => [
              {
                  label: 'Instrument',
                  items: this.createModel(directoryItems)
              }
          ]))
    }
    
    private createModel: (directoryItems: DirectoryItem[]) => MenuItem[] = (directoryItems: DirectoryItem[]) =>
      directoryItems.map(directoryItem => {
          if (directoryItem instanceof Directory) {
              return {
                  label: directoryItem.name,
                  icon: 'pi pi-fw pi-folder',
                  items: this.createModel(directoryItem.content),
                  expanded: true
              } as MenuItem
          } else if (directoryItem instanceof PatchFile) {
              return {
                  label: directoryItem.name,
                  icon: 'pi pi-fw pi-file',
                  routerLink: ['/patch/' + directoryItem.id]
              } as MenuItem
          } else if (directoryItem instanceof ModuleFile) {
              return {
                  label: directoryItem.name,
                  icon: 'pi pi-fw pi-file',
                  routerLink: ['/module/' + directoryItem.id]
              } as MenuItem
          } else {
              return {
                  label: directoryItem.name,
                  icon: 'pi pi-fw pi-file'
              } as MenuItem
        }
    })
}
