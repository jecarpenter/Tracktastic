import { useEffect, useState, type DependencyList } from 'react';

/**
 * Runs an async load when the deps change and keeps { data, error }. Results of a load that a
 * newer one replaced are dropped.
 */
export function useLoad<T>(load: (() => Promise<T>) | null, deps: DependencyList): { data: T | null; error: string } {
  const [state, setState] = useState<{ data: T | null; error: string }>({ data: null, error: '' });
  useEffect(() => {
    if (!load) return;
    let live = true;
    load().then(
      data => live && setState({ data, error: '' }),
      (err: Error) => live && setState(s => ({ data: s.data, error: err.message })),
    );
    return () => { live = false; };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}
