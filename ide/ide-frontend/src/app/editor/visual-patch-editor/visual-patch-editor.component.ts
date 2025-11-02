import {AfterViewInit, Component, ElementRef, Injector, OnDestroy, ViewChild} from '@angular/core'
import {AngularArea2D, AngularPlugin, Presets} from 'rete-angular-plugin/20'
import {ClassicPreset, GetSchemes, NodeEditor} from "rete"
import {AreaExtensions, AreaPlugin} from "rete-area-plugin"
import {ConnectionPlugin, Presets as ConnectionPresets} from "rete-connection-plugin"
import {AutoArrangePlugin, Presets as ArrangePresets} from 'rete-auto-arrange-plugin'

class Node extends ClassicPreset.Node {
  width = 180
  height = 120
}
class Connection<N extends Node> extends ClassicPreset.Connection<N, N> {}

type Schemes = GetSchemes<Node, Connection<Node>>
type AreaExtra = AngularArea2D<Schemes>

@Component({
  selector: 'kh-visual-patch-editor',
  templateUrl: './visual-patch-editor.component.html',
  styleUrls: ['./visual-patch-editor.component.scss'],
  imports: []
})
export class VisualPatchEditorComponent implements AfterViewInit, OnDestroy {
  
  @ViewChild('editorContainer') editorContainer!: ElementRef
  
  private readonly editor = new NodeEditor<Schemes>()
  private readonly socket = new ClassicPreset.Socket("socket")
  private area!: AreaPlugin<Schemes, AreaExtra>
  
  
  constructor(private injector: Injector) {}
  
  async ngAfterViewInit() {
    this.area = await this.createEditor(this.editorContainer.nativeElement, this.injector)
  }
  
  ngOnDestroy() {
    this.area.destroy()
  }
  
  private async createEditor(container: HTMLElement, injector: Injector) {
    
    const area = new AreaPlugin<Schemes, AreaExtra>(container)
    const connection = new ConnectionPlugin<Schemes, AreaExtra>()
    const render = new AngularPlugin<Schemes, AreaExtra>({ injector })
    
    AreaExtensions.selectableNodes(area, AreaExtensions.selector(), {
      accumulating: AreaExtensions.accumulateOnCtrl()
    })
    
    render.addPreset(Presets.classic.setup())
    
    connection.addPreset(ConnectionPresets.classic.setup())
    
    this.editor.use(area)
    area.use(connection)
    area.use(render)
    
    AreaExtensions.simpleNodesOrder(area)
    
    const midiIn = await this.createNode("MIDI in", [], [''])
    const poly = await this.createNode('poly', [''], [''])
    const adsr = await this.createNode('ADSR Envelope', ['gate', 'a', 'd', 's', 'r'], [''])
    const osc = await this.createNode('OSC', ['waveform', 'frequency'], [''])
    const midiToGain = await this.createNode('MIDI to Gain', [''], [''])
    const mul = await this.createNode('*', ['0', '1', '2'], [''])
    const mix = await this.createNode('poly', [''], [''])
    const reverb = await this.createNode("Reverb", ['in', 'foo', 'bar'], ['out'])
    const audioOut = await this.createNode("AudioOut", ['0', '1'], [])
    
    await this.connect(midiIn, '', poly, '')
    await this.connect(poly, '', adsr, 'gate')
    await this.connect(adsr, '', mul, '0')
    await this.connect(poly, '', osc, 'frequency')
    await this.connect(osc, '', mul, '1')
    await this.connect(midiIn, '', midiToGain, '')
    await this.connect(midiToGain, '', mul, '2')
    await this.connect(mul, '', mix, '')
    await this.connect(mix, '', reverb, 'in')
    await this.connect(reverb, 'out', audioOut, '0')
    await this.connect(reverb, 'out', audioOut, '1')
    
    //await area.translate(b.id, { x: 320, y: 0 })
    
    const arrange = new AutoArrangePlugin<Schemes>()
    arrange.addPreset(ArrangePresets.classic.setup())
    area.use(arrange)
    await arrange.layout()
    
    AreaExtensions.zoomAt(area, this.editor.getNodes())
    
    return area
  }
  
  private async createNode(label: string, inputs: string[], outputs: string[]) {
    
    const node = new Node(label)
    
    inputs.forEach(label => {
      node.addInput(label, new ClassicPreset.Input(this.socket))
    })
    outputs.forEach(label => {
      node.addOutput(label, new ClassicPreset.Output(this.socket))
    })
    
    await this.editor.addNode(node)
    
    return node
  }
  
  private async connect(inputModule: Node, outputPort: keyof Node['outputs'], outputModule: Node, inputPort: keyof Node['inputs']) {
    await this.editor.addConnection(new Connection(inputModule, outputPort, outputModule, inputPort))
  }
}




