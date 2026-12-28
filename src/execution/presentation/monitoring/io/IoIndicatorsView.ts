/* View model of the toolbar indicators: meter fill, colour tone and labels. Thresholds are
   a display decision; the engine only reports levels. */

export interface MeterView {
  /** 0–1, for the bar width. */
  fill: number;
  tone: 'ok' | 'warn' | 'clip';
}

const WARN_LEVEL = 0.75;
/** The level at the left end of the meter, in dB below full scale. */
const FLOOR_DB = -60;

export function meterView(level: number, clipping: boolean): MeterView {
  return {
    fill: meterFill(level),
    tone: clipping ? 'clip' : level >= WARN_LEVEL ? 'warn' : 'ok',
  };
}

export function isClipping(level: number): boolean {
  return level >= 1;
}

/* Linear in decibels, as loudness is heard: a linear bar would barely move for most signals. */
function meterFill(level: number): number {
  const decibels = 20 * Math.log10(Math.max(level, 0));
  return Math.min(Math.max(1 - decibels / FLOOR_DB, 0), 1);
}
