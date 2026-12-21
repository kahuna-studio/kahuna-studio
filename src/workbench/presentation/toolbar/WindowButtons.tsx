import { useEffect, useState } from 'react';
import type { WindowControls } from '../../application/WindowFrame';
import './WindowButtons.css';

/** Minimize, maximize/restore and close, for windows without a title bar (Windows and Linux). */
export function WindowButtons({ controls }: { controls: WindowControls }) {
  const [maximized, setMaximized] = useState(false);
  useEffect(() => controls.onMaximizedChange(setMaximized), [controls]);

  return (
    <div className="window-buttons">
      <WindowButton label="Minimize" icon="M0 5.5h10" onClick={() => controls.minimize()} />
      <WindowButton
        label={maximized ? 'Restore' : 'Maximize'}
        icon={maximized ? 'M.5 2.5h7v7h-7z M2.5 2.5v-2h7v7h-2' : 'M.5 .5h9v9h-9z'}
        onClick={() => controls.toggleMaximize()}
      />
      <WindowButton label="Close" className="close" icon="M0 0l10 10 M10 0L0 10" onClick={() => controls.close()} />
    </div>
  );
}

interface WindowButtonProps {
  label: string;
  /** SVG path within a 10 × 10 box. */
  icon: string;
  className?: string;
  onClick: () => Promise<void>;
}

function WindowButton({ label, icon, className, onClick }: WindowButtonProps) {
  return (
    <button
      className={className}
      type="button"
      aria-label={label}
      title={label}
      onClick={() => onClick().catch((error: unknown) => console.error(error))}
    >
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" aria-hidden="true">
        <path d={icon} />
      </svg>
    </button>
  );
}
