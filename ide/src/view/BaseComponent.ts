import {Directive, OnDestroy} from '@angular/core'
import {Subject} from 'rxjs'

@Directive() // This is not a directive, but angular forces us to use a decorator
export abstract class BaseComponent implements OnDestroy {

  protected readonly onDestroy$ = new Subject<void>()

  public ngOnDestroy(): void {
    this.onDestroy$.next()
    this.onDestroy$.complete()
  }
}
