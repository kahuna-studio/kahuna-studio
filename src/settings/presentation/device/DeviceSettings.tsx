import { useEffect, useState } from 'react';
import { useStore } from '../../../shared/presentation/useStore';
import { NO_DEVICES, type DeviceLists } from '../../domain/Device';
import { useSettings } from '../SettingsContext';
import { DEVICE_CHOICES, deviceOptions, unavailableMessage, type DeviceChoice } from './deviceOptions';
import './DeviceSettings.css';

/** One select per audio and MIDI device kind. The selection is stored as soon as it changes. */
export function DeviceSettings() {
  const settings = useSettings();
  const selection = useStore(settings.devices);
  const { lists, refresh } = useDeviceLists();

  return (
    <section className="settings-section">
      <div className="device-title-row">
        <p className="section-title">AUDIO AND MIDI DEVICES</p>
        <button className="device-refresh" type="button" onClick={refresh}>Refresh</button>
      </div>
      <div className="device-grid">
        {DEVICE_CHOICES.map(choice => (
          <DeviceSelect
            key={choice.kind}
            choice={choice}
            lists={lists}
            selected={selection[choice.kind]}
            onSelect={name => settings.selectDevice(choice.kind, name)}
          />
        ))}
      </div>
    </section>
  );
}

interface DeviceSelectProps {
  choice: DeviceChoice;
  lists: DeviceLists | undefined;
  selected: string | null;
  onSelect: (name: string | null) => void;
}

function DeviceSelect({ choice, lists, selected, onSelect }: DeviceSelectProps) {
  // While the devices are loading, only the stored choice is shown, and no error is reported.
  const known = lists ?? NO_DEVICES;
  const options = deviceOptions(choice, known, selected);
  const message = lists ? unavailableMessage(choice, lists, selected) : null;
  const id = `device-${choice.kind}`;

  return (
    <div className="device-field">
      <label htmlFor={id}>{choice.title}</label>
      <select
        id={id}
        value={selected ?? ''}
        onChange={event => onSelect(event.target.value === '' ? null : event.target.value)}
      >
        {options.map(option => (
          <option key={option.value ?? ''} value={option.value ?? ''}>{option.label}</option>
        ))}
      </select>
      {message && <p className="device-error" role="alert">{message}</p>}
    </div>
  );
}

/** The connected devices, loaded when the tile opens and again on `refresh`. Undefined while loading. */
function useDeviceLists() {
  const settings = useSettings();
  const [lists, setLists] = useState<DeviceLists>();
  const [round, setRound] = useState(0);

  useEffect(() => {
    let current = true;
    void settings.listDevices().then(result => current && setLists(result));
    return () => {
      current = false;
    };
  }, [settings, round]);

  return { lists, refresh: () => setRound(value => value + 1) };
}
