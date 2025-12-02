import {Observable, ReplaySubject} from 'rxjs'
import {Injectable} from '@angular/core'
import {RecentInstrumentsJsonService} from '../infrastructure/RecentInstrumentsJsonService'

@Injectable({
  providedIn: 'root',
})
export class RecentInstrumentsService {

  protected readonly maxItems = 3

  private readonly _recentInstruments$ = new ReplaySubject<RecentInstrument[]>(1)
  public readonly recentInstruments$ = this._recentInstruments$.asObservable()

  constructor(private readonly recentInstrumentsJsonService: RecentInstrumentsJsonService) {
    this.recentInstrumentsJsonService.getRecentInstruments()
      .subscribe(recentInstruments => {
        this._recentInstruments$.next(recentInstruments)
      })
  }

  public addRecentInstrument(instrument: RecentInstrument): Observable<void> {
    return this.recentInstrumentsJsonService.addRecentInstrument(instrument, this.maxItems)
  }
}

export interface RecentInstrument {
  name: string
  path: string
}
