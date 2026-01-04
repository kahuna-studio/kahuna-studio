pub struct MultiplyModule {
}

trait InputBuffer {
  fn get(&self, idx: usize) -> f32;
}

impl InputBuffer for &[f32] {
  fn get(&self, idx: usize) -> f32 {
    self[idx]
  }
}

impl InputBuffer for &f32 {
  fn get(&self, _idx: usize) -> f32 {
    **self
  }
}

impl MultiplyModule {

  pub(crate) fn new(buffer_size: usize, sample_rate: f32) -> MultiplyModule {
    Self {}
  }
  
  pub fn process<I0, I1>(&mut self, input_0: I0, input_1: I1, output: &mut [f32])
  where
    I0: InputBuffer,
    I1: InputBuffer,
  {
    let buffer_size = output.len();
    for i in 0..buffer_size {
      output[i] = input_0.get(i) * input_1.get(i);
    }
  }
}
