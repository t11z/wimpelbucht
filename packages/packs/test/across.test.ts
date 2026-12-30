import { describe, expect, it } from 'vitest';
import { checkAcross } from '../src/across.ts';
import {
  type Bar,
  CLOSE,
  check,
  goalOver,
  isBehind,
  leapFrom,
  leapt,
  liftAt,
  type Origin,
  stoppedBy,
  TAKES,
  type Thing,
  thingSchema,
} from '../src/index.ts';
import { checkSeats } from '../src/seats.ts';
import { base, type Change, changed, files, packOf, tree, treeless } from './sample.ts';

const post = (x: number, high: number) => ({
  shape: 'limb',
  a: [x, 0, 0],
  b: [x, high, 0],
  r: [0.04, 0.04],
  tone: 'wood',
});
const slab = (size: number[], at: number[]) => ({ shape: 'slab', size, round: 0.01, edge: 0.01, at, tone: 'wood' });
/** One bumps into its posts, and into nothing in between. */
const solid = { round: [-0.8, 0.8].map((x) => ({ x, z: 0, r: 0.06 })) };
const hurdle = {
  parts: [post(-0.8, 0.4), post(0.8, 0.4), slab([1.6, 0.1, 0.05], [0, 0.35, 0])],
  solid,
  hurdle: { wide: 1.6, high: 0.4 },
};
const half = (side: number) => ({
  shape: 'joint',
  id: side < 0 ? 'left' : 'right',
  at: [side * 0.8, 0.9, 0],
  parts: [slab([0.8, 0.1, 0.02], [side * -0.4, 0, 0])],
});
const gate = {
  parts: [post(-0.8, 2.4), post(0.8, 2.4), slab([1.8, 0.3, 0.1], [0, 2.5, 0]), half(-1), half(1)],
  moves: ['left', 'right'].map((joint) => ({ joint, does: 'part', turn: [0, 0, 70] })),
  solid,
  tape: { wide: 1.6, high: 0.95 },
};
const podium = {
  parts: [slab([0.9, 0.4, 0.8], [0, 0.2, 0]), slab([0.9, 0.8, 0.8], [0.9, 0.4, 0])],
  seats: [
    { at: [0, 0.4, 0], podium: true },
    { at: [0.9, 0.8, 0], podium: true },
  ],
};
const made = (drawing: object, change: Change = () => {}): Thing => {
  const one = structuredClone(drawing);
  change(one);
  return thingSchema.parse(one);
};
const bar: Bar = { x: 3, z: -2, turn: 0.6, wide: 1.6, high: 0.4 };
/** So far before the bar, or behind it, and so far to its side. */
const spot = (along: number, aside = 0) => ({
  x: bar.x + aside * Math.cos(bar.turn) + along * Math.sin(bar.turn),
  z: bar.z - aside * Math.sin(bar.turn) + along * Math.cos(bar.turn),
});
const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('a leap', () => {
  it('goes over the bar from both sides, and ends as far behind it as it has begun before it', () => {
    for (const side of [-1, 1]) {
      const heading = bar.turn + (side > 0 ? Math.PI : 0);
      expect(leapFrom([bar], spot(side * (TAKES + 0.02)), heading)).toBe(null);
      const leap = leapFrom([bar], spot(side * TAKES), heading);
      expect(leap && near(leap.to, spot(-side * TAKES))).toBeCloseTo(0);
      expect(leap && leapt(leap, 0.5).up).toBeGreaterThan(bar.high + 0.1);
      expect(leap && leapt(leap, 1).up).toBe(0);
    }
  });

  it('is higher for whoever takes off late', () => {
    const leap = leapFrom([bar], spot(-CLOSE), bar.turn);
    const [above] = [1, 2, 3, 4, 5, 6, 7, 8, 9]
      .map((n) => leap && leapt(leap, n / 10))
      .filter((one) => one && near(one, spot(0)) < 0.06);
    expect(above?.up).toBeGreaterThan(bar.high + 0.05);
  });

  it('is for whoever comes towards the bar, and lands between its posts', () => {
    expect(leapFrom([bar], spot(-0.5), bar.turn + Math.PI)).toBe(null);
    expect(leapFrom([bar], spot(-0.5), bar.turn + 1.4)).toBe(null);
    expect(leapFrom([bar], spot(-0.5, 0.9), bar.turn)).toBe(null);
    const leap = leapFrom([bar], spot(-TAKES), bar.turn + 0.9);
    expect(leap && near(leap.to, spot(TAKES, 0.35))).toBeCloseTo(0);
  });

  it('is the same for whoever runs along a way of their own', () => {
    expect(liftAt([bar], spot(0), bar.turn)).toBeCloseTo(bar.high + 0.12);
    expect(liftAt([bar], spot(TAKES), bar.turn)).toBeCloseTo(0);
    expect(liftAt([bar], spot(0.3), bar.turn + 1.5)).toBeCloseTo(0);
    expect(liftAt([bar], spot(0, 0.9), bar.turn)).toBeCloseTo(0);
  });

  it('is the only way across', () => {
    expect(near(stoppedBy([bar], spot(-0.3), spot(-0.1)), spot(-CLOSE))).toBeCloseTo(0);
    expect(near(stoppedBy([bar], spot(0.3), spot(-0.05, 0.4)), spot(CLOSE, 0.4))).toBeCloseTo(0);
    const aside = spot(0, 0.9);
    expect(stoppedBy([bar], spot(-0.3, 0.9), aside)).toBe(aside);
    const away = spot(-0.6);
    expect(stoppedBy([bar], spot(-0.3), away)).toBe(away);
  });

  it('is what somebody wants who points at the bar, and not who wants to stop in front of it', () => {
    for (const along of [-0.3, 0, 0.7]) {
      const goal = goalOver([bar], spot(-3, 1), spot(along, 0.6));
      expect(near(goal, spot(TAKES, 0.35))).toBeCloseTo(0);
      const leap = leapFrom([bar], spot(-TAKES), bar.turn);
      expect(leap && isBehind(leap, goal)).toBe(true);
    }
    for (const goal of [spot(-0.6), spot(-2), spot(1.1), spot(0.1, 0.9)])
      expect(goalOver([bar], spot(-3), goal)).toBe(goal);
    const leap = leapFrom([bar], spot(-TAKES), bar.turn);
    expect(leap && isBehind(leap, spot(-0.6))).toBe(false);
  });
});

