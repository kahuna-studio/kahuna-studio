
import {Line, Token} from './connection-tokenizer'
import {Connection} from '../../connection'
import {Injectable} from '@angular/core'

@Injectable({
  providedIn: 'root'
})
export class ConnectionParser {

  public parse(tokenLines: Line[]): Connection[] {

    const connections: Connection[] = []

    let lineIndex = 0

    const isFirstLine = () => lineIndex === 0
    const isLastLine = () => lineIndex === tokenLines.length - 1

    // Module and output port context of each indentation level
    const contexts: [Token | null, Token | null][] = []

    while (lineIndex < tokenLines.length) {

      const line = tokenLines[lineIndex]
      const prevLine = !isFirstLine()
        ? tokenLines[lineIndex - 1]
        : null

      if (!this.isIndentationValid(line.indentation, prevLine?.indentation ?? null)) {
        throw new Error('Invalid indentation in line ' + line.lineNumber)
      }

      let tokenIndex = 0

      const isFirstToken = () => tokenIndex === 0
      const isLastToken = () => tokenIndex === line.tokens.length - 1


      while (tokenIndex < line.tokens.length) {

        const token = line.tokens[tokenIndex]
        const prevToken = tokenIndex !== 0
          ? line.tokens[tokenIndex - 1]
          : null

        switch (token.type) {

          case 'moduleInstance':
            if (isFirstToken()) {
              if (line.indentation !== 0) {
                throw new Error('Only lines without extra indentation can start with a module declaration. Line ' + token.lineNumber + ', position: ' + token.position)
              }
            } else {
              if (prevToken!.type !== 'inputPort') {
                throw new Error('Invalid position for an module instance declaration. Line ' + token.lineNumber + ', position: ' + token.position)
              }

              // Create the connection

              // Source module is either 4 tokens to the left or it is stored as 1st element of the context of the indentation level one up.
              const sourceModule = line.tokens[tokenIndex - 4] || contexts[line.indentation - 1][0]

              // Output port is either 3 tokens to the left or it is stored as 2nd element of the context of the indentation level one up.
              const sourceModuleOutputPort = line.tokens[tokenIndex - 3] || contexts[line.indentation - 1][1]

              connections.push(new Connection(
                sourceModule!.identifier!,
                sourceModuleOutputPort!.identifier!,
                token.identifier!,
                prevToken!.identifier!))
            }

            break

          case 'outputPort':
            if (isFirstToken()) {
              if (line.indentation === 0) {
                throw new Error('Only lines with extra indentation can start with a output port declaration. Line ' + token.lineNumber + ', position: ' + token.position)
              }
            } else if (prevToken!.type !== 'moduleInstance') {
              throw new Error('Invalid position for an output port declaration. Line ' + token.lineNumber + ', position: ' + token.position)
            }
            if (isLastLine() && isLastToken()) {
              throw new Error('Patch cannot end with an output port declaration. Line ' + token.lineNumber + ', position: ' + token.position)
            }
            break

          case 'connectOperator':
            if (isFirstToken()) {
              if (isFirstLine()) {
                throw new Error('Patch cannot start with a connection operator. Line ' + token.lineNumber + ', position: ' + token.position)
              }
              if (line.indentation === 0) {
                throw new Error('Only lines with extra indentation can start with a connection operator. Line ' + token.lineNumber + ', position: ' + token.position)
              }
            }
            break

          case 'inputPort':
            if (isFirstToken()) {
              throw new Error('Line cannot start with an input port declaration. Line ' + token.lineNumber + ', position: ' + token.position)
            }
            if (prevToken!.type !== 'connectOperator') {
              throw new Error('Invalid position for an input port declaration. Line ' + token.lineNumber + ', position: ' + token.position)
            }
            if (isLastLine() && isLastToken()) {
              throw new Error('Patch cannot end with an input port declaration. Line ' + token.lineNumber + ', position: ' + token.position)
            }
            break
        }
        tokenIndex++
      }

      // If a line ends with a module instance, this module instance is set as the context for that indentation level.
      // If the last token is an output port, this output port is set as the context for that indentation level.
      const numTokens = line.tokens.length
      if (line.tokens[numTokens - 1].type === 'moduleInstance') {
        contexts[line.indentation] = [line.tokens[numTokens - 1], null]
      } else if (line.tokens[numTokens - 1].type === 'outputPort') {
        const moduleInstance = line.tokens[numTokens - 2] || contexts[line.indentation - 1][1]
        contexts[line.indentation] = [moduleInstance, line.tokens[numTokens - 1]]
      } else {
        contexts[line.indentation] = [null, null]
      }

      lineIndex++
    }

    return connections
  }

  private isIndentationValid(indentation: number, lastLineIndentation: number | null): boolean {
    if (lastLineIndentation === null) {
      if (indentation !== 0) {
        return false
      }
    } else if (indentation > lastLineIndentation + 1) {
      return false
    }
    return true
  }
}
