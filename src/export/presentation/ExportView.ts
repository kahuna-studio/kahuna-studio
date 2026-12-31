import type { Export, ExportTarget } from '../domain/Export';

/* View model of the export tile. */

export const TARGET_LABELS: Readonly<Record<ExportTarget, string>> = {
  clap: 'CLAP plugin',
  vst3: 'VST3 plugin',
  standalone: 'Standalone application',
};

export function statusText({ status, targets }: Export): string {
  if (status === 'building') return 'Building… the first export of an instrument takes a few minutes';
  if (status === 'succeeded') return 'Exported';
  if (status === 'failed') return 'Could not export the instrument';
  if (status === 'cancelled') return 'Cancelled';
  return targets.length > 0 ? '' : 'Select at least one format';
}
