import type { IslandMap } from '@wimpelbucht/rules';
import { describe, expect, it } from 'vitest';
import { check, type Spot } from '../src/index.ts';
import { checkMetres, freeOn, type Land, mended } from '../src/metres.ts';
import { base, changed, files, packOf } from './sample.ts';

/** The map of the sample, and what the check says once something about it is different. */
const { map: right } = JSON.parse(files['islands/isle.json'] ?? 'null') as { map: IslandMap };
const about = (more: Partial<IslandMap>) =>
  check(base, packOf(changed('islands/isle.json', ({ map }) => Object.assign(map, more))));
/** Its rows with another letter for some metres. */
const but = (...metres: [number, number, string][]) => {
  const rows = right.rows.map((row) => [...row]);
  for (const [x, z, kind] of metres) (rows[z - right.z] as string[])[x - right.x] = kind;
  return { rows: rows.map((row) => row.join('')) };
};

describe('the map of an island', { timeout: 30_000 }, () => {
  it('is right with the rows the check asks for', () => {
    const problems = about({ rows: right.rows.map((row) => '.'.repeat(row.length)) });
    expect(problems.length).toBeGreaterThan(10);
    expect(problems.at(-1)).toBe(
      `island sample.isle: with these rows its map would be right:\n${right.rows.join('\n')}`,
    );
    expect(about({})).toEqual([]);
  });

  it('has no room for anything where something stands or lies, and says it for each of them', () => {
    const cases: [string, number, number][] = [
      ['beyond the rim', -15, -9],
      ['where "mailbox" stands', 2, -4],
      ['where the house of "sample.mannequin" stands', -13, -2],
      ['where "sample.coil" is found', 4, 6],
      ['on plot 1', -3, 3],
      // Somebody votes for it one day.
      ['where "loop" stands', 3, 3],
    ];
    for (const [why, x, z] of cases) {
      const [first, ...more] = about(but([x, z, '.']));
      expect(first).toBe(`island sample.isle: its map has room for something at [${x}, ${z}], ${why}`);
      expect(more.at(-1)).toContain('with these rows its map would be right:');
    }
  });

  it('leaves a way to everything', () => {
    const [first] = about({ rows: right.rows.map((row) => row.replaceAll('+', '.')) });
    expect(first).toMatch(/nobody gets to .*"bell".* any more once there is something on every free metre of its map$/);
  });

  it('has no lots, and every door where it is', () => {
    const lots = 'its map has lots, and whoever plays has their house on the home island';
    for (const more of [{ lots: [{ x: 0, z: 0 }] }, { garden: { x: 0, z: 4, wide: 2, deep: 1 } }, but([-3, 3, '^'])])
      expect(about(more)).toContain(`island sample.isle: ${lots}`);
    expect(about({ doors: { 'sample.mannequin': { x: -9, z: 5 } } })).toEqual([
      'island sample.isle: its map has the door of "sample.mannequin" at [-9, 5], and it is at [-13, 2]',
    ]);
  });

  it('is only there where a pennant can go up', () => {
    const calm = changed('islands/isle.json', (isle) => Object.assign(isle, { earned: 0 }));
    expect(check(base, packOf(changed('art/islands/isle.json', ({ places }) => delete places.mast, calm)))).toContain(
      'island sample.isle: has a map for what players put up there, and their pennant never goes up',
    );
  });

  it('looks at the ground and at what leans over it', () => {
    /** Ten metres of meadow with a slope at the end, a roof high above it, and a wall one can lean something against. */
    const [flat, high] = [([x]: Spot) => Math.max(0, x - 6), ([x, z]: Spot) => Math.min(x, 10 - x, z, 3 - z)];
    const land: Land = {
      ground: { inside: high, high: flat, level: flat, base: flat, sole: () => null, rim: 0.3, solid: [] },
      obstacles: [],
      seen: ([x], up) => (x > 2 && x < 4 && up > 2 ? 'roof' : x > 4 && x < 5 && up < 1 ? 'sail' : undefined),
      guests: [],
      plots: [],
      finds: [],
      goals: [['shed', [5.5, 1.5]]],
      from: [0.5, 1.5],
    };
    const map: IslandMap = { x: 0, z: 0, rows: ['....~~~~~~', '++++++++++', '..........'], lots: [], doors: {} };
    expect([...checkMetres(map, land)]).toEqual([
      'its map has room for something at [4, 0], where "sail" is, and 2 times all in all',
      'its map has room for something at [6, 0], on a slope, and 8 times all in all',
      'with these rows its map would be right:\n....#~####\n++++++++++\n....#.####',
    ]);
    // Without a way there is one again, and as few metres as possible are given up for it.
    const full = { ...map, rows: map.rows.map((row) => row.replaceAll('+', '.')) };
    expect(mended(full, land)).toEqual(['....#~####', '++++#+####', '....#.####']);
    expect(freeOn(map).slice(0, 2)).toEqual([
      [0.5, 0.5],
      [1.5, 0.5],
    ]);
    // What the story of another pack has left there looks for a place of its own, and the map stays as it is.
    const guests = [{ stand: { at: [3.5, 1.5] as Spot }, solid: { round: [{ x: 0, z: 0, r: 0.3 }], boxes: [] } }];
    const fine = { ...map, rows: ['....#~####', '++++++####', '....#.####'] };
    expect([...checkMetres(fine, land)]).toEqual([]);
    expect([...checkMetres(fine, { ...land, guests })]).toEqual([
      'nobody gets to "shed" any more once there is something on every free metre of its map',
    ]);
  });
});
