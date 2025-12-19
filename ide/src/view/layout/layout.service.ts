import {Injectable} from '@angular/core'
import {BehaviorSubject, distinctUntilChanged, take} from 'rxjs'

@Injectable({
  providedIn: 'root'
})
export class LayoutService {

  private _theme$ = new BehaviorSubject<Theme>(Theme.DARK)
  public theme$ = this._theme$.pipe(distinctUntilChanged())

  private _isOverlayOpen$ = new BehaviorSubject<boolean>(false)
  public isOverlayOpen$ = this._isOverlayOpen$.pipe(distinctUntilChanged())

  constructor() {
    this.theme$.subscribe(theme => {
      if (theme === Theme.DARK) {
        document.documentElement.classList.add('app-dark')
      } else {
        document.documentElement.classList.remove('app-dark')
      }
    })
  }

  public setTheme = (theme: Theme) => {
    this._theme$.next(theme)
  }

  public toggleOverlay = () => {
    this._isOverlayOpen$
      .pipe(take(1))
      .subscribe(isOverlayOpen => {
        this._isOverlayOpen$.next(!isOverlayOpen)
      })
  }

  public closeOverlay = () => {
    this._isOverlayOpen$.next(false)
  }

  public openOverlay = () => {
    this._isOverlayOpen$.next(true)
  }
}

export enum Theme {
  DARK = 'Dark',
  LIGHT = 'Light'
}
