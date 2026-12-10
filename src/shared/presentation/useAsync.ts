import { useEffect, useState, type DependencyList } from 'react';

/** Loads a value asynchronously; undefined while loading or after a failure. */
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList): T | undefined {
  const [value, setValue] = useState<T>();

  useEffect(() => {
    let current = true;
    load().then(
      (result) => current && setValue(result),
      (error: unknown) => console.error(error),
    );
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return value;
}
