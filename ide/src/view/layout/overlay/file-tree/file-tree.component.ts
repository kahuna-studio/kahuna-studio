import {Component} from '@angular/core'
import {CommonModule} from '@angular/common'
import {RouterModule} from '@angular/router'
import {TreeNode} from 'primeng/api'
import {ProjectWorkspace} from '../../../../application/project-workspace'
import {Observable, take} from 'rxjs'
import {map} from 'rxjs/operators'
import {Tree} from 'primeng/tree'
import {LayoutService} from '../../layout.service'
import {ProjectCodeBaseRepository} from '../../../../domain/project/project-code-base-repository'
import {TreeStore} from './tree-store'

@Component({
  selector: 'kh-file-tree',
  standalone: true,
  imports: [CommonModule, RouterModule, Tree],
  templateUrl: './file-tree.component.html',
  styleUrl: './file-tree.component.scss'
})
export class FileTree {

  public readonly currentNode$: Observable<TreeNode | null>

  public constructor(
    private readonly projectWorkspace: ProjectWorkspace,
    private readonly layoutService: LayoutService,
    protected readonly treeStore: TreeStore,
    projectCodeBaseRepository: ProjectCodeBaseRepository) {

    projectCodeBaseRepository.currentCodeBase$
      .pipe(
        take(1),
        map(codeBase => codeBase?.content ?? []))
      .subscribe(directoryItems => {
        this.treeStore.initialize(directoryItems)
      })

    this.currentNode$ = projectWorkspace.currentFile$.pipe(
      map(currentFile => currentFile !== null
        ? this.treeStore.findNodeByPath(currentFile.path)
        : null))
  }

  public onNodeClick(e: {node: TreeNode}) {

    // Handle click on directories
    if (e.node.children !== undefined) {
      this.treeStore.toggleExpanded(e.node.data.path)
      return
    }

    // Won't open unknown files
    if (!e.node.data.canOpen)
      return

    this.layoutService.closeOverlay()
    this.projectWorkspace.openFile(e.node.data.path)
  }
}
