import { err, ok, type Result } from '../../shared/domain/Result';

/* Whether and what the engine is running. Only a loaded instrument can run; it is `starting`
   until the engine plays it. */

export interface ExecutionTarget {
  readonly name: string;
  readonly location: string;
}

export type Execution =
  | { readonly status: 'no-target' }
  | { readonly status: 'stopped'; readonly target: ExecutionTarget }
  | { readonly status: 'starting'; readonly target: ExecutionTarget }
  | { readonly status: 'running'; readonly target: ExecutionTarget };

export type StartingExecution = Extract<Execution, { status: 'starting' }>;
export type ActiveExecution = Extract<Execution, { status: 'starting' | 'running' }>;
export type StoppedExecution = Extract<Execution, { status: 'stopped' }>;

export type ExecutionError = 'no-target' | 'already-running' | 'not-running' | 'failed';

export const NO_TARGET: Execution = { status: 'no-target' };

export function withTarget(target: ExecutionTarget | null): Execution {
  return target ? { status: 'stopped', target } : NO_TARGET;
}

export function isActive(execution: Execution): execution is ActiveExecution {
  return execution.status === 'starting' || execution.status === 'running';
}

export function start(execution: Execution): Result<StartingExecution, ExecutionError> {
  if (execution.status === 'no-target') return err('no-target');
  if (isActive(execution)) return err('already-running');
  return ok({ status: 'starting', target: execution.target });
}

export function stop(execution: Execution): Result<StoppedExecution, ExecutionError> {
  if (!isActive(execution)) return err('not-running');
  return ok({ status: 'stopped', target: execution.target });
}
