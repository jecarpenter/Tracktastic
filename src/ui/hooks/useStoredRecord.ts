import { useCallback } from 'react';
import { useStoredState } from './useStoredState';

/** A saved key → value record where setting a falsy/null value removes the key. */
export function useStoredRecord<V>(key: string): [Record<string, V>, (k: string, v: V | null | undefined) => void] {
  const [record, setRecord] = useStoredState<Record<string, V>>(key, {});
  const setValue = useCallback((k: string, v: V | null | undefined) => {
    setRecord(prev => {
      const next = { ...prev };
      if (v == null || v === false || v === 0 || v === '') delete next[k];
      else next[k] = v;
      return next;
    });
  }, [setRecord]);
  return [record, setValue];
}
