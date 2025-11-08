import { Routes } from '@angular/router';
import { Dashboard } from './view/pages/dashboard/dashboard';
import { Documentation } from './view/pages/documentation/documentation';
import { Landing } from './view/pages/landing/landing';
import { Notfound } from './view/pages/notfound/notfound';
import {LayoutComponent} from './view/layout/layout.component'

export const appRoutes: Routes = [
    {
        path: '',
        component: LayoutComponent,
        children: [
            { path: '', component: Dashboard },
            { path: 'uikit', loadChildren: () => import('./view/pages/uikit/uikit.routes') },
            { path: 'documentation', component: Documentation },
            { path: 'pages', loadChildren: () => import('./view/pages/pages.routes') }
        ]
    },
    { path: 'landing', component: Landing },
    { path: 'notfound', component: Notfound },
    { path: 'auth', loadChildren: () => import('./view/pages/auth/auth.routes') },
    { path: '**', redirectTo: '/notfound' }
];
