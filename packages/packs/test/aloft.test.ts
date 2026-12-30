import { describe, expect, it } from 'vitest';
import { type Arrivals, aloftAlone, aloftIn, aloftInRow, aloftOn, loose } from '../src/aloft.ts';
import { bodyOfHouse, HALF } from '../src/home.ts';
import { extentOf, footingOf, type IslandArt, type Part, partSchema, type RoomArt } from '../src/index.ts';
import { packOf } from './sample.ts';

const parts = (...all: object[]) => all.map((one) => partSchema.parse({ tone: 'wood', ...one }) as Part);
const cube = (x: number, y: number, z = 0) => ({
  shape: 'slab',
  size: [1, 1, 1],
  round: 0.02,
  edge: 0.01,
  at: [x, y, z],
});

describe('a drawing by itself', () => {
  it('hangs together as a whole, whatever one holds in the hand', () => {
    expect(loose(parts(cube(0, 7), cube(1.02, 7)))).toEqual([]);
    expect(loose(parts(cube(0, 7), cube(1.02, 7), cube(3, 7)))).toEqual([
      'a part of it hangs in the air, around [3, 7, 0]',
    ]);
    expect(loose(parts(cube(0, 0), cube(1, 0), cube(3, 0), cube(5, 0), cube(5, 1)))).toEqual([
      'a part of it hangs in the air, around [5, 0.5, 0], and so do 1 more',
    ]);
    expect(loose([])).toEqual([]);
  });

  it('stands on the ground, each part of it by itself or on another one', () => {
    expect(aloftAlone(parts(cube(0, 0.5), cube(3, 0.5), cube(3, 1.51)))).toEqual([]);
    expect(aloftAlone(parts(cube(0, 0.5), cube(0, 1.6)))).toEqual([
      'a part of it hangs in the air, around [0, 1.6, 0]',
    ]);
    expect(aloftAlone(parts(cube(0, 0.6), cube(0, 1.6)))).toEqual(['it hangs in the air']);
  });

  it('stands in the earth of its row, if it is a plant', () => {
    expect(aloftInRow(parts(cube(0, 0.65)))).toEqual([]);
    expect(aloftInRow(parts(cube(0, 0.75)))).toEqual(['it hangs in the air']);
  });
});

const { art, content } = packOf();
const isle = art.islands['sample.isle'] as IslandArt;
const ground = footingOf(isle.ground);
const lists = content.islands['sample.isle']?.lists ?? [];
const nobody: Arrivals = { lists, stays: [], left: [], slides: [], houses: [], perches: [] };
// biome-ignore lint/suspicious/noExplicitAny: whoever breaks something does not stick to the types
type Break = (one: any) => void;
/** What hangs in the air on the island of the sample with something changed on it. */
const onIsle = (change: Break, more: Partial<Arrivals> = {}, abroad = false) => {
  const one = structuredClone(isle);
  change(one);
  return aloftOn(one, art.things, ground, { ...nobody, ...more }, abroad);
};
const slide = structuredClone(Object.values(art.slides)[0]) as NonNullable<(typeof art.slides)[string]>;

