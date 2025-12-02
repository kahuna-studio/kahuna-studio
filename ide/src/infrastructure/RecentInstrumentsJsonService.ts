import {Injectable} from '@angular/core'
import {RecentInstrument} from '../application/RecentInstrumentsService'
import {Observable, switchMap} from 'rxjs'
import {JsonConfigFileService} from './JsonConfigFileService'
import {map} from 'rxjs/operators'


@Injectable({
  providedIn: 'root'
})
export class RecentInstrumentsJsonService {

  private readonly fileName = 'recent-instruments.json'

  constructor(private readonly jsonConfigFileService: JsonConfigFileService) {
  }

  public getRecentInstruments(): Observable<RecentInstrument[]> {
    return this.jsonConfigFileService.readOrCreate<RecentInstrument[]>(this.fileName, [])
  }

  public addRecentInstrument(instrument: RecentInstrument, listSize: number): Observable<void> {
    const update$ = this.getRecentInstruments().pipe(
      map(recentInstruments => recentInstruments.filter(i => i.path !== instrument.path)),
      map(filteredInstruments => [instrument, ...filteredInstruments]),
      map(updatedInstruments => updatedInstruments.slice(0, listSize)),
      switchMap(list => this.jsonConfigFileService.write(this.fileName, list)))
    update$.subscribe()
    return update$
  }
}
