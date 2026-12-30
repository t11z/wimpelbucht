import { describe, expect, it } from 'vitest';
import { check, type Thing, thingSchema } from '../src/index.ts';
import { checkSeats } from '../src/seats.ts';
import { type Hung, hungOf, push, ringsAt, type Swinging, swingOn } from '../src/swing.ts';
import { base, type Change, changed, files, packOf } from './sample.ts';

const post = (x: number) => ({ shape: 'limb', a: [x, 0, 0], b: [x, 2.6, 0], r: [0.07, 0.07], tone: 'wood' });
const board = { shape: 'slab', size: [0.9, 0.06, 0.3], round: 0.03, edge: 0.02, at: [0, -2, 0], tone: 'wood' };
const rope = (x: number, long: number) => ({
  shape: 'limb',
  a: [x, 0, 0],
  b: [x, -long, 0],
  r: [0.02, 0.02],
  tone: 'wood',
});
const ding = { shape: 'ball', r: [0.12, 0.2, 0.12], at: [0, -1.1, 0], tone: 'wood' };
/** Two posts, a bar, and a board that hangs from it. A bell hangs in front of it, from an arm. */
const swing = {
  parts: [
    post(-1),
    post(1),
    { shape: 'limb', a: [-1.1, 2.5, 0], b: [1.1, 2.5, 0], r: [0.06, 0.06], tone: 'wood' },
    { shape: 'joint', id: 'board', at: [0, 2.5, 0], parts: [board, rope(-0.4, 2), rope(0.4, 2)] },
    { shape: 'joint', id: 'bell', at: [0, 2.5, 1.7], parts: [ding, rope(0, 1.1)] },
    { shape: 'limb', a: [0, 2.5, 0], b: [0, 2.5, 3], r: [0.04, 0.04], tone: 'wood' },
  ],
  moves: [{ joint: 'bell', does: 'swing', turn: [12, 0, 0] }],
  seats: [{ at: [0, 0.53, 0], swings: { joint: 'board', far: 40, bell: 'bell' } }],
};
const thing = (change: Change = () => {}): Thing => {
  const one = structuredClone(swing);
  change(one);
  return thingSchema.parse(one);
};
const hung = hungOf(thing(), thing().seats?.[0] as NonNullable<Thing['seats']>[0]) as Hung;
const rest = (): Swinging => ({ angle: 0, speed: 0, pushed: false, stops: false });

/** Somebody swings for so many seconds, and pushes whenever they think that it is time. How far they got to the front. */
function played(seconds: number, now: (one: Swinging, t: number) => boolean, one = rest()): number {
  let far = 0;
  for (let t = 0; t < seconds; t += 1 / 30) {
    if (now(one, t)) push(one, hung);
    swingOn(one, hung, 1 / 30);
    far = Math.max(far, one.angle);
  }
  return far;
}

describe('a swing', () => {
  it('reaches the bell with good pushes, and never goes farther than it may', () => {
    const inTheMiddle = (one: Swinging) => Math.abs(one.angle) < 0.06;
    expect(played(12, inTheMiddle)).toBeGreaterThan(ringsAt(hung));
    expect(played(60, inTheMiddle)).toBeLessThan(hung.far * 1.001);
  });

  it('goes quite far for whoever pushes all the time, but not up to the bell', () => {
    const far = played(40, () => true);
    expect(far).toBeGreaterThan(hung.far * 0.7);
    expect(far).toBeLessThan(ringsAt(hung));
  });

  it('counts one push on the way to a side, and none at its end', () => {
    const one = { ...rest(), angle: hung.far * 0.8, speed: 0.01 };
    expect(push(one, hung)).toBe(0);
    expect(one.speed).toBe(0.01);
    const other = { ...rest(), angle: 0, speed: 1 };
    expect(push(other, hung)).toBe(1);
    expect(push(other, hung)).toBe(0);
  });

  it('comes to rest by itself, and at once with the feet on the ground', () => {
    const end = { ...rest(), angle: hung.far };
    swingOn(end, hung, 10);
    expect(Math.abs(end.angle)).toBeLessThan(hung.far * 0.6);
    const feet = { ...rest(), angle: hung.far, stops: true };
    swingOn(feet, hung, 1);
    expect(Math.abs(feet.angle)).toBeLessThan(0.05);
  });
});

