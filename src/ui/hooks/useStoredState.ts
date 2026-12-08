import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useServices } from '../services';

/** useState that is saved between visits under `key`, and picks up values synced from the account. */
export function useStoredState<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const { store } = useServices();
  const [value, setValue] = useState<T>(() => store.get(key, initial));
  const initialRef = useRef(initial);
  useEffect(() => { store.set(key, value); }, [store, key, value]);
  useEffect(() => store.subscribe(k => { if (k === key) setValue(store.get(key, initialRef.current)); }), [store, key]);
  return [value, setValue];
}
