import type { ReactNode } from 'react';
import './Toolbar.css';

export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <header className="toolbar">
      <div className="logo"><img src="/toolbar-logo.png" alt="KAHUNA STUDIO" /></div>
      <div className="spacer" />
      {children}
    </header>
  );
}