describe('a seat', { timeout: 30_000 }, () => {
  it('has something to sit on, and hangs from a joint without bumping into the thing itself', () => {
    expect(checkSeats(thing())).toEqual([]);
    const cases: [Change, RegExp][] = [
      [({ seats: [seat] }) => Object.assign(seat, { at: [0, 0.9, 0] }), /nothing to sit on/],
      [({ parts }) => parts.push({ ...board, at: [0, 1.2, 0] }), /something is where one would sit/],
      [({ seats: [seat] }) => Object.assign(seat.swings, { joint: 'rope' }), /"rope", which is no joint/],
      [({ parts }) => Object.assign(parts[3], { turn: 20 }), /has to hang straight/],
      [({ parts }) => parts.push({ ...post(0), a: [0, 0, -1], b: [0, 2, -1] }), /against the thing itself/],
      [({ parts }) => Object.assign(parts[4], { at: [0, 2.5, 2.6] }), /feet stay 0\.\d metres away from "bell"/],
      [({ moves: [move] }) => Object.assign(move, { does: 'sway' }), /nobody hears "bell"/],
    ];
    for (const [change, problem] of cases) expect(checkSeats(thing(change)).join('\n')).toMatch(problem);
  });

  it('has room on the island', () => {
    const at = [-12, 3.2];
    const drawn = { ...files, 'art/things/swing.json': JSON.stringify(swing) };
    const put = (change: Change) => check(base, packOf(changed('art/islands/isle.json', change, drawn)));
    expect(put(({ stands }) => stands.push({ thing: 'swing', at }))).toEqual([]);
    const cases: [Change, string][] = [
      [
        ({ stands }) => stands.push({ thing: 'swing', at }, { thing: 'board', at: [-12, 4.8] }),
        '"swing" swings against "board"',
      ],
      [
        ({ stands }) => stands.push({ thing: 'swing', at, above: 1.4 }),
        '"swing": one would sit 1.9 metres above the ground',
      ],
    ];
    for (const [change, problem] of cases) expect(put(change).join('\n')).toContain(problem);
  });

  it('may look out over the water', () => {
    // Where it stands nobody can put anything up.
    const kept = changed('islands/isle.json', ({ map: { rows } }) => {
      rows[9] = rows[9].replace('.', '#');
    });
    const put = (more: object) =>
      check(
        base,
        packOf(
          changed('art/islands/isle.json', ({ stands }) => stands.push({ thing: 'chair', turn: -90, ...more }), kept),
        ),
      ).join('\n');
    // Right at the rim. In front of it there is nothing to stand on.
    expect(put({ at: [-15.6, -0.6] })).toBe('');
    expect(put({ at: [-15.6, -0.6], above: 1 })).toContain('one would sit 1.5 metres above the ground');
  });

  it('can be in a room as well', () => {
    const put = (more: object, ...others: object[]) =>
      check(
        base,
        packOf(
          changed('art/rooms/den.json', ({ stands }) => {
            const chair = stands.find(({ thing }: { thing: string }) => thing === 'chair');
            stands.push(...others.map((one) => ({ ...chair, ...one })));
            Object.assign(chair, more);
          }),
        ),
      ).join('\n');
    expect(put({})).toBe('');
    expect(put({ at: [5.2, 0.8] })).toContain('nobody gets to "chair", seat 1, on foot');
    expect(put({}, { thing: 'crate', above: 0.5 })).toContain('in the middle of "crate"');
    expect(put({ above: 1.4 })).toContain('"chair": one would sit 1.9 metres above the ground');
  });
});
