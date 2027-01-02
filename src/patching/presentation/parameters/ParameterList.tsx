import type { Parameter, PortReference } from '../../domain/Patch';
import type { ParameterPlayer } from './ParameterPlayer';
import { knobOf, positionOf, valueAt, valueText } from './parameterValues';
import type { ParameterSlot } from '../view/PatchView';
import './Parameters.css';

const KNOB_STEP = 0.001;

interface ParameterListProps {
  /** In the order a host lists them. */
  parameters: readonly Parameter[];
  /** The ports of the drawn patch, by `node.port`. */
  slots: ReadonlyMap<PortReference, ParameterSlot>;
  player: ParameterPlayer;
  /** `null` if parameters can't be changed. */
  editing: { edit: (port: PortReference) => void; remove: (port: PortReference) => void } | null;
}

/** The parameters of the patch, to turn them while the instrument plays. */
export function ParameterList({ parameters, slots, player, editing }: ParameterListProps) {
  if (parameters.length === 0) return null;

  return (
    <details className="patch-parameters" open>
      <summary>{parameters.length === 1 ? '1 PARAMETER' : `${parameters.length} PARAMETERS`}</summary>
      <ul>
        {parameters.map(parameter => {
          const slot = slots.get(parameter.port);
          return (
            <li key={parameter.id}>
              {editing && slot ? (
                <button type="button" className="parameter-name" title={parameter.port} onClick={() => editing.edit(parameter.port)}>
                  {parameter.name}
                </button>
              ) : <span className="parameter-name" title={parameter.port}>{parameter.name}</span>}
              {slot
                ? <ParameterControl parameter={parameter} slot={slot} player={player} />
                : editing && <button type="button" onClick={() => editing.remove(parameter.port)}>Remove</button>}
            </li>
          );
        })}
      </ul>
      {!player.playing && <p>Run the instrument to turn them.</p>}
    </details>
  );
}

interface ParameterControlProps {
  parameter: Parameter;
  slot: ParameterSlot;
  player: ParameterPlayer;
}

/* Turning changes what is heard, not the patch: the arrow goes back to the start value. */
function ParameterControl({ parameter: { id, name, unit }, slot, player }: ParameterControlProps) {
  const { start } = slot;
  const value = player.values[id] ?? start;
  const knob = knobOf(slot);
  const isTurned = value !== start;

  return (
    <>
      {slot.type === 'boolean' && (
        <input
          type="checkbox"
          aria-label={name}
          checked={value === true}
          disabled={!player.playing}
          onChange={event => player.turn(id, event.target.checked)}
        />
      )}
      {knob && (
        <input
          type="range"
          aria-label={name}
          min={0}
          max={1}
          step={KNOB_STEP}
          value={typeof value === 'number' ? positionOf(knob, value) : 0}
          disabled={!player.playing}
          onChange={event => player.turn(id, valueAt(knob, Number(event.target.value)))}
        />
      )}
      <span className="parameter-value">{valueText(value, unit)}</span>
      <button
        type="button"
        className="parameter-reset"
        aria-label={`Reset ${name}`}
        title="Back to the start value"
        disabled={!isTurned || start === undefined}
        onClick={() => start !== undefined && player.turn(id, start)}
      >
        ↺
      </button>
    </>
  );
}
