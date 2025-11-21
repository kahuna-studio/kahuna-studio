import {InputPort} from '../model/InputPort'
import {OutputPort} from '../model/OutputPort'
import {ConnectionTokenizer} from './connections/ConnectionTokenizer'
import {ConnectionParser} from './connections/ConnectionParser'
import {PortType} from '../model/PortType'
import {StreamType} from '../model/StreamType'
import {ValueType} from '../model/ValueType'
import {PatchCodeParser} from './PatchCodeParser'

export class PatchCodeParserFactory {

  private readonly modulePortFactory: (moduleType: string) => { inputs: InputPort[], outputs: OutputPort[] } = (moduleType: string) => {

    switch (moduleType) {

      case 'MidiIn':
        return {
          inputs: [],
          outputs: [
            new OutputPort('out', new PortType(StreamType.event, ValueType.midiMessageArray))
          ]
        }

      case 'AudioOut':
        return {
          inputs: [
            new InputPort('in', new PortType(StreamType.continuous, ValueType.float, -1.0, 1.0))
          ],
          outputs: []
        }

      case 'AdsrEnv':
        return {
          inputs: [
            new InputPort('gate', new PortType(StreamType.control, ValueType.float, 0.0, 1.0)),
            new InputPort('a', new PortType(StreamType.control, ValueType.float, 0.0, 1.0)),
            new InputPort('d', new PortType(StreamType.control, ValueType.float, 0.0, 1.0)),
            new InputPort('s', new PortType(StreamType.control, ValueType.float, 0.0, 1.0)),
            new InputPort('r', new PortType(StreamType.control, ValueType.float, 0.0, 1.0))
          ],
          outputs: [
            new OutputPort('env', new PortType(StreamType.continuous, ValueType.float, 0.0, 1.0))
          ]
        }

      case 'SineOsc':
        return {
          inputs: [
            new InputPort('freq', new PortType(StreamType.control, ValueType.midiMessageArray))
          ],
          outputs: [
            new OutputPort('out', new PortType(StreamType.continuous, ValueType.float, -1.0, 1.0))
          ]
        }

      case 'Reverb':
        return {
          inputs: [
            new InputPort('in', new PortType(StreamType.continuous, ValueType.float, -1.0, 1.0))],
          outputs: [
            new OutputPort('out', new PortType(StreamType.continuous, ValueType.float, -1.0, 1.0))]
        }

      case 'Multiply':
        return {
          inputs: [
            new InputPort('in0', new PortType(StreamType.continuous, ValueType.float, -1.0, 1.0)),
            new InputPort('in1', new PortType(StreamType.continuous, ValueType.float, -1.0, 1.0))
          ],
          outputs: [
            new OutputPort('out', new PortType(StreamType.continuous, ValueType.float, -1.0, 1.0))
          ]
        }

      default:
        throw new Error('Module ' + moduleType + ' type not defined')
    }
  }

  public create(): PatchCodeParser {

    return new PatchCodeParser(
      new ConnectionTokenizer(),
      new ConnectionParser(),
      this.modulePortFactory)
  }
}
