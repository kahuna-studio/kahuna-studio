import { cpuLabel } from './CpuIndicatorView';
import { useCpuLoad } from './useCpuLoad';
import './CpuIndicator.css';

/* Owns the CPU subscription, so the updates re-render only this component. */
export function CpuIndicator() {
  const load = useCpuLoad();

  return <span className="cpu">CPU<span className="value">{cpuLabel(load)}</span></span>;
}
