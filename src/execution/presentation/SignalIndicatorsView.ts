/* View model of the toolbar indicators: meter fill, colour tone and labels. Thresholds are
   a display decision; the engine only reports levels. */

export interface MeterView {
  /** 0–1, for the bar width. */
  fill: number;
  tone: 'ok' | 'warn' | 'clip';
}

const WARN_LEVEL = 0.75;

export function meterView(level: number, clipping: boolean): MeterView {
  return {
    fill: Math.min(Math.max(level, 0), 1),
    tone: clipping ? 'clip' : level >= WARN_LEVEL ? 'warn' : 'ok',
  };
}

export function isClipping(level: number): boolean {
  return level >= 1;
}

export function cpuLabel(load: number): string {
  return `CPU ${Math.round(load * 100)}%`;
}
