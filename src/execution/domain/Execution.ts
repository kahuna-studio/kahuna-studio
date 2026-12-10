import { err, ok, type Result } from '../../shared/domain/Result';

/* Whether and what the engine is running. Only a loaded instrument can run. */

export interface ExecutionTarget {
  readonly name: string;
  readonly location: string;
}

export type Execution =
  | { readonly status: 'no-target' }
  | { readonly status: 'stopped'; readonly target: ExecutionTarget }
  | { readonly status: 'running'; readonly target: ExecutionTarget };

export type RunningExecution = Extract<Execution, { status: 'running' }>;
export type StoppedExecution = Extract<Execution, { status: 'stopped' }>;

export type ExecutionError = 'no-target' | 'already-running' | 'not-running';

export const NO_TARGET: Execution = { status: 'no-target' };

export function withTarget(target: ExecutionTarget | null): Execution {
  return target ? { status: 'stopped', target } : NO_TARGET;
}

export function start(execution: Execution): Result<RunningExecution, ExecutionError> {
  if (execution.status === 'no-target') return err('no-target');
  if (execution.status === 'running') return err('already-running');
  return ok({ status: 'running', target: execution.target });
}

export function stop(execution: Execution): Result<StoppedExecution, ExecutionError> {
  if (execution.status !== 'running') return err('not-running');
  return ok({ status: 'stopped', target: execution.target });
}
