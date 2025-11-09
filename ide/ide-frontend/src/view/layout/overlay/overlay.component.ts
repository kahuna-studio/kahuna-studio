import {Component} from '@angular/core';
import {FileTree} from './file-tree/file-tree.component';
import {LayoutService} from '../layout.service'
import {AsyncPipe} from '@angular/common'
import {Card} from 'primeng/card'

@Component({
    selector: 'kh-overlay',
    standalone: true,
    imports: [FileTree, AsyncPipe, Card],
    templateUrl: './overlay.component.html',
    styleUrl: 'overlay.component.scss'
})
export class OverlayComponent {
    
    public constructor(
      public readonly layoutService: LayoutService) {
    }
}
