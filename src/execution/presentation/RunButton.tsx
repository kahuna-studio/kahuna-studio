import { useStore } from '../../shared/presentation/useStore';
import { useExecution } from './ExecutionContext';
import './RunButton.css';

export function RunButton() {
  const execution = useExecution();
  const state = useStore(execution.execution);
  const running = state.status === 'running';

  return (
    <button
      className={`run ${running ? 'running' : ''}`}
      type="button"
      disabled={state.status === 'no-target'}
      title={state.status === 'no-target' ? 'Load an instrument to run it' : undefined}
      onClick={() => execution.toggle().catch((error: unknown) => console.error(error))}
    >
      {running ? '■ Stop' : '▶ Run'}
    </button>
  );
}
