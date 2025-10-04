(module
  (import "env" "sin" (func $sin (param f32) (result f32)))
  (memory (export "memory") 1)

  ;; function signature:
  ;; process(buf_len: i32, freq_ptr: i32, phase_ptr: i32, sr_ptr: i32, out_ptr: i32)
  (func (export "process")
    (param $buf_len i32)
    (param $freq_ptr i32)
    (param $phase_ptr i32)
    (param $sr_ptr i32)
    (param $out_ptr i32)

    (local $i i32)
    (local $freq f32)
    (local $phase f32)
    (local $sr f32)
    (local $step f32)
    (local $out_pos i32)
    (local $sample f32)

    ;; load parameters
    local.get $freq_ptr
    f32.load
    local.set $freq

    local.get $phase_ptr
    f32.load
    local.set $phase

    local.get $sr_ptr
    f32.load
    local.set $sr

    ;; step = (2π * freq) / sr
    f32.const 6.2831853
    local.get $freq
    f32.mul
    local.get $sr
    f32.div
    local.set $step

    ;; init loop
    i32.const 0
    local.set $i
    local.get $out_ptr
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
      local.get $buf_len
      i32.lt_s
      br_if $loop
    )

    ;; write back updated phase
    local.get $phase_ptr
    local.get $phase
    f32.store
  )
)
