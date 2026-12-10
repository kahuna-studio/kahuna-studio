import { useCallback, useEffect, useRef, useState } from 'react';

/** A flag that turns on when triggered and off again `holdMs` after the last trigger. */
export function usePulse(holdMs: number): [boolean, () => void] {
  const [on, setOn] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const trigger = useCallback(() => {
    setOn(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setOn(false), holdMs);
  }, [holdMs]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  return [on, trigger];
}
