import { expect, it } from 'vitest';
import { N, Plan } from '../../src/index.ts';

const FIELDS = N * N;

/** Do these fields, one bit each, hang together? */
function isJoined(mask: number): boolean {
  let seen = mask & -mask;
  for (let before = 0; before !== seen; ) {
    before = seen;
    for (let f = 0; f < FIELDS; f += 1) {
      if (!((seen >> f) & 1)) continue;
      const near = [f % N ? f - 1 : f, f % N < N - 1 ? f + 1 : f, f - N, f + N];
      for (const n of near) if (n >= 0 && n < FIELDS && (mask >> n) & 1) seen |= 1 << n;
    }
  }
  return seen === mask;
}

// There are so few of them that nobody has to draw a sample: every body the lot has room for is built once.
it('makes a house of every body there is', { timeout: 120_000 }, () => {
  let [grounds, bodies] = [0, 0];
  const broken: string[] = [];
  for (let mask = 1; mask < 1 << FIELDS; mask += 1) {
    if (!isJoined(mask)) continue;
    grounds += 1;
    const fields = Array.from({ length: FIELDS }, (_, f) => f).filter((f) => (mask >> f) & 1);
    for (let n = 0; n < 3 ** fields.length; n += 1) {
      const plan = new Plan();
      let rest = n;
      for (const f of fields) {
        plan.high[f] = 1 + (rest % 3);
        rest = Math.floor(rest / 3);
      }
      bodies += 1;
      if (plan.settle().flaws().length) broken.push(plan.high.join(''));
    }
  }
  expect(broken).toEqual([]);
  expect([grounds, bodies]).toEqual([218, 199_260]);
});
