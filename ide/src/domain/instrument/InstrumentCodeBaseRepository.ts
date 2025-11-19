import {Injectable} from '@angular/core'
import {InstrumentCodeBase} from './InstrumentCodeBase'
import {InstrumentFile} from '../file/InstrumentFile'
import {Directory} from '../file/Directory'
import {PatchFile} from '../file/PatchFile'
import {ModuleFile} from '../file/ModuleFile'
import {BehaviorSubject, filter, Observable, of} from 'rxjs'
import {File} from '../file/File'
import {map} from 'rxjs/operators'
import {DirectoryItem, DirectoryItemType} from '../file/DirectoryItem'
import {fromPromise} from 'rxjs/internal/observable/innerFrom'
import {invoke} from '@tauri-apps/api/core'
import {ExternalFile} from '../file/ExternalFile'

@Injectable({providedIn: 'root'})
export class InstrumentCodeBaseRepository {

  private readonly _currentCodeBase$ = new BehaviorSubject<InstrumentCodeBase | null>(null)
  public readonly currentCodeBase$ = this._currentCodeBase$.asObservable()

  public load(instrumentPath: string): Observable<void> {
    const directoryContents$ = fromPromise(invoke('get_directory_contents', {
      path: instrumentPath,
      ignoreDirectories: ['.git']
    }))
    return directoryContents$.pipe(
      map(directoryContents => {
        this._currentCodeBase$.next(new InstrumentCodeBase(instrumentPath, this.mapDirectoryContents(directoryContents as any[])))
        return void 0
      }))
  }

  private mapDirectoryContents(items: any[], pathPrefix = ''): DirectoryItem[] {

    if (pathPrefix !== '')
      pathPrefix = pathPrefix + '/'

    return items.map(item => {

      const path = pathPrefix + item.name

      if (item.children !== null) {
        return new Directory(
          path,
          this.mapDirectoryContents(item.children))
      } else if (item.name.endsWith('.kmod')) {
        return new ModuleFile(path)
      } else if (item.name.endsWith('.kpatch')) {
        return new PatchFile(path);
      } else if (item.name.endsWith('.kinst')) {
        return new InstrumentFile(path);
      } else {
        return new ExternalFile(path);
      }
    })
  }

  public getFile(path: string): Observable<File | null> {
    return this._currentCodeBase$.pipe(
      filter(codeBase => codeBase !== null),
      map(codeBase => codeBase.content),
      map(directoryItems => this.findFileByPath(directoryItems, path)))
  }

  private findFileByPath(directoryItems: DirectoryItem[], path: string): File | null {
    for (const item of directoryItems) {
      if (item.directoryItemType === DirectoryItemType.file && item.path === path) {
        return item as unknown as File
      }
      if (item.directoryItemType === DirectoryItemType.directory && item.subDirectories!.length) {
        const found = this.findFileByPath(item.subDirectories!, path)
        if (found) return found
      }
    }
    return null
  }

  public getModuleCode = (path: string): Observable<string> =>
    path == 'src/AdsrEnvelope.kmod'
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
    '    @envelope: control(audioRate)\n' +
    '\n' +
    '\n' +
    '\n' +
    '  $transitions = @gate\n' +
    '    |> buffer(1, false)\n' +
    '    |$ last, current -> last != current\n' +
    '    |> _, current -> current\n' +
    '    |> transition -> transition ? Transitions.noteOn : Transitions.noteOff\n' +
    '\n' +
    '  @envelope = $transitions.toAudioRateControl()\n' +
    '    |=\n' +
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
    '    @frequency: @frequency(20Hz..20_000Hz) = 440Hz\n' +
    '    @detune: @frequency(-20Hz..20Hz) = 0Hz\n' +
    '    @phaseOffset: control = 0.0\n' +
    '    @amplitude: control = 1.0\n' +
    '\n' +
    '  outputs:\n' +
    '    ~output: audio\n' +
    '\n' +
    '  ~output = AudioRatePhase(frequency + detune)\n' +
    '    |> phase -> phase + phaseOffset\n' +
    '    |> phase -> sin(phase * 2 * PI)\n' +
    '    |> sineValue -> sineValue * amplitude\n')
}

