import {Component, OnInit} from '@angular/core'
import {CommonModule} from '@angular/common'
import {BehaviorSubject} from 'rxjs'

import {ApplicationContext} from './application/application-context'
import {LayoutComponent} from './view/layout/layout.component'
import {StartScreenComponent} from './view/start-screen/start-screen.component'
import {UserInactivityService} from './view/user-inactivity.service'
import {WindowTitleBar} from './view/layout/windows-title-bar/window-title-bar.component'
import {map, tap} from 'rxjs/operators'


@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    StartScreenComponent,
    LayoutComponent,
    WindowTitleBar
  ],
  templateUrl: './app.component.html'
})
export class AppComponent implements OnInit {

  private readonly AUTO_SAVE_AFTER_SECONDS_INACTIVITY = 1

  public readonly view$ = new BehaviorSubject(View.LoadProjectScreen)

  public readonly View = View

  constructor(
    private readonly applicationContext: ApplicationContext,
    userInactivityService: UserInactivityService) {

    userInactivityService.startWitchingInactivity(this.AUTO_SAVE_AFTER_SECONDS_INACTIVITY)
  }

  ngOnInit() {
    this.applicationContext.project$
      .pipe(
        tap(project => console.log('Project: ' + (project !== null ? project.manifest.projectName : 'null'))),
        map(project => project === null ? View.LoadProjectScreen : View.Editor),
        tap(x => console.log('View: ' + x)))
      .subscribe(view => {
        this.view$.next(view)
      })
  }
}

enum View {
  LoadProjectScreen,
  Editor
}
