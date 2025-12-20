# Patches

Patches are defined with a visual editor. The editor creates a readable textual representation to be able to analyse
diffs and merge branches.

    patch My_Patch
    
      modules:
        sine_osc_0: Sine_Osc                                    # Create an instance of the module
          frequency_shift -> "OSC 1 Shift"                      # Export a control of that instance with a different name
        sine_osc_1: Sine_Osc
          frequency_shift = 5Hz -> "OSC 2 Shift"
        sine_osc_2: Sine_Osc
          frequency_shift = 10Hz -> "OSC 3 Shift"
        adsr_env_0: Adsr_Env
          * -> ""                                               # Export all with their original name (no prefix)
          sustain = 1.0                                         # Set default value; export and name as defined by the previous line
        lfo_0: Lfo
        reverb_0: Reverb
          * -> "Reverb "                                        # Export all controls with name "Reverb " + their name defined in the module
        multiply_0: Multiply
    
      patch:
        {midi_in} : poly                                        # poly starts polyphony, implicitely copying the following graph for each voice
          : freq[sine_osc_0]out : in.0[multiply_0]
          : freq[sine_osc_1]out : in.1[multiply_0]
          : freq[sine_osc_2]out : in.2[multiply_0]
          : gate[adsr_env_0]out : in.3[multiply_0]
          : in[midi_note_on_0]velocity : in.4[multiply_0]
          
        [lfo_0]out
          : fm[sine_osc_0]
          : fm[sine_osc_1]
          : fm[sine_osc_2]
      
        [multiply_0]out : mix : in[reverb_0]out : {audio_out}   # mix merges back the polyphony voices into one voice
    