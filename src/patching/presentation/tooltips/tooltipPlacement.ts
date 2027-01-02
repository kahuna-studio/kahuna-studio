/* Where a tooltip goes, in viewport coordinates. Pure functions. */

export type TooltipSide = 'left' | 'right';

interface Box {
  left: number;
  right: number;
  top: number;
  height: number;
}

interface Size {
  width: number;
  height: number;
}

const GAP = 10;
const MARGIN = 8;

/** Beside `anchor` and centred on it: on `side`, on the other one if it only fits there, always in view. */
export function placeTooltip(anchor: Box, tooltip: Size, viewport: Size, side: TooltipSide) {
  const beside = { left: anchor.left - GAP - tooltip.width, right: anchor.right + GAP };
  const fits = (left: number) => left >= MARGIN && left + tooltip.width <= viewport.width - MARGIN;
  const other = side === 'left' ? 'right' : 'left';
  const left = fits(beside[side]) || !fits(beside[other]) ? beside[side] : beside[other];

  return {
    left: clamp(left, viewport.width - tooltip.width),
    top: clamp(anchor.top + (anchor.height - tooltip.height) / 2, viewport.height - tooltip.height),
  };
}

function clamp(position: number, end: number): number {
  return Math.max(MARGIN, Math.min(position, end - MARGIN));
}
