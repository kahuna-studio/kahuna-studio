import {Injectable} from '@angular/core'
import {InstrumentCodeBase, InstrumentId} from './InstrumentCodeBase'
import {BaseDirectory} from '../file/BaseDirectory'
import {InstrumentFile} from '../file/InstrumentFile'
import {Directory} from '../file/Directory'
import {PatchFile} from '../file/PatchFile'
import {ModuleFile} from '../file/ModuleFile'
import {Observable, of} from 'rxjs'

@Injectable({providedIn: 'root'})
export class InstrumentCodeBaseRepository {
  public constructor() {
  }
  
  public get(instrumentId: InstrumentId): Observable<InstrumentCodeBase> {
    return of(new InstrumentCodeBase(instrumentId, 'WhiteNoise',
      new BaseDirectory('/tmp/whiteNoise', [
        new Directory('678', 'docs', [
        ]),
        new Directory('234', 'src', [
          new ModuleFile('567', 'adsr.khmod'),
          new ModuleFile('456', 'sineOsc.khmod'),
          new PatchFile('345', 'whiteNoise.khpatch')
        ]),
        new InstrumentFile('123')
      ])))
  }
}

