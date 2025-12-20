import {BehaviorSubject, take} from 'rxjs'
import {map} from 'rxjs/operators'

export function propagateModification<T>(stream: BehaviorSubject<T>, modifier: (lastValue: T) => T) {
  stream
    .pipe(
      take(1),
      map((lastValue: T) => modifier(lastValue)))
    .subscribe(newValue => stream.next(newValue))
}