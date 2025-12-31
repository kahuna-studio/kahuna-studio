use crate::white_noise_module::WhiteNoiseModule;

pub struct Patch {
  white_noise: WhiteNoiseModule,
}

impl Patch {
  pub fn new(buffer_size: usize) -> Self {
    Self {
      white_noise: WhiteNoiseModule::new(buffer_size),
    }
  }

  pub fn process(&mut self, output: &mut [f32]) {
    let buffer_size = output.len();
    self.white_noise.process(buffer_size, output);
  }
}
