import { useEffect } from 'react';
import { isStudioShortcut } from '../../shared/presentation/keyboard';

export interface ExportShortcutHandlers {
  onTogglePanel: () => void;
  onClosePanel: () => void;
}

/** The keys of `exportCommands`, and Escape to close the panel. They work from every tile. */
export function useExportShortcuts(handlers: ExportShortcutHandlers) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') return handlers.onClosePanel();
      if (!isStudioShortcut(event, 'KeyE')) return;
      event.preventDefault();
      if (!event.repeat) handlers.onTogglePanel();
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [handlers]);
}
