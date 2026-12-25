import { describe, expect, it } from 'vitest';
import { EMPTY_REPORT, OUTPUT_LINES, withOutput } from '../../domain/RunReport';
import { buttonView, opensByItself, outputView } from './RunView';

const target = { name: 'Sine Pad', location: '/x/sine-pad' };

describe('run controls', () => {
  it('offers to cancel while starting', () => {
    expect(buttonView('starting').label).toBe('■ Cancel');
  });

  it('gives the failure as the problem', () => {
    const view = outputView({ status: 'stopped', target }, { ...EMPTY_REPORT, failure: 'cargo build failed' });

    expect(view).toEqual({ title: 'Could not run the instrument', problem: 'cargo build failed' });
  });

  it('says that a rejected patch is not played', () => {
    const view = outputView({ status: 'running', target }, { ...EMPTY_REPORT, rejection: 'no such unit' });

    expect(view).toEqual({ title: 'Running, but the patch is not played', problem: 'no such unit' });
  });

  it('keeps only the last lines of the output', () => {
    const report = Array.from({ length: OUTPUT_LINES + 1 }, (_, index) => `${index}`).reduce(withOutput, EMPTY_REPORT);

    expect(report.output).toHaveLength(OUTPUT_LINES);
    expect(report.output[0]).toBe('1');
  });

  it('opens the output by itself while building and for a failure, not for a rejected patch', () => {
    expect(opensByItself('starting', EMPTY_REPORT)).toBe(true);
    expect(opensByItself('stopped', { ...EMPTY_REPORT, failure: 'cargo build failed' })).toBe(true);
    expect(opensByItself('running', { ...EMPTY_REPORT, rejection: 'no such unit' })).toBe(false);
  });
});
