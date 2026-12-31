import type { Drawing, Part } from './art.ts';
import { extentOf, placing, type Skin, sheetOf, skinsOf, type Vec } from './extent.ts';
import { branchesOf, dice, type Footing, type Grown, RAILING, railsOf, rootOf } from './ground.ts';
import { facetsOf } from './hall.ts';
import { PORTRAIT } from './haunts.ts';
import type { Ground, IslandArt, Spot, Stand } from './island.ts';
import type { RoomArt } from './room.ts';
import type { SlideArt } from './slide.ts';
import { farthest, type Measured, measured, tipOf, together, touch } from './touch.ts';

/*
 * Nothing hangs in the air: a thing stands on the ground, on another thing or against a wall, and each of its parts holds on
 * to the others. Whoever writes numbers into a file does not see that a roof lies a hand's breadth above its posts, and
 * whoever walks around there sees it at once.
 */

/** What is closer together than this touches. Nobody ever sees such a gap. */
export const GAP = 0.03;

/** What is there already, before anybody has put anything there. */
export interface Place {
  /** Whether something that reaches from this point up to "high" lies on the ground there, or in it. */
  firm(at: Vec, high: number): boolean;
  /** Walls, a trunk: whatever else one can lean on. */
  holds: readonly Skin[];
}
/** Something that is put there: how it is called, its shapes in a frame of its own, and where that lies. */
export interface Put {
  called: string;
  shapes: readonly Skin[];
  at: Vec;
  turn?: number | undefined;
}

type Shape = Measured & { of: Put; own: Skin };
const DOWN: Vec = [0, -1, 0];
const two = (v: number) => Number(v.toFixed(2));

function shapesOf(put: Put): Shape[] {
  const { shapes, at, turn = 0 } = put;
  const go = placing({ p: at, r: [0, turn, 0] });
  return shapes.map((own) => {
    const there = own.map((piece) => piece.map(go));
    return { ...measured(there), of: put, own };
  });
}
/** Whether one of these pieces stands on the ground, with one of its feet or with the middle between them. */
const stands = ({ pieces }: Measured, { firm }: Place): boolean =>
  pieces.some(({ piece, high }) => {
    const feet = piece.map((one) => farthest(one, DOWN));
    const middle = [0, 1, 2].map((n) => feet.reduce((sum, foot) => sum + (foot[n] as number), 0) / feet.length);
    return [...feet, middle as unknown as Vec].some((foot) => firm(foot, high[1]));
  });
/** Down to all sides: whatever sticks out over a rim still lies on it with its other half. This takes longer. */
const AROUND: readonly Vec[] = Array.from({ length: 16 }, (_, n) => {
  const turn = (n * Math.PI) / 4;
  return [Math.cos(turn), n < 8 ? -1 : -0.1, Math.sin(turn)] as const;
});
const lies = ({ pieces }: Measured, { firm }: Place): boolean =>
  pieces.some(({ piece, high }) => AROUND.some((way) => firm(tipOf(piece, way), high[1])));

/** One sentence for each thing that hangs in the air as a whole or in part. */
function tellOf(loose: readonly Shape[][]): string[] {
  const parts = new Map<Put, Skin[][]>();
  for (const group of loose)
    for (const put of new Set(group.map(({ of }) => of)))
      parts.set(put, [...(parts.get(put) ?? []), group.filter(({ of }) => of === put).map(({ own }) => own)]);
  return [...parts].map(([{ called, shapes }, groups]) => {
    if (groups.flat().length === shapes.length) return `${called} hangs in the air`;
    const { low, high } = extentOf(groups.reduce((a, b) => (b.length > a.length ? b : a)));
    const middle = low.map((v, n) => two((v + (high[n] as number)) / 2)).join(', ');
    const more = groups.length > 1 ? `, and so do ${groups.length - 1} more` : '';
    return `a part of ${called} hangs in the air, around [${middle}]${more}`;
  });
}

/** Puts one thing after the other somewhere, and says what of it hangs in the air there. */
export function putting(place: Place) {
  const held: Measured[] = place.holds.map(measured);
  return {
    /**
     * Puts all of these there at once. Each of them may rest on the others, and on what is there already. "besides" is there
     * for them, but for nobody who comes later.
     */
    put(all: readonly Put[], besides: readonly Put[] = []): { problems: string[]; keep(): void } {
      const shapes = all.flatMap(shapesOf);
      const there = [...held, ...besides.flatMap(shapesOf)];
      const loose = together(shapes, GAP).filter((group) => {
        const low = [...group].sort((a, b) => a.low[1] - b.low[1]);
        return !(
          low.some((one) => stands(one, place)) ||
          low.some((one) => there.some((two) => touch(one, two, GAP))) ||
          low.some((one) => lies(one, place))
        );
      });
      // Whatever rests on something that hangs in the air is all right as soon as that is.
      return { problems: tellOf(loose), keep: () => void held.push(...shapes) };
    },
  };
}