describe('an island', () => {
  it('keeps everything on the ground, at any time', () => {
    expect(onIsle(() => {})).toEqual([]);
    const cases: [string, Break][] = [
      ['"bell"', ({ stands }) => (stands[1].above = 0.5)],
      ['the sheet of "list"', ({ places }) => (places.list.sheet.at[2] += 1)],
      ['the sheet of "law"', ({ places }) => (places.law.sheet.at[1] += 2)],
      ['a sheet of "votes"', ({ places }) => (places.votes.sheets[0].at[0] -= 1)],
      ['the pennant', ({ places }) => (places.mast.pennant.at[0] += 0.5)],
      ['"coils"', ({ brought }) => (brought.first.pole.above = 1)],
      ['"coils"', ({ laws }) => (laws.knots.stands[0].above = 1)],
    ];
    for (const [what, change] of cases) expect(onIsle(change), what).toEqual([`${what} hangs in the air`]);
    // One thing at a time is enough: whatever stands on it is all right as soon as that is.
    const board: Break = ({ stands }) => (stands[3].above = 1);
    const both: Break = (one) => {
      board(one);
      one.places.list.sheet.at[1] += 1;
    };
    expect(onIsle(both)).toEqual(['"board" hangs in the air']);
  });

  it('lets a heap lie over the rim, and nothing beside it', () => {
    const at =
      (x: number): Break =>
      (one) =>
        one.stands.push({ thing: 'crate', at: [x, 0], above: 0 });
    const rim = Array.from({ length: 40 }, (_, n) => 8 + n / 10).find((x) => ground.inside([x, 0]) < 0) ?? 0;
    expect(onIsle(at(rim - 0.05))).toEqual([]);
    expect(onIsle(at(rim + 0.15))).toEqual([]);
    expect(onIsle(at(rim + 2))).toEqual(['"crate" hangs in the air']);
  });

  it('builds one thing on another only if that is there by then', () => {
    const [x, z] = isle.brought.first?.floor?.at ?? [0, 0];
    const onBench = { thing: 'coils', at: [x, z] as const, above: 0.47 };
    const waits = { order: 'floor', until: { thing: 'coils', at: [-3, -3] } };
    const pole =
      (more: object): Break =>
      ({ brought }) =>
        Object.assign(brought.first.pole, onBench, more);
    // Nobody knows which of the two comes first, unless one of them waits for the other.
    expect(onIsle(pole({}))).toEqual(['"coils" hangs in the air']);
    expect(onIsle(pole({ on: waits }))).toEqual([]);
    expect(onIsle(pole({ on: { ...waits, until: { ...waits.until, above: 2 } } }))).toEqual([
      '"coils" hangs in the air',
    ]);

    const list = (id: string, orders: string[] = []) => ({ id, orders: orders.map((name) => ({ id: name })) });
    const stays = (after: string) => [
      { who: 'sample.knot', stand: { ...onBench, at: [x, z] as [number, number] }, list: after },
    ];
    const three = [list('early'), list('first', ['pole', 'floor']), list('late')];
    const people: Break = (one) => Object.assign(one, { people: {} });
    expect(onIsle(people, { lists: three, stays: stays('early') })).toEqual(['"coils" hangs in the air']);
    expect(onIsle(people, { lists: three, stays: stays('first') })).toEqual([]);
    expect(onIsle(people, { lists: three, stays: stays('late') })).toEqual([]);
    // What stands on their shelf needs a shelf.
    expect(onIsle(() => {}, { stays: stays('first') })).toEqual([]);
    const higher: Break = ({ people }) => (people['sample.knot'].shelf.spots[1][1] += 0.4);
    expect(onIsle(higher, { stays: stays('first') })).toEqual([
      'a place on the shelf of "sample.knot" hangs in the air',
    ]);
  });

  it('holds up the board of a slide, and what a story leaves behind', () => {
    const slides = (change: Break) => {
      const one = structuredClone(slide);
      change(one);
      return [{ id: 'run', slide: one }];
    };
    expect(onIsle(() => {}, { slides: slides(() => {}) })).toEqual([]);
    expect(onIsle(() => {}, { slides: slides(({ board }) => (board.sheet.at[2] += 1)) })).toEqual([
      'the board of "run" hangs in the air',
    ]);
    const left = (above: number, x = 3.4) => [{ thing: 'loop', at: [x, 3.2] as [number, number], above }];
    expect(onIsle(() => {}, { left: left(0) })).toEqual([]);
    expect(onIsle(() => {}, { left: left(1) })).toEqual(['"loop" hangs in the air']);
  });

  it('says of the island of somebody else only what a story leaves there', () => {
    const bell: Break = ({ stands }) => (stands[1].above = 0.5);
    const left = (above: number, x = 3.4) => [{ thing: 'loop', at: [x, 3.2] as [number, number], above }];
    expect(onIsle(bell, { left: left(0) }, true)).toEqual([]);
    expect(onIsle(bell, { left: left(1) }, true)).toEqual(['"loop" hangs in the air']);
    // Somebody else says that it stands in the water.
    expect(onIsle(bell, { left: left(0, 40) }, true)).toEqual([]);
  });

  it('may have houses to lean on', () => {
    const wall = [
      [[-1, 1].flatMap((x) => [0, 3].flatMap((y) => [-1, 1].map((z) => ({ at: [x, y, z] as const, axes: [] }))))],
    ];
    const lamp: Break = ({ stands }) => stands.push({ thing: 'coils', at: [1.2, 0], above: 2 });
    expect(onIsle(lamp)).toEqual(['"coils" hangs in the air']);
    expect(onIsle(lamp, { houses: wall.flat().map((piece) => [piece]) })).toEqual([]);
  });
});

it('takes a house for as many blocks as it has rooms, and for as high as it is', () => {
  const rooms: [number, number][] = [
    [0, 0],
    [2 * HALF, 0],
  ];
  const { low, high } = extentOf([bodyOfHouse({ rooms, storeys: 2, porch: [0, 3] }, [1, 2, 3], 90)]);
  const round = (all: readonly number[]) => all.map((v) => Number(v.toFixed(3)));
  expect(round(low)).toEqual(round([1 - HALF, 2, 3 - 3 * HALF]));
  expect(round(high)).toEqual(round([1 + HALF, 7.4, 3 + HALF]));
});

it('keeps everything in a room on its floor, or on its walls', () => {
  const den = art.rooms['sample.den'] ?? (Object.values(art.rooms)[0] as RoomArt);
  const inDen = (change: Break) => {
    const one = structuredClone(den);
    change(one);
    return aloftIn(one, art.things);
  };
  expect(inDen(() => {})).toEqual([]);
  expect(inDen(({ stands }) => (stands[0].above = 0.5))).toEqual(['"bench" hangs in the air']);
  const paper =
    (at: number[]): Break =>
    ({ places }) =>
      (places.votes = { sheets: [{ at, size: [0.7, 0.6] }] });
  expect(inDen(paper([0, 1, 0]))).toEqual(['a sheet of "votes" hangs in the air']);
  expect(inDen(paper([0, 1.2, -2.9]))).toEqual([]);
  expect(
    inDen(
      ({ places }) =>
        (places.museum = {
          spots: [
            [-2.4, 0.46, 0.2],
            [0, 0.02, 0],
            [0, 1, 0],
          ],
        }),
    ),
  ).toEqual(['a place in the museum hangs in the air']);
});
