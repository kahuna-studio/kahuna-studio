import {AfterViewInit, Component, ElementRef, OnDestroy, ViewChild} from '@angular/core';
import {Patch} from '../../../visual-patch-editor/model/Patch'
import {ModuleInstance} from '../../../visual-patch-editor/model/ModuleInstance'
import {OutputPort} from '../../../visual-patch-editor/model/OutputPort'
import {PortType} from '../../../visual-patch-editor/model/PortType'
import {StreamType} from '../../../visual-patch-editor/model/StreamType'
import {ValueType} from '../../../visual-patch-editor/model/ValueType'
import {InputPort} from '../../../visual-patch-editor/model/InputPort'
import {Connection} from '../../../visual-patch-editor/model/Connection'
import {VisualPatchEditor} from '../../../visual-patch-editor/VisualPatchEditor'
import {combineLatest, ReplaySubject, Subject, takeUntil} from 'rxjs'
import {ActivatedRoute} from '@angular/router'

@Component({
  selector: 'kh-visual-patch-editor',
  standalone: true,
  imports: [
  ],
  templateUrl: './visual-patch-editor.component.html',
  styleUrls: ['./visual-patch-editor.component.scss']
})
export class VisualPatchEditorComponent implements AfterViewInit, OnDestroy
{
  @ViewChild('editor')
  public editorHtmlElement!: ElementRef
  
  private readonly patch$ = new ReplaySubject<Patch>(1)
  
  private readonly editor$ = new ReplaySubject<VisualPatchEditor>(1)
  
  private onDestroy$ = new Subject<void>()
  
  constructor(
    private route: ActivatedRoute) {
    
    this.patch$.next(this.createPatchModel())
    
    combineLatest([this.editor$, this.patch$])
      .pipe(takeUntil(this.onDestroy$))
      .subscribe(([editor, patch]) => {
        editor.loadPatch(patch)
      })
    
    this.route.paramMap.subscribe(params => {
      console.log('File ID:', params.get('fileId'));
    })
  }
  
  public ngAfterViewInit() {
    this.editor$.next(new VisualPatchEditor(this.editorHtmlElement.nativeElement));
  }
  
  public ngOnDestroy() {

    const subscription = this.editor$.subscribe(editor => editor.destroy())
    subscription.unsubscribe()
    
    this.onDestroy$.next()
    this.onDestroy$.complete()
  }
  
  private createPatchModel(): Patch {
    
    const midiIn = new ModuleInstance('midiIn', 'MIDI in', [], [
        new OutputPort("out", new PortType(StreamType.event, ValueType.midiMessageArray))
      ])
    
    const adsr = new ModuleInstance('adsr', 'ADSR', [
      new InputPort("gate", new PortType(StreamType.event, ValueType.midiMessageArray)) // Quick'n Dirty
    ], [
      new OutputPort("envelope", new PortType(StreamType.control, ValueType.float, 0.0, 1.0))
    ])
    
    const adsr2 = new ModuleInstance('adsr2', 'ADSR 2', [
      new InputPort("gate1", new PortType(StreamType.event, ValueType.midiMessageArray)), // Quick'n Dirty
      new InputPort("gate2", new PortType(StreamType.event, ValueType.midiMessageArray)), // Quick'n Dirty
      new InputPort("gate3", new PortType(StreamType.event, ValueType.midiMessageArray)), // Quick'n Dirty
      new InputPort("gate4", new PortType(StreamType.event, ValueType.midiMessageArray)) // Quick'n Dirty
    ], [
      new OutputPort("envelope1", new PortType(StreamType.control, ValueType.float, 0.0, 1.0)),
      new OutputPort("e2", new PortType(StreamType.control, ValueType.float, 0.0, 1.0)),
      new OutputPort("envelope3", new PortType(StreamType.control, ValueType.float, 0.0, 1.0))
    ])
    
    
    const moduleInstances = [
      midiIn,
      adsr,
      adsr2
    ]
    
    const connections = [
      new Connection(midiIn, 'out', adsr, 'gate')
    ]
    
    return new Patch(moduleInstances, connections)
  }
}