/** What of a drawing touches nothing else of it, for whatever one takes into one's hand or puts on. */
export function loose(parts: readonly Part[]): string[] {
  const put: Put = { called: 'it', shapes: skinsOf(parts), at: [0, 0, 0] };
  const groups = together(shapesOf(put), GAP).sort((a, b) => b.length - a.length);
  return tellOf(groups.slice(1));
}

/* ------------------------------------------------------------------ what one can lean on */

/** Numbers that a shape needs and that nobody asks for here. */
const PLAIN = { tone: 'plain', fine: 8 } as const;
const hose = ({ path, r }: Grown): Part => ({
  shape: 'sweep',
  path: path.map(([x, y, z]) => [x, y, z]),
  r,
  rows: 8,
  ...PLAIN,
});
/** A wall between two places next to each other, from so far below them to so far above. */
const fence = (a: Vec, b: Vec, below: number, above: number): Skin => [
  [a, b].flatMap(([x, y, z]) => [y - below, y + above].map((high) => ({ at: [x, high, z] as const, axes: [] }))),
];
/** What belongs to the ground of an island and stands upright on it, or sticks out of it. */
function grownOn(ground: Ground): Skin[] {
  if (ground.kind === 'floe') return [];
  const rails = railsOf(ground).flatMap((run) => run.slice(1).map((to, n) => fence(run[n] as Vec, to, 0.28, RAILING)));
  if (ground.kind === 'land') return rails;
  const { trunk } = ground;
  const bark: Part = {
    shape: 'turned',
    profile: trunk.r.map((r, n) => [r, (n / (trunk.r.length - 1)) * trunk.high]),
    ...PLAIN,
  };
  const lines = [...trunk.roots.map((root) => rootOf(ground, root)), ...branchesOf(ground).flat()];
  return [...skinsOf([bark, ...lines.map(hose)]), ...rails];
}

/* ------------------------------------------------------------------ an island */

type Things = Readonly<Record<string, Drawing>>;
/** What the game hangs up somewhere, or puts there: a sheet of paper, and a place for something small. */
interface Sheet {
  at: Vec;
  turn?: number | undefined;
  /** So far does its upper edge lean back, in degrees. */
  lean?: number;
  size: readonly [number, number];
}
function paper(called: string, { at, turn, lean = 0, size }: Sheet): Put {
  const go = placing({ r: [-lean, 0, 0] });
  return { called, shapes: [sheetOf(...size).map((piece) => piece.map(go))], at, turn };
}
const SPOT: Skin = [
  [
    {
      at: [0, 0, 0],
      axes: [
        [0.01, 0, 0],
        [0, 0.01, 0],
        [0, 0, 0.01],
      ],
    },
  ],
];
const spot = (called: string, at: Vec): Put => ({ called, shapes: [SPOT], at });

/** Everything that comes to an island sooner or later. */
export interface Arrivals {
  /** The lists in their order, each with the names of its orders. */
  lists: readonly { id: string; orders: readonly { id: string }[] }[];
  /** Who comes to stay, where, and after which list. */
  stays: readonly { who: string; stand: Stand; list: string }[];
  /** What a story leaves behind, and what is there until then. */
  left: readonly Stand[];
  slides: readonly { id: string; slide: SlideArt }[];
  /** Houses, as something that one can lean on. */
  houses: readonly Skin[];
  /** What stands wherever somebody turns up who lives in the wild. */
  perches: readonly Stand[];
}

/**
 * What hangs in the air on an island at any time. Whatever comes later may rest on what is there for sure by then: on all that
 * has always been there, and on what earlier lists have brought. "abroad": only what stories leave behind there, on the
 * island of somebody else.
 */
