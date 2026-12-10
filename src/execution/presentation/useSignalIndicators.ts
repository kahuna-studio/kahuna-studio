import { useEffect, useState } from 'react';
import { usePulse } from '../../shared/presentation/usePulse';
import type { SignalFrame } from '../application/AudioEngine';
import { useExecution } from './ExecutionContext';
import { cpuLabel, isClipping, meterView, type MeterView } from './SignalIndicatorsView';

export interface SignalIndicators {
  midiIn: boolean;
  midiOut: boolean;
  audioIn: MeterView;
  audioOut: MeterView;
  cpu: string;
}

const MIDI_HOLD_MS = 90;
const CLIP_HOLD_MS = 700;
const SILENCE: SignalFrame = { audioIn: 0, audioOut: 0, midiIn: false, midiOut: false, cpuLoad: 0 };

/** Turns engine frames into indicator state. Short events are held long enough to be seen. */
export function useSignalIndicators(): SignalIndicators {
  const execution = useExecution();
  const [frame, setFrame] = useState(SILENCE);
  const [midiIn, pulseMidiIn] = usePulse(MIDI_HOLD_MS);
  const [midiOut, pulseMidiOut] = usePulse(MIDI_HOLD_MS);
  const [clipIn, pulseClipIn] = usePulse(CLIP_HOLD_MS);
  const [clipOut, pulseClipOut] = usePulse(CLIP_HOLD_MS);

  useEffect(() => execution.onSignals((next) => {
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
    audioOut: meterView(frame.audioOut, clipOut),
    cpu: cpuLabel(frame.cpuLoad),
  };
}
