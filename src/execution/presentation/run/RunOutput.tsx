import { useLayoutEffect, useRef } from 'react';
import type { Execution } from '../../domain/Execution';
import type { RunReport } from '../../domain/RunReport';
import { outputView } from './RunView';

/** The panel below the toolbar: what the current or the last run has said. */
export function RunOutput({ execution, report }: { execution: Execution; report: RunReport }) {
  const log = useRef<HTMLPreElement>(null);
  const view = outputView(execution, report);

  // Follows the newest line.
  useLayoutEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [report.output]);

  return (
    <section className="toolbar-panel run-output" aria-label="Run output">
      <p className="run-output-title" role="status">{view.title}</p>
      {view.problem && <p className="run-output-problem">{view.problem}</p>}
      {report.output.length > 0 && <pre ref={log} tabIndex={0}>{report.output.join('\n')}</pre>}
    </section>
  );
}
