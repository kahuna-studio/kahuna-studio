import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type { PortInfo } from '../view/portInfo';
import { PortTooltip } from './PortTooltip';
import type { TooltipSide } from './tooltipPlacement';

export const TOOLTIP_DELAY_MS = 350;

/**
 * The tooltip of a port: `anchor` goes onto every element it belongs to, `element` is to be rendered
 * along with them. It opens beside the element under the pointer, on `side` if there is room.
 */
export function usePortTooltip(info: PortInfo, problem: string | undefined, side: TooltipSide) {
  const [target, setTarget] = useState<Element | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const hide = () => {
    window.clearTimeout(timer.current);
    setTarget(null);
  };
  const show = (event: PointerEvent) => {
    const element = event.currentTarget;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setTarget(element), TOOLTIP_DELAY_MS);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return {
    /* Pressing and scrolling drag, pan and zoom, which moves the port away from the tooltip. */
    anchor: { onPointerEnter: show, onPointerLeave: hide, onPointerDown: hide, onWheel: hide },
    element: target && createPortal(
      <PortTooltip info={info} problem={problem} target={target} side={side} />,
      document.body,
    ),
  };
}
