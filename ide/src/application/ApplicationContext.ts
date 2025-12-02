import {BehaviorSubject, distinctUntilChanged} from 'rxjs'
import {Injectable} from '@angular/core'
import {InstrumentCodeBaseRepository} from '../domain/instrument/InstrumentCodeBaseRepository'

@Injectable({ providedIn: 'root' })
export class ApplicationContext {

  private _instrumentPath$ = new BehaviorSubject<string | null>(null)
  public instrumentPath$ = this._instrumentPath$.pipe(distinctUntilChanged())

  public constructor(private readonly instrumentCodeBaseRepository: InstrumentCodeBaseRepository) {
  }

  public setInstrumentPath = (path: string | null) => {
    if (path) {
      this.instrumentCodeBaseRepository.load(path)
        .subscribe(() => {
          this._instrumentPath$.next(path)
        })
    } else {
      this._instrumentPath$.next(null)
    }
  }
}
