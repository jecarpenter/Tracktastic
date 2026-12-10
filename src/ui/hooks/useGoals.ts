import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BitNames, Defs, TrackedEntry } from '@/domain/model';
import { DEFAULT_TRACKED, isActive } from '@/domain/goals';
import { neededAchievementIds, trackedGoals } from '@/application/goals';
import { useServices } from '../services';
import { useStoredState } from './useStoredState';

/**
 * The player's goals and the achievement definitions they need. Definitions load as goals are
 * added; dependency discovery may ask for more, so `loading` stays true until it settles.
 */
export function useGoals() {
  const services = useServices();
  const [tracked, setTracked] = useStoredState<TrackedEntry[]>('tracked', DEFAULT_TRACKED);
  const [defs, setDefs] = useState<Defs>({});
  const [bitNames, setBitNames] = useState<BitNames>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const allGoals = useMemo(() => trackedGoals(tracked, defs, bitNames), [tracked, defs, bitNames]);
  const goals = useMemo(() => allGoals.filter(isActive), [allGoals]);
  // Newest first, so the latest win sits at the top of the Completed page
  const completed = useMemo(() => allGoals.filter(g => g.completedAt)
    .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!)), [allGoals]);
  const achievementIds = useMemo(() => neededAchievementIds(allGoals), [allGoals]);
  const idsKey = achievementIds.join(',');

  const requested = useRef(new Set<number>());
  const inFlight = useRef(0);
  useEffect(() => {
    const missing = achievementIds.filter(id => !requested.current.has(id));
    if (!missing.length) return;
    missing.forEach(id => requested.current.add(id));
    setLoading(true);
    inFlight.current++;
    services.loadDefinitions(missing)
      .then(r => {
        setDefs(d => ({ ...d, ...r.defs }));
        setBitNames(b => ({ ...b, ...r.bitNames }));
        setError('');
      })
      .catch((err: Error) => { missing.forEach(id => requested.current.delete(id)); setError(err.message); })
      .finally(() => { inFlight.current--; setLoading(inFlight.current > 0); });
  }, [idsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const addGoal = useCallback((entry: TrackedEntry) => {
    setTracked(t => (t.some(x => x.id === entry.id) ? t : [...t, entry]));
  }, [setTracked]);

  const setPaused = useCallback((id: string, paused: boolean) => {
    setTracked(t => t.map(x => (x.id === id ? { ...x, paused } : x)));
  }, [setTracked]);

  /** Sets the plan step the player is working on next, or clears it (undefined) to follow the suggestion. */
  const setFocus = useCallback((id: string, key: string | undefined) => {
    setTracked(t => t.map(x => {
      if (x.id !== id) return x;
      const { focus: _old, ...rest } = x;
      return (key ? { ...rest, focus: key } : rest) as TrackedEntry;
    }));
  }, [setTracked]);

  /** Marks a goal complete (now) or, with false, puts it back among the tracked goals. */
  const setCompleted = useCallback((id: string, done: boolean) => {
    setTracked(t => t.map(x => {
      if (x.id !== id) return x;
      const { completedAt: _drop, ...rest } = x;
      return done ? { ...rest, completedAt: new Date().toISOString(), paused: false } : rest;
    }) as TrackedEntry[]);
  }, [setTracked]);

  /** Replaces a stored goal you made with a new version, keeping where it sits and whether it's paused or done. */
  const updateGoal = useCallback((entry: TrackedEntry) => {
    setTracked(t => t.map(x => (x.id === entry.id
      ? { ...entry, ...(x.paused && { paused: x.paused }), ...(x.completedAt && { completedAt: x.completedAt }), ...(x.focus && { focus: x.focus }) } as TrackedEntry
      : x)));
  }, [setTracked]);

  /** Renames a goal you made; a blank name is ignored. */
  const renameGoal = useCallback((id: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setTracked(t => t.map(x => (x.id === id && x.type === 'custom' ? { ...x, name: clean } : x)));
  }, [setTracked]);

  /** Removes a goal and returns a function that puts it back where it was. */
  const removeGoal = useCallback((id: string) => {
    const index = tracked.findIndex(t => t.id === id);
    const entry = tracked[index];
    setTracked(t => t.filter(x => x.id !== id));
    return () => setTracked(t => { const next = [...t]; next.splice(index, 0, entry); return next; });
  }, [tracked, setTracked]);

  return {
    allGoals, goals, completed, defs, bitNames, achievementIds, idsKey, loading, error,
    /** True while any definition load is running; read during effects to wait for it. */
    busy: () => inFlight.current > 0,
    addGoal, setPaused, setCompleted, removeGoal, updateGoal, renameGoal, setFocus,
  };
}
