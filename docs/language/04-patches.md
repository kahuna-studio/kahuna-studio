# Patches

Patches are defined with a visual editor. The editor creates a readable textual representation to be able to analyse
diffs and merge branches.

    patch MyPatch
    
      description: '....'
    
      modules:
        sineOsc0: SineOsc                                     # Creat an instance of the module
          frequencyShift -> "OSC 1 Shift"                     # Export a control of that instance with a different name
        sineOsc1: SineOsc
          frequencyShift = 5Hz -> "OSC 2 Shift"
        sineOsc2: SineOsc
          frequencyShift = 10Hz -> "OSC 3 Shift"
        adsrEnv0: AdsrEnv
          * -> ""                                             # Export all with their original name (no prefix)
          sustain = 1.0                                       # Set default value; export and name as defined by the previous line
        lfo0: Lfo
        reverb0: Reverb
          * -> "Reverb "                                      # Export all controls with name "Reverb " + their name defined in the module
        multiply0: Multiply
    
      patch:
        {midiIn} : poly                                       # poly starts polyphony, implicitely copying the following graph for each voice
          : freq[sineOsc0]out : in.0[multiply0]
          : freq[sineOsc1]out : in.1[multiply0]
          : freq[sineOsc2]out : in.2[multiply0]
          : gate[adsrEnv0]out : in.3[multiply0]
          : in[midiNoteOn0]velocity : in.4[multiply0]
          
        [lfo0]out
          : fm[sineOsc0]
          : fm[sineOsc1]
          : fm[sineOsc2]
      
        [multiply0]out : mix : in[reverb0]out : {audioOut}    # mix merges back the polyphony voices into one voice
    