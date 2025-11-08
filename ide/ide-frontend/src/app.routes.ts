import {Routes} from '@angular/router';
import {Documentation} from './view/pages/documentation/documentation';
import {LayoutComponent} from './view/layout/layout.component'
import {VisualPatchEditorComponent} from './view/editor/visual-patch-editor/visual-patch-editor.component'
import {ModuleEditor} from './view/editor/module-editor/module-editor.component'
import {Notfound} from './view/pages/notfound/notfound'

export const appRoutes: Routes = [
  {
    path: '',
    component: LayoutComponent,
    children: [
      {path: '', redirectTo: '/patch', pathMatch: 'full'},
      {path: 'patch', component: VisualPatchEditorComponent},
      {path: 'patch/:fileId', component: VisualPatchEditorComponent},
      {path: 'module', component: ModuleEditor},
      {path: 'module/:fileId', component: ModuleEditor},
      {path: 'documentation', component: Documentation}
    ]
  },
  {path: 'notfound', component: Notfound},
  {path: '**', redirectTo: '/notfound'}
];
