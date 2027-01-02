import { describe, expect, it } from 'vitest';
import { placeTooltip } from './tooltipPlacement';

const TOOLTIP = { width: 200, height: 100 };
const VIEWPORT = { width: 800, height: 600 };
const anchorAt = (left: number, top: number) => ({ left, right: left + 10, top, height: 10 });

describe('placeTooltip', () => {
  it('centres it beside the anchor on the wanted side', () => {
    expect(placeTooltip(anchorAt(400, 300), TOOLTIP, VIEWPORT, 'left')).toEqual({ left: 190, top: 255 });
    expect(placeTooltip(anchorAt(400, 300), TOOLTIP, VIEWPORT, 'right')).toEqual({ left: 420, top: 255 });
  });

  it('takes the other side if there is no room on the wanted one', () => {
    expect(placeTooltip(anchorAt(50, 300), TOOLTIP, VIEWPORT, 'left').left).toBe(70);
    expect(placeTooltip(anchorAt(700, 300), TOOLTIP, VIEWPORT, 'right').left).toBe(490);
  });

  it('keeps it inside the viewport', () => {
    expect(placeTooltip(anchorAt(400, 0), TOOLTIP, VIEWPORT, 'left').top).toBe(8);
    expect(placeTooltip(anchorAt(400, 590), TOOLTIP, VIEWPORT, 'left').top).toBe(492);
  });
});
