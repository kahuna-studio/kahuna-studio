import {Routes} from '@angular/router';
import {VisualPatchEditorComponent} from '../../editor/visual-patch-editor/visual-patch-editor.component'
import {ModuleEditor} from '../../editor/module-editor/module-editor.component'

export default [
    { path: 'patch/:fileId', data: { breadcrumb: 'Patch Editor' }, component: VisualPatchEditorComponent },
    { path: 'module/:fileId', data: { breadcrumb: 'Module Editor' }, component: ModuleEditor },
    { path: '**', redirectTo: '/notfound' }
] as Routes;
