use std::f32::consts::TAU;

pub struct SineOscModule {
  __tmp1: Vec<f32>,
  phase: f32,
  sample_rate: f32,
}

impl SineOscModule {

  pub fn new(max_buffer_size: usize, sample_rate: f32) -> Self {
    Self {
      __tmp1: vec![0.0f32; max_buffer_size],
      phase: 0.0,
      sample_rate,
    }
  }

  pub fn process(&mut self, frequency: f32, output: &mut [f32]) {

    let buffer_size = output.len();
    
    let phase_increment = frequency * TAU / self.sample_rate;

    for i in 0..buffer_size {
      self.__tmp1[i] = self.phase.sin();
      self.phase += phase_increment;

      if self.phase >= TAU {
        self.phase -= TAU;
      }
    }

    output.copy_from_slice(&self.__tmp1[..buffer_size]);
  }
}
