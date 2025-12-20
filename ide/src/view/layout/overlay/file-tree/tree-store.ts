import {Injectable, signal} from '@angular/core'
import {TreeNode} from 'primeng/api'
import { Directory } from 'src/domain/file/directory'
import { DirectoryItem } from 'src/domain/file/directory-item'
import { ModuleFile } from 'src/domain/file/module-file'
import { PatchFile } from 'src/domain/file/patch-file'
import { ProjectManifestFile } from 'src/domain/file/project-manifest-file'

@Injectable({providedIn: 'root'})
export class TreeStore {
  private _tree = signal<TreeNode[]>([])

  readonly tree = this._tree.asReadonly()

  public initialize(directoryItems: DirectoryItem[]) {
    this._tree.set(this.buildTree(directoryItems))
  }

  public toggleExpanded(path: string) {
    this._tree.set(this.toggleExpandedRecursive(path, this._tree()))
  }

  public findNodeByPath(path: string, nodes: TreeNode[] = this._tree()): TreeNode | null {
    for (const node of nodes) {
      if (node.data?.path === path) return node
      if (node.children?.length) {
        const found = this.findNodeByPath(path, node.children)
        if (found) return found
      }
    }
    return null
  }

  private buildTree(directoryItems: DirectoryItem[], key = '0'): TreeNode[] {
    return directoryItems
      .filter(item => !item.name.startsWith('.'))
      .map((item, i) => {
        const thisKey = key + '-' + i

        if (item instanceof Directory) {
          return {
            key: thisKey,
            label: item.label,
            icon: 'pi pi-fw pi-folder',
            children: this.buildTree(item.subDirectories!, thisKey),
            expanded: false,
            data: {path: item.path}
          } as TreeNode
        } else if (item instanceof PatchFile) {
          return {
            key: thisKey,
            label: item.label,
            icon: 'pi pi-fw pi-th-large',
            data: {path: item.path, canOpen: true}
          } as TreeNode
        } else if (item instanceof ModuleFile || item instanceof ProjectManifestFile) {
          return {
            key: thisKey,
            label: item.label,
            icon: 'pi pi-fw pi-stop',
            data: {path: item.path, canOpen: true}
          } as TreeNode
        } else {
          return {
            key: thisKey,
            label: item.label,
            icon: 'pi pi-fw pi-file',
            data: {canOpen: false}
          } as TreeNode
        }
      })
  }

  private toggleExpandedRecursive(path: string, nodes: TreeNode[]): TreeNode[] {
    return nodes.map(node => {
      if (node.data.path === path) {
        return {...node, expanded: !node.expanded}
      } else if (node.children?.length) {
        return {...node, children: this.toggleExpandedRecursive(path, node.children)}
      } else {
        return node
      }
    })
  }
}
