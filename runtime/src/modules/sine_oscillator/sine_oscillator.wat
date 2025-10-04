(module
  (import "env" "sin" (func $sin (param f32) (result f32)))
  (memory (export "memory") 1)

  (func (export "process")
    (param $buffer_size i32)
    (param $const_sample_rate_ptr i32)
    (param $input_frequency_ptr i32)
    (param $state_phase_ptr i32)
    (param $output_audio_out_ptr i32)

    (local $i i32)

    (local $sample_rate f32)
    (local $frequency f32)
    (local $phase f32)

    (local $step f32)
    (local $out_pos i32)
    (local $sample f32)

    ;; load parameters
    local.get $const_sample_rate_ptr
    i32.load
    f32.convert_i32_s
    local.set $sample_rate

    local.get $input_frequency_ptr
    f32.load
    local.set $frequency

    local.get $state_phase_ptr
    f32.load
    local.set $phase


    ;; step = (2π * freq) / sr
    f32.const 6.2831853
    local.get $frequency
    f32.mul
    local.get $sample_rate
    f32.div
    local.set $step

    ;; init loop
    i32.const 0
    local.set $i
    local.get $output_audio_out_ptr
    local.set $out_pos

    (loop $loop
      ;; sample = sin(phase)
      local.get $phase
      call $sin
      local.set $sample

      ;; store sample
      local.get $out_pos
      local.get $sample
      f32.store

      ;; increment phase
      local.get $phase
      local.get $step
      f32.add
      local.set $phase

      ;; wrap phase
      local.get $phase
      f32.const 6.2831853
      f32.gt
      if
        local.get $phase
        f32.const 6.2831853
        f32.sub
        local.set $phase
      end

      ;; increment
      local.get $out_pos
      i32.const 4
      i32.add
      local.set $out_pos

      local.get $i
      i32.const 1
      i32.add
      local.tee $i
      local.get $buffer_size
      i32.lt_s
      br_if $loop
    )

    ;; write back updated phase
    local.get $state_phase_ptr
    local.get $phase
    f32.store
  )
)
