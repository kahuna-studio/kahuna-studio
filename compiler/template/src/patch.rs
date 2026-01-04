use crate::sine_osc_module::SineOscModule;
use crate::adsr_module::AdsrModule;
use crate::MidiState;
use crate::multiply_module::MultiplyModule;
use crate::reverb_module::ReverbModule;

pub struct Patch {
  
  // Module instances
  sine_osc_0: SineOscModule,
  adsr_envelope_0: AdsrModule,
  reverb_0: ReverbModule,
  multiply_0: MultiplyModule,
  multiply_1: MultiplyModule,

  // Module outputs
  sine_osc_0__output: Vec<f32>,
  adsr_envelope_0__envelope: Vec<f32>,
  reverb_0__output: Vec<f32>,
  multiply_0__output: Vec<f32>,
  multiply_1__output: Vec<f32>,
}

impl Patch {
  
  pub fn new(buffer_size: usize) -> Self {
    let sample_rate = 44100.0;
    
    Self {
      sine_osc_0: SineOscModule::new(buffer_size, sample_rate),
      adsr_envelope_0: AdsrModule::new(buffer_size, sample_rate),
      reverb_0: ReverbModule::new(buffer_size, sample_rate),
      multiply_0: MultiplyModule::new(buffer_size, sample_rate),
      multiply_1: MultiplyModule::new(buffer_size, sample_rate),
      
      sine_osc_0__output: vec![0.0; buffer_size],
      adsr_envelope_0__envelope: vec![0.0; buffer_size],
      reverb_0__output: vec![0.0; buffer_size],
      multiply_0__output: vec![0.0; buffer_size],
      multiply_1__output: vec![0.0; buffer_size],
    }
  }

  pub fn process(
    &mut self,
    midi_input: MidiState,
    audio_output: &mut [f32],
  ) {

    let buffer_size = audio_output.len();

    let frequency = convert_midi_state_to_frequency(&midi_input);
    self.sine_osc_0.process(
      frequency,
      &mut self.sine_osc_0__output[..buffer_size],
    );

    let gate = convert_midi_state_to_gate(&midi_input);
    self.adsr_envelope_0.process(
      gate,
      0.01, // attack
      0.2,  // decay
      0.8,  // sustain
      0.0,  // release
      &mut self.adsr_envelope_0__envelope[..buffer_size],
    );

    self.multiply_0.process(
      self.sine_osc_0__output.as_slice(),
      self.adsr_envelope_0__envelope.as_slice(),
      &mut self.multiply_0__output[..buffer_size],
    );

    let velocity = convert_midi_state_to_velocity(&midi_input);
    self.multiply_1.process(
      self.multiply_0__output.as_slice(),
      &velocity,
      &mut self.multiply_1__output[..buffer_size],
    );    
    
    self.reverb_0.process(
      self.multiply_1__output.as_slice(),
      44100 * 100,
      &mut self.reverb_0__output[..buffer_size],
    );

    for i in 0..buffer_size {
      audio_output[i] = self.reverb_0__output[i];
    }
  }
}

fn convert_midi_state_to_frequency(midi_state: &MidiState) -> f32 {
  midi_state.frequency
}

fn convert_midi_state_to_velocity(midi_state: &MidiState) -> f32 {
  midi_state.velocity
}

fn convert_midi_state_to_gate(midi_state: &MidiState) -> f32 {
  midi_state.gate
}
