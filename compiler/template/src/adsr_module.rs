#[derive(Copy, Clone)]
enum AdsrState {
  Idle,
  Attack,
  Decay,
  Sustain,
  Release,
}

pub struct AdsrModule {
  __tmp1: Vec<f32>,
  state: AdsrState,
  level: f32,
  prev_gate: f32,
  sample_rate: f32,
}

impl AdsrModule {

  pub fn new(max_buffer_size: usize, sample_rate: f32) -> Self {
    Self {
      __tmp1: vec![0.0f32; max_buffer_size],
      state: AdsrState::Idle,
      level: 0.0,
      prev_gate: 0.0,
      sample_rate,
    }
  }

  pub fn process(
    &mut self,
    gate: f32,
    attack: f32,
    decay: f32,
    sustain: f32,
    release: f32,
    output: &mut [f32],
  ) {
    
    let buffer_size = output.len();

    let attack_step = if attack > 0.0 {
      1.0 / (attack * self.sample_rate)
    } else {
      1.0
    };

    let decay_step = if decay > 0.0 {
      (1.0 - sustain) / (decay * self.sample_rate)
    } else {
      1.0
    };

    let release_step = if release > 0.0 {
      1.0 / (release * self.sample_rate)
    } else {
      1.0
    };

    for i in 0..buffer_size {

      // gate edge detection
      if gate > 0.5 && self.prev_gate <= 0.5 {
        self.state = AdsrState::Attack;
      } else if gate <= 0.5 && self.prev_gate > 0.5 {
        self.state = AdsrState::Release;
      }

      match self.state {

        AdsrState::Idle => {
          self.level = 0.0;
        }

        AdsrState::Attack => {
          self.level += attack_step;
          if self.level >= 1.0 {
            self.level = 1.0;
            self.state = AdsrState::Decay;
          }
        }

        AdsrState::Decay => {
          self.level -= decay_step;
          if self.level <= sustain {
            self.level = sustain;
            self.state = AdsrState::Sustain;
          }
        }

        AdsrState::Sustain => {
          self.level = sustain;
        }

        AdsrState::Release => {
          self.level -= release_step;
          if self.level <= 0.0 {
            self.level = 0.0;
            self.state = AdsrState::Idle;
          }
        }
      }

      self.__tmp1[i] = self.level;
      self.prev_gate = gate;
    }

    output.copy_from_slice(&self.__tmp1[..buffer_size]);
  }
}
