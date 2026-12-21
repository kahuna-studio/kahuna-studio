import { useEffect, useState } from 'react';
import { useExecution } from '../../ExecutionContext';

/** The latest CPU load as a fraction, or `undefined` while none has been measured. */
export function useCpuLoad(): number | undefined {
  const execution = useExecution();
  const [load, setLoad] = useState<number>();

  useEffect(() => execution.onCpuLoad(setLoad), [execution]);

  return load;
}
