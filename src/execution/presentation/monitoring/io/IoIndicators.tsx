import { useIoIndicators } from './useIoIndicators';
import type { MeterView } from './IoIndicatorsView';
import './IoIndicators.css';

/* Owns the engine frame subscription, so the frequent updates re-render only this component. */
export function IoIndicators() {
  const indicators = useIoIndicators();

  return (
    <div className="io">
      <MidiIndicator label="IN" active={indicators.midiIn} />
      <MidiIndicator label="OUT" active={indicators.midiOut} />
      <AudioMeter label="IN" meter={indicators.audioIn} />
      <AudioMeter label="OUT" meter={indicators.audioOut} />
    </div>
  );
}

function MidiIndicator({ label, active }: { label: string; active: boolean }) {
  return (
    <span className="io-item">
      <i className={`dot ${active ? 'on' : ''}`} />MIDI {label}
    </span>
  );
}

function AudioMeter({ label, meter }: { label: string; meter: MeterView }) {
  return (
    <span className="io-item">
      AUDIO {label}
      <span className="meter">
        <b className={meter.tone} style={{ width: `${meter.fill * 100}%` }} />
      </span>
    </span>
  );
}
