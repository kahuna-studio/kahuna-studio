import {BehaviorSubject, distinctUntilChanged, filter} from 'rxjs'
import {Injectable} from '@angular/core'
import {InstrumentCodeBaseRepository} from '../domain/instrument/InstrumentCodeBaseRepository'

@Injectable({ providedIn: 'root' })
export class ApplicationContext {

  private _instrumentPath$ = new BehaviorSubject<string | null>(null)
  public instrumentPath$ = this._instrumentPath$.pipe(distinctUntilChanged())

  public constructor(private readonly instrumentCodeBaseRepository: InstrumentCodeBaseRepository) {
    this.instrumentPath$
      .pipe(filter(instrumentPath => instrumentPath !== null))
      .subscribe(instrumentPath => {
        this.instrumentCodeBaseRepository.load(instrumentPath).subscribe()
      })
  }

  public setInstrumentPath = (path: string) => {
    this._instrumentPath$.next(path)
  }
}
