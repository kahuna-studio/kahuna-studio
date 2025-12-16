import {PortType} from './port-type'

export abstract class Port {
  abstract id: string
  abstract type: PortType
}
