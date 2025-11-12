import {Injectable} from '@angular/core'
import {InstrumentCodeBase, InstrumentId} from './InstrumentCodeBase'
import {BaseDirectory} from '../file/BaseDirectory'
import {InstrumentFile} from '../file/InstrumentFile'
import {Directory} from '../file/Directory'
import {PatchFile} from '../file/PatchFile'
import {ModuleFile} from '../file/ModuleFile'
import {Observable, of} from 'rxjs'
import {FileId} from '../file/File'
import {map} from 'rxjs/operators'
import {DirectoryItem, DirectoryItemType} from '../file/DirectoryItem'
import {TreeNode} from 'primeng/api'

@Injectable({providedIn: 'root'})
export class InstrumentCodeBaseRepository {
  public constructor() {
  }
  
  public get(instrumentId: InstrumentId): Observable<InstrumentCodeBase> {
    return of(new InstrumentCodeBase(instrumentId, 'WhiteNoise',
      new BaseDirectory('/tmp/mySimpleSynth', [
        new Directory('678', 'docs', [
        ]),
        new Directory('234', 'src', [
          new ModuleFile('567', 'AdsrEnvenlope.kmod'),
          new ModuleFile('456', 'SineOsc.kmod'),
          new PatchFile('345', 'MySimpleSynth.kpatch')
        ]),
        new InstrumentFile('123')
      ])))
  }
  
  public getFile(instrumentId: InstrumentId, fileId: FileId): Observable<File | null> {
    return this.get(instrumentId).pipe(
      map(codeBase => codeBase.fileStructure.content),
      map(directoryItems => this.findFileById(directoryItems, fileId)))
  }
  
  private findFileById(directoryItems: DirectoryItem[], fileId: FileId): File | null {
    for (const item of directoryItems) {
      if (item.directoryItemType === DirectoryItemType.file && item.id === fileId) {
        return item as unknown as File
      }
      if (item.directoryItemType === DirectoryItemType.directory && item.subDirectories!.length) {
        const found = this.findFileById(item.subDirectories!, fileId)
        if (found) return found
      }
    }
    return null
  }
  
  public getModuleCode = (moduleId: FileId): Observable<string> => moduleId == '567'
    ? this.getAdsrEnvelopeCode()
    : this.getSineOscCode()
  
  private getAdsrEnvelopeCode = () => of(
    'module AdsrEnvelope:\n' +
    '\n' +
    '  inputs:\n' +
    '    @attack: @time = 10ms\n' +
    '    @decay: @time = 100ms\n' +
    '    @sustain: control = 1.0\n' +
    '    @release: @time = 200ms\n' +
    '    @gate: @boolean = false\n' +
    '\n' +
    '  outputs:\n' +
    '    @envelope: control(audioRate)                   # Rate can be overwritten\n' +
    '\n' +
    '                                                    # Module body consists only of assignment\n' +
    '\n' +
    '  $transitions = @gate                              # $ is for event streams\n' +
    '    |> buffer(1, false)                             # Buffer size: 1, start value: false; Short for x -> buffer(1, false, x); Stream value becomes a tuple.\n' +
    '    |$ last, current -> last != current             # |$ transforms a continuous or control stream into an event stream, emitting when the condition is met.\n' +
    '    |> _, current -> current                        # Tuple deconstruction with _ for unused values\n' +
    '    |> transition -> transition ? Transitions.noteOn : Transitions.noteOff\n' +
    '\n' +
    '  @envelope = $transitions.toAudioRateControl()     # Transforms an event stream to a control stream at audio rate. Type is now optional<N>\n' +
    '    |=                                              # Splits up the stream by matching its value or type\n' +
    '      |? some(noteOn) -> projectAtAudioRate linear(0,0, 1.0, attack) + linear(1.0, sustain, decay)  # Projections calculate future values\n' +
    '      |? some(noteOff) -> projectAtAudioRate linearTo(0.0, release)\n' +
    '      |? none -> 0.0\n' +
    '\n' +
    'enum Transition:\n' +
    '  noteOn,\n' +
    '  noteOff\n')
  
  
  private getSineOscCode = () => of(
    'module SineOsc:\n' +
    '\n' +
    '  inputs:\n' +
    '    @frequency: @frequency(20Hz..20_000Hz) = 440Hz  # Vars and types prefixed by @ are control streams \n' +
    '    @detune: @frequency(-20Hz..20Hz) = 0Hz\n' +
    '    @phaseOffset: control = 0.0                     # \'control\' is a type alias for @float(0.0..1.0, controlRate)\n' +
    '    @amplitude: control = 1.0\n' +
    '\n' +
    '  outputs:\n' +
    '    ~output: audio                                  # ~ is for continuous streams; \'audio\' is an alias for ~float(-1.0..1.0, audioRate) \n' +
    '\n' +
    '  ~output = AudioRatePhase(frequency + detune)      # Current control stream values can be accessed directly by leaving out the @\n' +
    '    |> phase -> phase + phaseOffset                 # |> means \'map\'.\n' +
    '    |> phase -> sin(phase * 2 * PI)\n' +
    '    |> sineValue -> sineValue * amplitude\n')
}

