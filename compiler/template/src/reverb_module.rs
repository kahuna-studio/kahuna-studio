pub struct ReverbModule {
  delay_buffer: Vec<f32>,
  delay_index: usize,
  feedback: f32,
}

impl ReverbModule {
  
  pub fn new(max_buffer_size: usize, sample_rate: f32) -> Self {
    Self {
      delay_buffer: vec![0.0f32; (sample_rate as usize).min(max_buffer_size * 10)],
      delay_index: 0,
      feedback: 0.5,
    }
  }
  
  pub fn process(&mut self, input: &[f32], length: usize, output: &mut [f32]) {
    
    let buffer_size = output.len();

    let max_delay = self.delay_buffer.len();
    let use_len = length.min(max_delay);
    if use_len == 0 {
      // no reverb: copy available input samples, zero the rest
      output.copy_from_slice(&input);
      return;
    }

    self.delay_index %= use_len;

    for i in 0..buffer_size {
      
      let idx = self.delay_index;
      let delayed = self.delay_buffer[idx];
      let input_sample = input[i];

      let result = input_sample + delayed;
      output[i] = result;

      self.delay_buffer[idx] = input_sample + delayed * self.feedback;

      self.delay_index += 1;
      if self.delay_index >= use_len {
        self.delay_index = 0;
      }
    }
  }
}