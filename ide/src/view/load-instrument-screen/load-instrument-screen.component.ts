import {CommonModule, NgOptimizedImage} from '@angular/common'
import {Component} from '@angular/core'
import {invoke} from '@tauri-apps/api/core'
import {ButtonModule} from 'primeng/button'
import {BehaviorSubject, delay, filter, from, Observable, tap} from 'rxjs'
import {ApplicationContext} from '../../application/ApplicationContext'
import {RecentInstrument, RecentInstrumentsService} from '../../application/RecentInstrumentsService'
import {ProgressBar} from 'primeng/progressbar'

@Component({
  selector: 'kh-load-instrument-screen',
  standalone: true,
  imports: [CommonModule, ButtonModule, NgOptimizedImage, ProgressBar],
  templateUrl: './load-instrument-screen.component.html'
})
export class LoadInstrumentScreenComponent {

  public readonly recentInstruments$: Observable<RecentInstrument[]>
  public readonly loading$ = new BehaviorSubject<boolean>(false)


  constructor(
    private readonly applicationContext: ApplicationContext,
    private readonly recentInstrumentsService: RecentInstrumentsService) {

    this.recentInstruments$ = recentInstrumentsService.recentInstruments$
  }

  public onLoadInstrumentClicked() {

    from(invoke<string | null>('select_directory', {}))
      .pipe(
        filter(path => path !== null),
        tap(_ => {
          this.loading$.next(true)
        }),
        delay(1))
      .subscribe(path => {
        this.applicationContext.setInstrumentPath(path)
        this.recentInstrumentsService.addRecentInstrument({ name: 'Name of instrument yet unknown', path })
      })
  }
}
