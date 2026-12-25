import type { Execution } from '../../domain/Execution';
import type { RunReport } from '../../domain/RunReport';

/* View model of the run controls. */

export interface RunButtonView {
  label: string;
  title: string;
}

export interface OutputView {
  title: string;
  /** Why it failed or why the patch is not played. */
  problem: string | null;
}

export function buttonView(status: Execution['status']): RunButtonView {
  if (status === 'starting') return { label: '■ Cancel', title: 'Cancel the start of the instrument' };
  if (status === 'running') return { label: '■ Stop', title: 'Stop the instrument' };
  return { label: '▶ Run', title: 'Run the instrument' };
}

export function outputView(execution: Execution, report: RunReport): OutputView {
  const problem = report.failure ?? report.rejection;
  return { title: titleOf(execution.status, report), problem };
}

/** The output opens by itself only for what keeps the instrument from playing at all. */
export function opensByItself(status: Execution['status'], report: RunReport): boolean {
  return status === 'starting' || report.failure !== null;
}

function titleOf(status: Execution['status'], report: RunReport): string {
  if (report.failure !== null) return 'Could not run the instrument';
  if (status === 'starting') return 'Building… the first build of an instrument takes a few minutes';
  if (status === 'running') return report.rejection === null ? 'Running' : 'Running, but the patch is not played';
  return 'Stopped';
}