describe('something to leap over', () => {
  it('has a bar, and nothing else in the way', () => {
    expect(checkAcross(made(hurdle))).toEqual([]);
    const cases: [Change, string][] = [
      [({ parts }) => parts.pop(), 'there is nothing to leap over'],
      [(one) => Object.assign(one.hurdle, { high: 0.6 }), 'there is nothing to leap over'],
      [({ parts }) => parts.push(slab([1.6, 0.1, 0.1], [0, 1.2, 0])), 'whoever leaps over it gets caught on it'],
      [({ parts }) => parts.push(slab([0.4, 0.5, 0.1], [0, 0.25, 0.7])), 'whoever leaps over it gets caught on it'],
      [(one) => one.solid.round.push({ x: 0, z: 0, r: 0.1 }), 'whoever leaps over it bumps into it'],
      [(one) => Object.assign(one, { tape: { wide: 1.6, high: 0.9 } }), 'to leap over and to run through at once'],
    ];
    for (const [change, problem] of cases) expect(checkAcross(made(hurdle, change)).join('\n')).toContain(problem);
  });

  it('or a ribbon that parts', () => {
    expect(checkAcross(made(gate))).toEqual([]);
    const cases: [Change, string][] = [
      [(one) => one.moves.pop(), 'nothing of it parts in front of whoever runs through'],
      [({ parts: [, , , left] }) => Object.assign(left, { at: [-0.8, 0.5, 0] }), 'nothing of it parts'],
      [({ parts }) => parts.push(slab([1.6, 0.1, 0.1], [0, 1.4, 0.2])), 'whoever runs through it gets caught on it'],
    ];
    for (const [change, problem] of cases) expect(checkAcross(made(gate, change)).join('\n')).toContain(problem);
  });

  it('or a podium to stand on', () => {
    expect(checkSeats(made(podium))).toEqual([]);
    const cases: [Change, string][] = [
      [({ seats: [seat] }) => Object.assign(seat, { at: [-0.4, 0.4, 0] }), 'seat 1: there is nothing to stand on'],
      [({ parts }) => parts.push(slab([0.4, 0.1, 0.4], [0, 1.95, 0])), 'seat 1: something is where one would stand'],
    ];
    for (const [change, problem] of cases) expect(checkSeats(made(podium, change)).join('\n')).toContain(problem);
    expect(() => made(podium, ({ seats: [seat] }) => Object.assign(seat, { swings: { joint: 'a', far: 20 } }))).toThrow(
      /nobody stands on that/,
    );
  });
});

