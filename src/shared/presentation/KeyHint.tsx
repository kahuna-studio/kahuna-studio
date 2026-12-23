import { Fragment } from 'react';
import { COMMAND_LABEL, MODIFIER_LABEL } from './keyboard';
import './KeyHint.css';

/** Renders a key combination such as "mod+k" or "mod+arrows" as keycaps. */
export function KeyHint({ keys }: { keys: string }) {
  const labels = keys.split('+').map(keyLabel);

  return (
    <span className="keys">
      {labels.map((label, index) => (
        <Fragment key={index}>
          {index > 0 && <i>+</i>}
          <kbd>{label}</kbd>
        </Fragment>
      ))}
    </span>
  );
}

function keyLabel(token: string): string {
  if (token === 'mod') return MODIFIER_LABEL;
  if (token === 'command') return COMMAND_LABEL;
  if (token === 'arrows') return '← ↑ → ↓';
  return token.toUpperCase();
}
