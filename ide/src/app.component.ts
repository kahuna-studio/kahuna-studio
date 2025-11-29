import {Component, OnInit} from '@angular/core'
import {CommonModule} from '@angular/common'
import {BehaviorSubject} from 'rxjs'

import {ApplicationContext} from './application/ApplicationContext'
import {LayoutComponent} from './view/layout/layout.component'
import {LoadInstrumentScreenComponent} from './view/load-instrument-screen/load-instrument-screen.component'


@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    LoadInstrumentScreenComponent,
    LayoutComponent
  ],
  templateUrl: './app.component.html'
})
export class AppComponent implements OnInit {

  public readonly view$ = new BehaviorSubject(View.LoadInstrumentScreen)

  public readonly View = View

  constructor(
    private readonly applicationContext: ApplicationContext) {
  }

  ngOnInit() {
    this.applicationContext.instrumentPath$.subscribe(instrumentPath => {
      this.view$.next(instrumentPath === null ? View.LoadInstrumentScreen : View.Editor)
    })
  }
}

enum View {
  LoadInstrumentScreen,
  Editor
}
