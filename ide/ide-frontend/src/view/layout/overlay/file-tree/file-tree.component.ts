import {Component} from '@angular/core';
import {CommonModule} from '@angular/common';
import {RouterModule} from '@angular/router';
import {MenuItem, TreeNode} from 'primeng/api';
import {InstrumentWorkspace} from '../../../../application/InstrumentWorkspace'
import {combineLatest, Observable} from 'rxjs'
import {map} from 'rxjs/operators'
import {DirectoryItem} from '../../../../domain/file/DirectoryItem'
import {Directory} from '../../../../domain/file/Directory'
import {PatchFile} from '../../../../domain/file/PatchFile'
import {ModuleFile} from '../../../../domain/file/ModuleFile'
import {Tree} from 'primeng/tree'
import {FileId} from '../../../../domain/file/File'
import {LayoutService} from '../../layout.service'

@Component({
  selector: 'kh-file-tree',
  standalone: true,
  imports: [CommonModule, RouterModule, Tree],
  templateUrl: './file-tree.component.html',
  styleUrl: './file-tree.component.scss'
})
export class FileTree {
  
  public readonly tree$: Observable<MenuItem[]>
  public readonly currentNode$: Observable<TreeNode | null>
  
  public constructor(
    private readonly instrumentWorkspace: InstrumentWorkspace,
    private readonly layoutService: LayoutService) {
    
    this.tree$ = instrumentWorkspace.codeBase$.pipe(
      map(codeBase => codeBase?.fileStructure.content ?? []),
      map(directoryItems => this.createTree(directoryItems)))
    
    this.currentNode$ = combineLatest([this.tree$, instrumentWorkspace.currentFile$]).pipe(
      map(([model, currentFile]) => this.findNodeByFileId(model, currentFile as FileId)))
  }
  
  private createTree(directoryItems: DirectoryItem[], key = '0'): TreeNode[] {
    
    return directoryItems.map((directoryItem, i) => {
      
      const thisKey = key + '-' + i.toString()
      
      if (directoryItem instanceof Directory) {
        return {
          key: thisKey,
          label: directoryItem.name,
          icon: 'pi pi-fw pi-folder',
          children: this.createTree(directoryItem.subDirectories!, thisKey),
          expanded: true
        } as TreeNode
      } else if (directoryItem instanceof PatchFile) {
        return {
          key: thisKey,
          label: directoryItem.name,
          icon: 'pi pi-fw pi-th-large',
          data: {
            fileId: directoryItem.id
          }
        } as TreeNode
      } else if (directoryItem instanceof ModuleFile) {
        return {
          key: thisKey,
          label: directoryItem.name,
          icon: 'pi pi-fw pi-stop',
          data: {
            fileId: directoryItem.id
          }
        } as TreeNode
      } else {
        return {
          label: directoryItem.name as string,
          icon: 'pi pi-fw pi-file',
          state: {
            fileId: directoryItem.id
          }
        } as TreeNode
      }
    })
  }
  
  public onNodeClick(e: any) {
    this.layoutService.toggleOverlay()
    this.instrumentWorkspace.openFile(e.node.data.fileId)
  }
  
  private findNodeByFileId(nodes: TreeNode[], fileId: FileId): TreeNode | null {
    for (const node of nodes) {
      if (node.data?.fileId === fileId) {
        return node
      }
      if (node.children?.length) {
        const found = this.findNodeByFileId(node.children, fileId)
        if (found) return found
      }
    }
    return null
  }
}
