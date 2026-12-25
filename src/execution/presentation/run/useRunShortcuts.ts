import { useEffect } from 'react';
import { isCommand } from '../../../shared/presentation/keyboard';

export interface RunShortcutHandlers {
  onToggleRun: () => void;
  onToggleOutput: () => void;
  onCloseOutput: () => void;
  onPlayDemo: () => void;
}

/** The keys of `runCommands`, and Escape to close the output. They work from every tile. */
export function useRunShortcuts(handlers: RunShortcutHandlers) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') return handlers.onCloseOutput();
      const handler = isCommand(event, 'enter') ? handlers.onToggleRun
        : isCommand(event, 'enter', { shift: true }) ? handlers.onToggleOutput
          : isCommand(event, 'd') ? handlers.onPlayDemo
            : null;
      if (!handler) return;
      event.preventDefault();
      if (!event.repeat) handler();
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [handlers]);
}
