import { Component, ElementRef } from '@angular/core';
import { AppMenu } from './app.menu';

@Component({
    selector: 'kh-sidebar',
    standalone: true,
    imports: [AppMenu],
    templateUrl: './sidebar.component.html'
})
export class SidebarComponent {
    constructor(public el: ElementRef) {}
}
