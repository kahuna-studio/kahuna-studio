import {Injectable} from '@angular/core'
import {fromEvent, merge, timer} from 'rxjs'
import {map, switchMap} from 'rxjs/operators'
import {ApplicationService} from '../application/application.service'

@Injectable({providedIn: 'root'})
export class UserInactivityService {

  public constructor(private readonly applicationService: ApplicationService) {
  }

  public startWitchingInactivity(fireAfterXSecondsInactivity: number) {

    merge(
      fromEvent(document, 'mouseup'),
      fromEvent(document, 'keyup'))
      .pipe(
        switchMap(() => timer(fireAfterXSecondsInactivity * 1000)),
        map(_ => void 0))
      .subscribe(() => {
        this.applicationService.notifyUserInactivity()
      })

    fromEvent(window, 'blur')
      .subscribe(_ => {
        this.applicationService.notifyUserInactivity()
      })
  }
}
