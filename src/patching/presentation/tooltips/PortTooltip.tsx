import { useLayoutEffect, useRef } from 'react';
import type { PortInfo } from '../view/portInfo';
import { placeTooltip, type TooltipSide } from './tooltipPlacement';
import './PortTooltip.css';

interface PortTooltipProps {
  info: PortInfo;
  problem: string | undefined;
  /** What the tooltip is placed beside. */
  target: Pick<Element, 'getBoundingClientRect'>;
  side: TooltipSide;
}

export function PortTooltip({ info, problem, target, side }: PortTooltipProps) {
  const ref = useRef<HTMLDivElement>(null);

  /* Placed before it is painted, as its size is only known once it is rendered. */
  useLayoutEffect(() => {
    const tooltip = ref.current!;
    const { left, top } = placeTooltip(
      target.getBoundingClientRect(),
      { width: tooltip.offsetWidth, height: tooltip.offsetHeight },
      { width: window.innerWidth, height: window.innerHeight },
      side,
    );
    Object.assign(tooltip.style, { left: `${left}px`, top: `${top}px` });
  });

  return (
    <div ref={ref} className="port-tooltip" role="tooltip">
      <strong>{info.name}</strong>
      {problem && <p className="problem">{problem}</p>}
      {info.note && <p>{info.note}</p>}
      {info.facts.length > 0 && (
        <dl>
          {info.facts.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
