import { useEffect } from 'react';
import { useWorkbench } from '../../../workbench';
import { isCommand } from '../../../shared/presentation/keyboard';
import type { PatchService } from '../../application/PatchService';

/**
 * Ctrl + S (⌘ S on macOS), from whichever tile is shown: saves the loaded patch right away. An
 * example is not kept, so the user is asked for a copy.
 */
export function useSaveShortcut(patching: PatchService, onKeepCopy: () => void) {
  const { notify } = useWorkbench();

  useEffect(() => {
    const save = async () => {
      if (patching.loaded.get()?.example) return onKeepCopy();
      try {
        const saved = await patching.save();
        if (saved.ok) notify.info(`Saved the patch of “${saved.value.name}”`);
        else if (saved.error === 'changed-on-disk') notify.error('Not saved: the patch was changed on disk');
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
  }, [patching, notify, onKeepCopy]);
}
