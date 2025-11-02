import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import {VisualPatchEditorComponent} from '@/editor/visual-patch-editor/visual-patch-editor.component'

@Component({
    selector: 'app-root',
    standalone: true,
    imports: [RouterModule],
    template: `<router-outlet></router-outlet>`
})
export class AppComponent {}
