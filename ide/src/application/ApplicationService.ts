import {Injectable} from '@angular/core'
import {Subject} from 'rxjs'

@Injectable({ providedIn: 'root' })
export class ApplicationService {

  private readonly _saveChanges$ = new Subject<void>()
  public readonly saveChanges$ = this._saveChanges$.asObservable()

  public notifyUserInactivity = () => {
    this._saveChanges$.next()
  }
}
