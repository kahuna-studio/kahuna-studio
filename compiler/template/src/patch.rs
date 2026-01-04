use crate::sine_wave_module::SineWaveModule;
use crate::adsr_module::AdsrModule;
use crate::reverb_module::ReverbModule;

pub struct Patch {
  sine: SineWaveModule,
  adsr: AdsrModule,
  reverb: ReverbModule,
  tmp_env: Vec<f32>,
}

impl Patch {
  pub fn new(buffer_size: usize) -> Self {
    Self {
      sine: SineWaveModule::new(buffer_size, 44100.0),
      adsr: AdsrModule::new(buffer_size, 44100.0),
      reverb: ReverbModule::new(buffer_size, 44100.0),
      tmp_env: vec![0.0; buffer_size],
    }
  }

  pub fn process(
    &mut self,
    gate: f32,
    frequency: f32,
    velocity: f32,
    output: &mut [f32],
  ) {

    let buffer_size = output.len();

    self.sine.process(buffer_size, frequency, output);

    self.adsr.process(
      gate,
      0.01, // attack
      0.2,  // decay
      0.8,  // sustain
      0.0,  // release
      &mut self.tmp_env,
    );

    for i in 0..buffer_size {
      output[i] *= self.tmp_env[i];
    }
    
    for i in 0..buffer_size {
      output[i] *= velocity;
    }
    
    let input_copy = output.to_vec();
    self.reverb.process(
      input_copy.as_slice(), 
      output,
    44100 * 10, // reverb length in samples (2 seconds)
    );
  }
}
