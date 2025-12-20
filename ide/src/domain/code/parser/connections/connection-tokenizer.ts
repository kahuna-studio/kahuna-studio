import {Injectable} from '@angular/core'

@Injectable({
  providedIn: 'root'
})
export class ConnectionTokenizer {

  private baseIndentation = 4
  private spacesPerIndentation = 2

  public tokenize(lines: string[], lineOffset: number): Line[] {

    const result: Line[] = []

    let i = 0
    while (i < lines.length) {

      const line = lines[i]
      const lineNumber = lineOffset + 1 + i

      // Skip blank lines or lines that only contain a comment
      if (line.match(/^ *$/) || line.match(/^ *#/)) {
        i++
        continue
      }

      // Ensure the base indentation is kept
      const matches = line.match(/^( +)/)
      if (!matches || matches[1].length < this.baseIndentation) {
        throw new Error('Wrong indentation in line ' + lineNumber)
      }

      const indentation = (matches[1].length - this.baseIndentation) / this.spacesPerIndentation
      if (Math.floor(indentation) !== indentation) {
        throw new Error('Wrong indentation in line ' + lineNumber)
      }

      let l = line.trim()
      let position = this.baseIndentation + (indentation * this.spacesPerIndentation) + 1
      const tokens: Token[] = []

      while (l.length > 0) {

        const commentMatch = l.match(/^ *#/)
        if (commentMatch) {
          l = ''
          continue
        }

        const moduleInstanceMatch = l.match(/^\[([a-z][a-zA-Z0-9]*)]/)
        if (moduleInstanceMatch) {
          const moduleName = moduleInstanceMatch[1]
          tokens.push({lineNumber, position: position + 1, type: 'moduleInstance', identifier: moduleName})
          const consume = moduleName.length + 2
          l = l.substring(consume)
          position += consume
          continue
        }

        const inputPortMatch = l.match(/^([a-z][a-zA-Z0-9]*)\./)
        if (inputPortMatch) {
          const portName = inputPortMatch[1]
          tokens.push({lineNumber, position, type: 'inputPort', identifier: portName})
          const consume = portName.length + 1
          l = l.substring(consume)
          position += consume
          continue
        }

        const outputPortMatch = l.match(/^\.([a-z][a-zA-Z0-9]*)/)
        if (outputPortMatch) {
          const portName = outputPortMatch[1]
          tokens.push({lineNumber, position: position + 1, type: 'outputPort', identifier: portName})
          const consume = portName.length + 1
          l = l.substring(consume)
          position += consume
          continue
        }


        const [regEx, positionOffset] = tokens.length === 0
          ? [/^(: )/, 0]
          : [/^( : )/, 1]

        const connectionMatch = l.match(regEx)
        if (connectionMatch) {
          tokens.push({lineNumber, position: position + positionOffset, type: 'connectOperator', identifier: null})
          const consume = connectionMatch[1].length
          l = l.substring(consume)
          position += consume
          continue
        }

        throw new Error('Unexpected token ' + l + ' in line ' + lineNumber + ' at position ' + position)
      }

      result.push({lineNumber, indentation, tokens})
      i++
    }

    return result
  }
}

export interface Line {
  lineNumber: number
  indentation: number
  tokens: Token[]
}

export interface Token {
  lineNumber: number
  position: number
  type: 'inputPort' | 'outputPort' | 'moduleInstance' | 'connectOperator'
  identifier: string | null
}
