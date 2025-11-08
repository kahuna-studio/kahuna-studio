import { Component, ElementRef } from '@angular/core';
import { FileTree } from './file-tree/file-tree.component';

@Component({
    selector: 'kh-sidebar',
    standalone: true,
    imports: [FileTree],
    templateUrl: './sidebar.component.html'
})
export class SidebarComponent {
    constructor(public el: ElementRef) {}
}
