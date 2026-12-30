/* What a wall, a paper or a floor looks like as long as nobody has chosen. */
import { parse, roomKey, sidesOf } from './plan.js';

const PAPER_ORDER = ['sonne', 'himmel', 'rosa', 'mint', 'sterne', 'apfel', 'creme'];

/** The pattern of windows in an outer wall. */
export function windowsOf(plan, key) {
  const chosen = plan.wish('fenster', key);
  if (chosen) return chosen;
  const room = sidesOf(key).find((side) => plan.isRoom(...side));
  if (room && plan.isYard(...room)) return 'keins';
  return parse(key).j ? 'eins' : 'zwei';
}
export const paperOf = (plan, i, k, j) =>
  plan.wish('tapete', roomKey(i, k, j)) ?? PAPER_ORDER[(i * 3 + k * 2 + j * 4) % PAPER_ORDER.length];
export const floorOf = (plan, i, k, j) =>
  plan.wish('boden', roomKey(i, k, j)) ?? (plan.isYard(i, k, j) ? 'gras' : 'dielen');
