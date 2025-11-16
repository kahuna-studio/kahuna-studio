import {PortType} from './PortType'

export abstract class Port {
  abstract id: string
  abstract type: PortType
}