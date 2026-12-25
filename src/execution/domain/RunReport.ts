/* What the engine said about the current or the last run. */

export interface RunReport {
  /** The last lines of the engine's output, oldest first. */
  readonly output: readonly string[];
  /** Why the run could not start or ended on its own, else `null`. */
  readonly failure: string | null;
  /** Why the engine does not play the patch, else `null`. */
  readonly rejection: string | null;
}

export const EMPTY_REPORT: RunReport = { output: [], failure: null, rejection: null };

export const OUTPUT_LINES = 200;

export function withOutput(report: RunReport, line: string): RunReport {
  return { ...report, output: [...report.output, line].slice(-OUTPUT_LINES) };
}
