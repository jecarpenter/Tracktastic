import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { useServices } from '../services';

/** useState that is saved between visits under `key`. */
export function useStoredState<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const { store } = useServices();
  const [value, setValue] = useState<T>(() => store.get(key, initial));
  useEffect(() => { store.set(key, value); }, [store, key, value]);
  return [value, setValue];
}
