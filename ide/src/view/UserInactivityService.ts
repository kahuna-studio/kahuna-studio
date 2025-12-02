import {Injectable} from '@angular/core'
import {fromEvent, merge, timer} from 'rxjs'
import {map, switchMap} from 'rxjs/operators'
import {ApplicationService} from '../application/application.service'

@Injectable({providedIn: 'root'})
export class UserInactivityService {

  private readonly fireAfterXSecondsInactivity = 1

  public constructor(applicationService: ApplicationService) {

    merge(
      fromEvent(document, 'mousemove'),
      fromEvent(document, 'mousedown'),
      fromEvent(document, 'keydown'),
      fromEvent(document, 'wheel'),
      fromEvent(document, 'touchstart'))
      .pipe(
        switchMap(() => timer(this.fireAfterXSecondsInactivity * 1000)),
        map(_ => void 0))
      .subscribe(() => {
        applicationService.notifyUserInactivity()
      })
  }
}
