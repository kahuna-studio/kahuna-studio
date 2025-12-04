import {Component, OnInit} from '@angular/core'
import {CommonModule} from '@angular/common'
import {BehaviorSubject} from 'rxjs'

import {ApplicationContext} from './application/application-context'
import {LayoutComponent} from './view/layout/layout.component'
import {StartScreenComponent} from './view/start-screen/start-screen.component'


@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    StartScreenComponent,
    LayoutComponent
  ],
  templateUrl: './app.component.html'
})
export class AppComponent implements OnInit {

  public readonly view$ = new BehaviorSubject(View.LoadProjectScreen)

  public readonly View = View

  constructor(
    private readonly applicationContext: ApplicationContext) {
  }

  ngOnInit() {
    this.applicationContext.project$.subscribe(project => {
      this.view$.next(project === null ? View.LoadProjectScreen : View.Editor)
    })
  }
}

enum View {
  LoadProjectScreen,
  Editor
}
