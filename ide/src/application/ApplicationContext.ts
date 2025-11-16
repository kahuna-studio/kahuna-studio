import {BehaviorSubject} from 'rxjs'
import { InstrumentId } from '../domain/instrument/InstrumentCodeBase'
import {Injectable} from '@angular/core'

@Injectable({ providedIn: 'root' })
export class ApplicationContext {
  
  private _instrument$ = new BehaviorSubject<InstrumentId | null>(null)
  public instrument$ = this._instrument$.asObservable()
  
  public setInstrument = (instrumentId: InstrumentId) => {
    this._instrument$.next(instrumentId)
  }
}
