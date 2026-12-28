/* What a wall, a paper or a floor looks like as long as nobody has chosen. */
import type { WindowForm } from './looks.ts';
import { type Plan, parse, roomKey, sidesOf } from './plan.ts';

const PAPER_ORDER = ['sun', 'sky', 'rose', 'mint', 'stars', 'apple', 'cream'] as const;

/** The pattern of windows in an outer wall. */
export function windowsOf(plan: Plan, key: string): WindowForm {
  const chosen = plan.wish('window', key);
  if (chosen !== undefined) return chosen as WindowForm;
  const room = sidesOf(key).find((side) => plan.isRoom(...side));
  if (room && plan.isYard(...room)) return 'none';
  return parse(key).j ? 'one' : 'two';
}

/** The same, where a roof leans against the wall: only a porthole fits above it. */
export function windowsAbove(plan: Plan, key: string): WindowForm {
  const pattern = windowsOf(plan, key);
  return plan.context(key) === 'roof' && pattern !== 'none' ? 'round' : pattern;
}

export const paperOf = (plan: Plan, i: number, k: number, j: number) =>
  plan.wish('paper', roomKey(i, k, j)) ?? PAPER_ORDER[(i * 3 + k * 2 + j * 4) % PAPER_ORDER.length] ?? 'sun';
export const floorOf = (plan: Plan, i: number, k: number, j: number) =>
  plan.wish('floor', roomKey(i, k, j)) ?? (plan.isYard(i, k, j) ? 'grass' : 'boards');
