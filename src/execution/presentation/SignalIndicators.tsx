import { useSignalIndicators } from './useSignalIndicators';
import type { MeterView } from './SignalIndicatorsView';
import './SignalIndicators.css';

/* Owns the signal subscription, so the frequent updates re-render only this component. */
export function SignalIndicators() {
  const indicators = useSignalIndicators();

  return (
    <div className="signals">
      <MidiIndicator label="IN" active={indicators.midiIn} />
      <MidiIndicator label="OUT" active={indicators.midiOut} />
      <AudioMeter label="IN" meter={indicators.audioIn} />
      <AudioMeter label="OUT" meter={indicators.audioOut} />
      <span>{indicators.cpu}</span>
    </div>
  );
}

function MidiIndicator({ label, active }: { label: string; active: boolean }) {
  return (
    <span className="signal">
      <i className={`dot ${active ? 'on' : ''}`} />MIDI {label}
    </span>
  );
}

function AudioMeter({ label, meter }: { label: string; meter: MeterView }) {
  return (
    <span className="signal">
      AUDIO {label}
      <span className="meter">
        <b className={meter.tone} style={{ width: `${meter.fill * 100}%` }} />
      </span>
    </span>
  );
}
