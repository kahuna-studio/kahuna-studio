import {Component} from '@angular/core';
import {CommonModule} from '@angular/common';
import {RouterModule} from '@angular/router';
import {MenuItem, TreeNode} from 'primeng/api';
import {ProjectWorkspace} from '../../../../application/project-workspace'
import {combineLatest, Observable} from 'rxjs'
import {map} from 'rxjs/operators'
import {DirectoryItem} from '../../../../domain/file/directory-item'
import {Directory} from '../../../../domain/file/directory'
import {PatchFile} from '../../../../domain/file/patch-file'
import {ModuleFile} from '../../../../domain/file/module-file'
import {Tree} from 'primeng/tree'
import {LayoutService} from '../../layout.service'
import {ProjectCodeBaseRepository} from '../../../../domain/project/project-code-base-repository'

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
    private readonly projectWorkspace: ProjectWorkspace,
    private readonly layoutService: LayoutService,
    projectCodeBaseRepository: ProjectCodeBaseRepository) {

    this.tree$ = projectCodeBaseRepository.currentCodeBase$.pipe(
      map(codeBase => codeBase?.content ?? []),
      map(directoryItems => this.createTree(directoryItems)))

    this.currentNode$ = combineLatest([this.tree$, projectWorkspace.currentFile$]).pipe(
      map(([model, currentFile]) => currentFile !== null
        ? this.findNodeByPath(model, currentFile.path)
        : null))
  }

  private createTree(directoryItems: DirectoryItem[], key = '0'): TreeNode[] {

    return directoryItems
      .filter(directoryItem => !directoryItem.name.startsWith('.'))
      .map((directoryItem, i) => {

      const thisKey = key + '-' + i.toString()

      if (directoryItem instanceof Directory) {
        return {
          key: thisKey,
          label: directoryItem.label,
          icon: 'pi pi-fw pi-folder',
          children: this.createTree(directoryItem.subDirectories!, thisKey),
          expanded: true
        } as TreeNode
      } else if (directoryItem instanceof PatchFile) {
        return {
          key: thisKey,
          label: directoryItem.label,
          icon: 'pi pi-fw pi-th-large',
          data: {
            path: directoryItem.path
          }
        } as TreeNode
      } else if (directoryItem instanceof ModuleFile) {
        return {
          key: thisKey,
          label: directoryItem.label,
          icon: 'pi pi-fw pi-stop',
          data: {
            path: directoryItem.path
          }
        } as TreeNode
      } else {
        return {
          label: directoryItem.label,
          icon: 'pi pi-fw pi-file',
          state: {
            path: directoryItem.path
          }
        } as TreeNode
      }
    })
  }

  public onNodeClick(e: any) {
    this.layoutService.closeOverlay();
    this.projectWorkspace.openFile(e.node.data.path);
  }

  private findNodeByPath(nodes: TreeNode[], path: string): TreeNode | null {
    for (const node of nodes) {
      if (node.data?.path === path) {
        return node
      }
      if (node.children?.length) {
        const found = this.findNodeByPath(node.children, path)
        if (found) return found
      }
    }
    return null
  }
}