export function aloftOn(
  art: IslandArt,
  things: Things,
  ground: Footing,
  { lists, stays, left, slides, houses, perches }: Arrivals,
  abroad = false,
): string[] {
  const { places, stands, brought, laws, people, peeps, cases, portraits } = art;
  const known = new Map<string, Skin[]>();
  const shapesIn = (thing: string) => {
    const shapes = known.get(thing) ?? skinsOf(things[thing]?.parts ?? []);
    known.set(thing, shapes);
    return shapes;
  };
  const above = ([x, y, z]: Vec): Vec => [x, ground.level([x, z]) + y, z];
  const put = ({ thing, at: [x, z], turn, above: y = 0 }: Stand): Put => ({
    called: `"${thing}"`,
    shapes: shapesIn(thing),
    at: above([x, y, z]),
    turn,
  });
  const site = putting({
    firm([x, y, z], high) {
      const here: Spot = [x, z];
      if (y <= ground.base(here) + GAP) return true;
      const level = ground.level(here);
      return ground.inside(here) >= -GAP && y <= level + GAP && high >= (ground.sole(here) ?? level) - GAP;
    },
    holds: [...grownOn(art.ground), ...houses],
  });
  const out: string[] = [];
  /** Puts these there for good. */
  const settle = (all: readonly Put[]) => {
    const { problems, keep } = site.put(all);
    if (!abroad) out.push(...problems);
    keep();
  };
  /** Tries out something that may not be there when anything else comes. */
  const visit = (one: Put, besides: readonly Put[] = []) => void out.push(...site.put([one], besides).problems);

  settle(stands.map(put));
  settle(perches.map(put));
  // Somebody else says so if it stands in the water.
  for (const stand of left) if (ground.inside(stand.at) >= 0) visit(put(stand));
  if (abroad) return out;
  for (const { thing, at, turn } of Object.values(peeps))
    visit({ called: `"${thing}"`, shapes: shapesIn(thing), at, turn });
  for (const [id, one] of Object.entries(portraits))
    visit(paper(`the portrait of "${id}"`, { ...one, size: [...PORTRAIT] }));
  const { list, law, votes, mast } = places;
  for (const [role, one] of Object.entries({ list, law }))
    if (one) visit(paper(`the sheet of "${role}"`, { ...one.sheet, at: above(one.sheet.at) }));
  for (const one of votes?.sheets ?? []) visit(paper('a sheet of "votes"', { ...one, at: above(one.at) }));
  if (mast) visit(spot('the pennant', above(mast.pennant.at)));
  for (const { id, slide } of slides) {
    const { sheet } = slide.board;
    visit(paper(`the board of "${id}"`, { ...sheet, at: above(sheet.at) }));
    if (slide.kind === 'rope') for (const tie of slide.ties) visit(spot(`an end of "${id}"`, tie));
  }
  for (const { stands: all } of Object.values(laws)) for (const stand of all) visit(put(stand));
  for (const { id, orders } of lists) {
    const theirs = orders.flatMap((order) => brought[id]?.[order.id] ?? []);
    for (const one of theirs) {
      const under = one.on && brought[id]?.[one.on.order];
      visit(put(one), under ? [put(under)] : []);
      if (one.on) visit(put(one.on.until));
    }
    site.put(theirs.map(put)).keep();
    for (const { who, stand } of stays.filter((one) => one.list === id)) {
      visit(put(stand));
      for (const at of people[who]?.shelf?.spots ?? [])
        visit(spot(`a place on the shelf of "${who}"`, above(at)), [put(stand)]);
    }
  }
  // The pictures may hang on something that has been brought.
  for (const one of cases ? [cases.board.sheet, ...cases.board.pictures] : [])
    visit(paper('a sheet of its cases', { ...one, at: above(one.at) }));
  return [...new Set(out)];
}

/* ------------------------------------------------------------------ a room */

/** What hangs in the air in a room. Its walls are the same that the game draws. */
export function aloftIn({ ground, stands, places: { museum, votes } }: RoomArt, things: Things): string[] {
  const rows = facetsOf(ground, dice(ground.seed));
  const walls = rows.slice(1).flatMap((row, n) =>
    row.map((corner, i): Skin => {
      const [k, below] = [(i + 1) % row.length, rows[n] as Vec[]];
      return [[corner, row[k] as Vec, below[i] as Vec, below[k] as Vec].map((at) => ({ at, axes: [] }))];
    }),
  );
  const site = putting({ firm: ([, y]) => y <= GAP, holds: walls });
  const { problems, keep } = site.put(
    stands.map(({ thing, at: [x, z], turn, above = 0 }) => ({
      called: `"${thing}"`,
      shapes: skinsOf(things[thing]?.parts ?? []),
      at: [x, above, z],
      turn,
    })),
  );
  keep();
  const more = [
    ...(votes?.sheets ?? []).map((one) => paper('a sheet of "votes"', one)),
    ...(museum?.spots ?? []).map((at) => spot('a place in the museum', at)),
  ];
  return [...new Set([...problems, ...more.flatMap((one) => site.put([one]).problems)])];
}

/* ------------------------------------------------------------------ what stands by itself */

const standing = (parts: readonly Part[], high: number) =>
  putting({ firm: ([, y]) => y <= high + GAP, holds: [] }).put([
    { called: 'it', shapes: skinsOf(parts), at: [0, 0, 0] },
  ]).problems;
/** What of a drawing hangs in the air if it stands on flat ground. */
export const aloftAlone = (parts: readonly Part[]): string[] => standing(parts, 0);

/** The earth is that high where the plants of a field stand, at least and at most. */
const EARTH = [0.2, 0.24] as const;
/** The same for a plant in its row. Whatever does not look out of the earth is never seen by anybody. */
export function aloftInRow(parts: readonly Part[]): string[] {
  const [least, most] = EARTH;
  const { high } = extentOf(skinsOf(parts));
  return high[1] > most ? standing(parts, least) : [`it lies below the earth, which is ${most} m high in its row`];
}
