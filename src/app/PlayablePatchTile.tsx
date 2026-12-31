import { PatchTile } from '../patching';
import type { ExecutionService } from '../execution';
import { useStore } from '../shared/presentation/useStore';

interface PlayablePatchTileProps {
  execution: ExecutionService;
  onKeepCopy: () => void;
}

/** The patch editor, with the running instrument to turn its parameters on. */
export function PlayablePatchTile({ execution, onKeepCopy }: PlayablePatchTileProps) {
  const { status } = useStore(execution.execution);
  const values = useStore(execution.turned);

  return (
    <PatchTile
      onKeepCopy={onKeepCopy}
      player={{ playing: status === 'running', values, turn: (id, value) => execution.turnParameter(id, value) }}
    />
  );
}
