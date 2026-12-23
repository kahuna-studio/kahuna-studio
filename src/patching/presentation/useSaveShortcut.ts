import { useEffect } from 'react';
import { useWorkbench } from '../../workbench';
import { isCommand } from '../../shared/presentation/keyboard';
import type { PatchService } from '../application/PatchService';

/** Ctrl + S (⌘ S on macOS) saves the loaded patch, from whichever tile is shown. */
export function useSaveShortcut(patching: PatchService) {
  const { notify } = useWorkbench();

  useEffect(() => {
    const save = async () => {
      try {
        const saved = await patching.save();
        if (saved.ok) notify.info(`Saved the patch of “${saved.value.name}”`);
        else if (saved.error === 'read-only') notify.error('Examples are read-only: use “Save as…” to edit a copy');
      } catch (error) {
        notify.error(error instanceof Error ? error.message : String(error));
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isCommand(event, 's')) return;
      event.preventDefault();
      if (!event.repeat) void save();
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [patching, notify]);
}
