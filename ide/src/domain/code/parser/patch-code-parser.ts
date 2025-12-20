import {ConnectionTokenizer} from './connections/connection-tokenizer'
import {ConnectionParser} from './connections/connection-parser'
import {Patch} from '../patch'
import {ModuleInstance} from '../module-instance'
import {Module} from '../module'
import {ModulePortFactory} from './module-port-factory'
import {Injectable} from '@angular/core'

@Injectable({
  providedIn: 'root'
})
export class PatchCodeParser {

  constructor(
    private readonly connectionTokenizer: ConnectionTokenizer,
    private readonly connectionParser: ConnectionParser,
    private readonly modulePortFactory: ModulePortFactory) {
  }

  public parse(code: string): Patch {

    const lines = code
      .split(/\n/)

    if (!lines[0].startsWith('patch ')) throw new Error('Patch must start with \'patch <name>\'')

    const sections = ['modules', 'patch']
    const sectionLines = new Map<'modules' | 'patch', string[]>()
    const sectionLineNumbers = new Map<'modules' | 'patch', number>()

    let section: 'modules' | 'patch' | null = null
    let lineIndex = 0
    while (lineIndex < lines.length) {

      const line = lines[lineIndex].trimEnd()

      let isSectionLine = false
      sections.forEach(s => {

        if (line === '  ' + s + ':') {
          section = s as 'modules' | 'patch'
          sectionLines.set(section, [])
          sectionLineNumbers.set(section, lineIndex + 1)
          isSectionLine = true
        }
      })

      if (section && !isSectionLine) {
        sectionLines.get(section!)?.push(line)
      }

      lineIndex++
    }

    const moduleLines = sectionLines.get('modules')!
    const moduleInstances = moduleLines
      .filter(line => line.trim() !== '')
      .map(line => {

        if (!line.match(/^ {4}[a-z][a-zA-Z0-9]*: [A-Z][a-zA-Z0-9]*$/)) { // @todo: Allow comments
          throw new Error('Invalid module line "' + line + '"')
        }
        const [id, type] = line.split(':').map(x => x.trim())
        const ports = this.modulePortFactory.getPorts(type)
        const module = new Module(type, ports.inputs, ports.outputs)
        return new ModuleInstance(id, module)
    })

    const connectionTokens = this.connectionTokenizer.tokenize(
      sectionLines.get('patch')!,
      sectionLineNumbers.get('patch')!)

    const connections = this.connectionParser.parse(connectionTokens)

    return new Patch(moduleInstances, connections)
  }
}
