import {Injectable} from '@angular/core'
import {InstrumentCodeBase, InstrumentId} from './InstrumentCodeBase'
import {BaseDirectory} from '../file/BaseDirectory'
import {InstrumentFile} from '../file/InstrumentFile'
import {Directory} from '../file/Directory'
import {PatchFile} from '../file/PatchFile'
import {ModuleFile} from '../file/ModuleFile'
import {Observable, of} from 'rxjs'
import {FileId} from '../file/File'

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
  
  public getModuleCode = (moduleId: FileId): Observable<string> => moduleId == '456'
    ? this.getDummyCode1()
    : this.getDummyCode2()
  
  private getDummyCode1 = () => of('module WhiteNoise:\n' +
    '\n' +
    '  outputs:\n' +
    '    ~output: Signal<AudioRate>\n' +
    '\n' +
    '  ~output = Signal<AudioRate>()\n' +
    '    |> random(-1.0, 1.0)\n')
  
  private getDummyCode2 = () => of('\n' +
    '    module Osc:\n' +
    '\n' +
    '      inputs:\n' +
    '        @frequency:   @frequency = 440.0\n' +
    '        @phaseOffset: control = 0.0\n' +
    '        @amplitude:   control = 1.0\n' +
    '        @waveform:    @Waveform = Waveform.sine\n' +
    '\n' +
    '      outputs:\n' +
    '        ~output: audio\n' +
    '\n' +
    '      ~output = AudioRatePhase(frequency)\n' +
    '        |> + phaseOffset\n' +
    '        |-> phase\n' +
    '        |? waveform\n' +
    '          | sine     -> sin(phase * 2 * PI)\n' +
    '          | saw      -> 2.0 * (phase % 1.0) - 1.0\n' +
    '          | square   -> (phase % 1.0) < 0.5 ? 1.0 : -1.0\n' +
    '          | triangle -> abs(4.0 * ((phase % 1.0) - 0.5)) - 1.0\n' +
    '        |> * amplitude' +
    '')
}

