import {Routes} from '@angular/router'
import {Documentation} from './view/pages/documentation/documentation'
import {LayoutComponent} from './view/layout/layout.component'
import {VisualPatchEditorComponent} from './view/editor/visual-patch-editor/visual-patch-editor.component'
import {ModuleEditor} from './view/editor/module-editor/module-editor.component'
import {Notfound} from './view/pages/notfound/notfound'
import { inject } from '@angular/core'
import { CanActivateFn, Router } from '@angular/router'
import {ApplicationContext} from './application/ApplicationContext'

export const instrumentLoaderGuard: CanActivateFn = async (route, state) => {
  const applicationContext = inject(ApplicationContext)
  applicationContext.setInstrument('xyz')
  return true
}

export const redirectToMainPatchGuard: CanActivateFn = async (route, state) => {
  const router = inject(Router)
  return router.navigate(['/patch/345'])
}

export const appRoutes: Routes = [
  {
    path: '',
    component: LayoutComponent,
    canActivate: [instrumentLoaderGuard],
    children: [
      {path: '', canActivate: [redirectToMainPatchGuard], component: VisualPatchEditorComponent},
      {path: 'patch', component: VisualPatchEditorComponent},
      {path: 'patch/:fileId', component: VisualPatchEditorComponent},
      {path: 'module', component: ModuleEditor},
      {path: 'module/:fileId', component: ModuleEditor},
      {path: 'documentation', component: Documentation}
    ]
  },
  {path: 'notfound', component: Notfound},
  {path: '**', redirectTo: '/notfound'}
]
