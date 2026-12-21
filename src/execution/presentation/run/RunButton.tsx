import { useStore } from '../../../shared/presentation/useStore';
import { useExecution } from '../ExecutionContext';
import './RunButton.css';

export function RunButton() {
  const execution = useExecution();
  const state = useStore(execution.execution);
  const running = state.status === 'running';

  // Always disabled for now: the compiler and the audio engine are not connected yet.
  // Enable it again with `disabled={state.status === 'no-target'}`.
  return (
    <button
      className={`run ${running ? 'running' : ''}`}
      type="button"
      disabled
      title="Running instruments is not available yet"
      onClick={() => execution.toggle().catch((error: unknown) => console.error(error))}
    >
      {running ? '■ Stop' : '▶ Run'}
    </button>
  );
}
