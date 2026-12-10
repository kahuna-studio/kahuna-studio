import { useState } from 'react';

const ZOOM_STEPS = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2];
const DEFAULT_STEP = ZOOM_STEPS.indexOf(1);

/** Zoom and grid state of the patch canvas. Per view, not part of the patch. */
export function usePatchViewport() {
  const [step, setStep] = useState(DEFAULT_STEP);
  const [grid, setGrid] = useState(false);

  return {
    zoom: ZOOM_STEPS[step],
    grid,
    zoomIn: () => setStep((current) => Math.min(current + 1, ZOOM_STEPS.length - 1)),
    zoomOut: () => setStep((current) => Math.max(current - 1, 0)),
    resetZoom: () => setStep(DEFAULT_STEP),
    toggleGrid: () => setGrid((current) => !current),
  };
}
