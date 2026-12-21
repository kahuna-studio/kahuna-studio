import { KeyHint } from '../../../shared/presentation/KeyHint';
import type { Notice } from './useStatus';
import './StatusBar.css';

export function StatusBar({ message, tone }: { message: string; tone: Notice['tone'] }) {
  return (
    <footer className="bottom">
      <span className={`status-msg ${tone}`} role="status">
        {message}
      </span>
      <div className="spacer" />
      <span className="hint">
        Press <KeyHint keys="mod+k" /> for shortcuts
      </span>
    </footer>
  );
}
