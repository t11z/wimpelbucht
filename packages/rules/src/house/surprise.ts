import { chance, pick } from '../chance.ts';
import { BORDERS, type Context, field, hut, N, OPEN, type Plan, WAY } from './plan.ts';

/** How often a border of each kind is not simply shut. */
const LOOSE: Record<Context, number> = {
  room: 0.5,
  above: 0.12,
  ground: 0.22,
  air: 0.3,
  roof: 0.35,
  terrace: 0.9,
  sky: 0.12,
};

/** Some house or other. The same number always gives the same one. */
export function surprise(seed: number): Plan {
  const roll = chance(seed);
  let plan = hut();
  const size = 3 + Math.floor(roll() * roll() * 11);
  while (plan.rooms().length < size) {
    const free: [number, number][] = [];
    for (let k = 0; k < N; k += 1)
      for (let i = 0; i < N; i += 1)
        if (plan.canAdd(i, k)) {
          free.push([i, k]);
          // Growing wide is twice as likely as growing high.
          if (!plan.high[field(i, k)]) free.push([i, k]);
        }
    const next = free.length ? plan.add(...pick(roll, free)) : null;
    if (!next) break;
    plan = next;
  }
  for (const key of BORDERS) {
    const context = plan.context(key);
    if (!context || roll() > LOOSE[context]) continue;
    plan = plan.with(key, pick(roll, [WAY, WAY, OPEN])) ?? plan;
  }
  return plan;
}
