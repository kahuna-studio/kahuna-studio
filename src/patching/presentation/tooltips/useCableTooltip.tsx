import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import type { WireView } from '../view/PatchView';
import { PortTooltip } from './PortTooltip';
import { TOOLTIP_DELAY_MS } from './usePortTooltip';

interface Hovered {
  wireId: string;
  x: number;
  y: number;
}

/**
 * The tooltip of the cables: `hover`, `hide` and the `element` to render. It opens where the pointer
 * rests on a cable and stays there until the pointer leaves it.
 */
export function useCableTooltip(wires: WireView[]) {
  const [shown, setShown] = useState<Hovered | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const hide = () => {
    window.clearTimeout(timer.current);
    setShown(null);
  };
  /* Not while a button is pressed, which draws a cable, pans or selects. */
  const hover = (event: MouseEvent, wireId: string) => {
    if (event.buttons !== 0 || shown?.wireId === wireId) return;

    const hovered = { wireId, x: event.clientX, y: event.clientY };
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShown(hovered), TOOLTIP_DELAY_MS);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const wire = shown && wires.find((candidate) => candidate.id === shown.wireId);

  return {
    hover,
    hide,
    element: wire && createPortal(
      <PortTooltip info={wire.info} problem={undefined} target={pointAt(shown)} side="right" />,
      document.body,
    ),
  };
}

function pointAt({ x, y }: Hovered) {
  return { getBoundingClientRect: () => new DOMRect(x, y, 0, 0) };
}
