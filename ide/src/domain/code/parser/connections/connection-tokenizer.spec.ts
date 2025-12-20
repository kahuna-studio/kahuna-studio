import {ConnectionTokenizer, Line, Token} from './connection-tokenizer'

describe('ConnectionTokenizer', () => {

  const tokenizer = new ConnectionTokenizer()

  it('When lines are empty Then not tokens are created', () => {

    // Given
    const lines = ['', '    ', '   # This is a comment  ', '     ']

    // When
    const result = tokenizer.tokenize(lines, 1000)

    // Then
    expect(result).toEqual([])
  })

  it('When module instance is defined Then a module instance token is created', () => {

    // Given
    const lines = ['    [myModuleInstance01]']

    // When
    const result = tokenizer.tokenize(lines, 1000)

    // Then
    expect(result).toEqual([
      {
        lineNumber: 1001,
        indentation: 0,
        tokens: [
          {
            lineNumber: 1001,
            position: 6,
            type: 'moduleInstance',
            identifier: 'myModuleInstance01'
          } as Token
        ]
      } as Line
    ])
  })

  it('When a complex patch code is defined Then it is tokenized properly', () => {

    // Given
    const lines = [
      '    [midiIn].out',
      '      : freq.[sineOsc0]',
      '        .out : in0.[multiply0]',
      '      : gate.[adsrEnv0].env : in0.[multiply0]',
      '    ',
      '    [multiply0].out',
      '      : in.[reverb0].out',
      '        : in.[audioOut]',
      ''
    ]

    // When
    const result = tokenizer.tokenize(lines, 1000)

    // Then
    expect(result).toEqual([
      {
        lineNumber: 1001,
        indentation: 0,
        tokens: [
          {
            lineNumber: 1001,
            position: 6,
            type: 'moduleInstance',
            identifier: 'midiIn'
          },
          {
            lineNumber: 1001,
            position: 14,
            type: 'outputPort',
            identifier: 'out'
          }
        ]
      },

      {
        lineNumber: 1002,
        indentation: 1,
        tokens: [
          {
            lineNumber: 1002,
            position: 7,
            type: 'connectOperator',
            identifier: null
          },
          {
            lineNumber: 1002,
            position: 9,
            type: 'inputPort',
            identifier: 'freq'
          },
          {
            lineNumber: 1002,
            position: 15,
            type: 'moduleInstance',
            identifier: 'sineOsc0'
          }
        ]
      },

      {
        lineNumber: 1003,
        indentation: 2,
        tokens: [
          {
            lineNumber: 1003,
            position: 10,
            type: 'outputPort',
            identifier: 'out'
          },
          {
            lineNumber: 1003,
            position: 14,
            type: 'connectOperator',
            identifier: null
          },
          {
            lineNumber: 1003,
            position: 16,
            type: 'inputPort',
            identifier: 'in0'
          },
          {
            lineNumber: 1003,
            position: 21,
            type: 'moduleInstance',
            identifier: 'multiply0'
          }
        ]
      },

      {
        lineNumber: 1004,
        indentation: 1,
        tokens: [
          {
            lineNumber: 1004,
            position: 7,
            type: 'connectOperator',
            identifier: null
          },
          {
            lineNumber: 1004,
            position: 9,
            type: 'inputPort',
            identifier: 'gate'
          },
          {
            lineNumber: 1004,
            position: 15,
            type: 'moduleInstance',
            identifier: 'adsrEnv0'
          },
          {
            lineNumber: 1004,
            position: 25,
            type: 'outputPort',
            identifier: 'env'
          },
          {
            lineNumber: 1004,
            position: 29,
            type: 'connectOperator',
            identifier: null
          },
          {
            lineNumber: 1004,
            position: 31,
            type: 'inputPort',
            identifier: 'in0'
          },
          {
            lineNumber: 1004,
            position: 36,
            type: 'moduleInstance',
            identifier: 'multiply0'
          }
        ]
      },

      {
        lineNumber: 1006,
        indentation: 0,
        tokens: [
          {
            lineNumber: 1006,
            position: 6,
            type: 'moduleInstance',
            identifier: 'multiply0'
          },
          {
            lineNumber: 1006,
            position: 17,
            type: 'outputPort',
            identifier: 'out'
          }
        ]
      },
      {
        lineNumber: 1007,
        indentation: 1,
        tokens: [
          {
            lineNumber: 1007,
            position: 7,
            type: 'connectOperator',
            identifier: null
          },
          {
            lineNumber: 1007,
            position: 9,
            type: 'inputPort',
            identifier: 'in'
          },
          {
            lineNumber: 1007,
            position: 13,
            type: 'moduleInstance',
            identifier: 'reverb0'
          },
          {
            lineNumber: 1007,
            position: 22,
            type: 'outputPort',
            identifier: 'out'
          }
        ]
      },
      {
        lineNumber: 1008,
        indentation: 2,
        tokens: [
          {
            lineNumber: 1008,
            position: 9,
            type: 'connectOperator',
            identifier: null
          },
          {
            lineNumber: 1008,
            position: 11,
            type: 'inputPort',
            identifier: 'in'
          },
          {
            lineNumber: 1008,
            position: 15,
            type: 'moduleInstance',
            identifier: 'audioOut'
          }
        ]
      }
    ])
  })
})
