import { useEffect, useState } from 'react';
import { usePulse } from '../../../../shared/presentation/usePulse';
import type { IoFrame } from '../../../application/AudioEngine';
import { useExecution } from '../../ExecutionContext';
import { isClipping, meterView, type MeterView } from './IoIndicatorsView';

export interface IoIndicators {
  midiIn: boolean;
  midiOut: boolean;
  audioIn: MeterView;
  audioOut: MeterView;
}

const MIDI_HOLD_MS = 90;
const CLIP_HOLD_MS = 700;
const SILENCE: IoFrame = { audioIn: 0, audioOut: 0, midiIn: false, midiOut: false };

/** Turns engine frames into indicator state. Short events are held long enough to be seen. */
export function useIoIndicators(): IoIndicators {
  const execution = useExecution();
  const [frame, setFrame] = useState(SILENCE);
  const [midiIn, pulseMidiIn] = usePulse(MIDI_HOLD_MS);
  const [midiOut, pulseMidiOut] = usePulse(MIDI_HOLD_MS);
  const [clipIn, pulseClipIn] = usePulse(CLIP_HOLD_MS);
  const [clipOut, pulseClipOut] = usePulse(CLIP_HOLD_MS);

  useEffect(() => execution.onIo((next) => {
    setFrame(next);
    if (next.midiIn) pulseMidiIn();
    if (next.midiOut) pulseMidiOut();
    if (isClipping(next.audioIn)) pulseClipIn();
    if (isClipping(next.audioOut)) pulseClipOut();
  }), [execution, pulseMidiIn, pulseMidiOut, pulseClipIn, pulseClipOut]);

  return {
    midiIn,
    midiOut,
    audioIn: meterView(frame.audioIn, clipIn),
    audioOut: meterView(frame.audioOut, clipOut)
  };
}