describe('on an island', { timeout: 30_000 }, () => {
  const things = { hurdle, gate, podium };
  /** What is wrong with the sample island once these stand there as well. */
  const put = (stands: object[]) => {
    const drawn = Object.fromEntries(
      Object.entries(things).map(([name, one]) => [`art/things/${name}.json`, JSON.stringify(one)]),
    );
    const pack = packOf(
      changed('art/islands/isle.json', (isle) => isle.stands.push(...stands), { ...files, ...drawn }),
    );
    // Where something stands now there is no more room for anything else, and its map does not know that yet.
    return check(base, pack).filter((problem) => !problem.includes('its map'));
  };
  const [over, through, up] = [
    { thing: 'hurdle', at: [2.6, -6.4], turn: 90 },
    { thing: 'gate', at: [-9.6, 2.4] },
    { thing: 'podium', at: [-12.4, 3] },
  ];

  it('one gets over it, through it and on top of it', () => {
    expect(put([over, through, up])).toEqual([]);
  });

  it('somebody with legs says a word about it', () => {
    const said = (change: Change, from = tree, game = treeless, origin: Origin = { ships: true }) => {
      const path = Object.keys(from).find((one) => one.startsWith('islands/')) as string;
      return check(
        game,
        packOf(
          changed(path, ({ texts }) => change(texts.de), from),
          origin,
        ),
      ).join('\n');
    };
    expect(said((de) => Reflect.deleteProperty(de.cheers, 'swing'))).toContain(
      'has a bell above a swing, and "zipp" does not say a word about it',
    );
    const words = { cheers: { podium: ['Hopp!'] } };
    expect(said((de) => Object.assign(de, words), files, base, {})).toContain(
      'has words for a podium, and there is none',
    );
  });

  it('there is room for that, and nobody stands in the way', () => {
    const cases: [object[], string][] = [
      [[{ ...over, at: [7.6, -6.2] }], 'whoever leaps over "hurdle" falls over the rim'],
      [[over, { thing: 'board', at: [1.8, -6.4] }], 'whoever leaps over "hurdle" bumps into "board"'],
      [[{ ...over, at: [0, -2.2], turn: 0 }], '"bell" is right where one crosses "hurdle"'],
      [[over, { ...over, at: [1, -6.4] }], '"hurdle" and "hurdle" are so close that nobody comes down in between'],
      [[{ ...through, at: [-9.7, 0.4] }], 'whoever runs through "gate" bumps into "chair"'],
      [[{ ...up, above: 0.9 }], '"podium", seat 2: one would stand 1.7 metres above the ground'],
    ];
    for (const [stands, problem] of cases) expect(put(stands).join('\n')).toContain(problem);
  });

  it('nobody leaps in a room, and no ribbon waits where nobody runs', () => {
    const drawn = { ...files, 'art/things/hurdle.json': JSON.stringify(hurdle) };
    const room = Object.keys(files).find((path) => path.startsWith('art/rooms/')) as string;
    const problems = check(
      base,
      packOf(changed(room, (one) => one.stands.push({ thing: 'hurdle', at: [0, 0] }), drawn)),
    );
    expect(problems.join('\n')).toContain('thing hurdle: has a "hurdle", and nobody runs there');
    const parts = (one: { moves: object[] }) => one.moves.push({ joint: 'bell', does: 'part', turn: [0, 0, 20] });
    expect(check(base, packOf(changed('art/things/bell.json', parts))).join('\n')).toContain(
      '"bell" waits for "part", and that never happens there',
    );
  });
});
