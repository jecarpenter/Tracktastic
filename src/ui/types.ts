import type { Goal, ProgressContext } from '@/domain/model';

/** Saves a manual tick or number; a falsy value clears it. */
export type SetManual = (key: string, value: number | boolean) => void;

/** What most goal views take. */
export interface GoalViewProps {
  goal: Goal;
  ctx: ProgressContext;
  setManualValue: SetManual;
}
