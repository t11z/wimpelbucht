import type { IslandContent } from '@wimpelbucht/rules';
import type { Drawing } from './art.ts';
import { around, type Footing } from './ground.ts';
import { besideHaunt, isPerch } from './haunts.ts';
import { listed } from './holes.ts';
import type { IslandArt, Spot } from './island.ts';
import type { SceneArt } from './peep.ts';
import { besideTrace, FOOT, WIDE } from './traces.ts';
import { GIRTH } from './way.ts';
import { weigh } from './weigh.ts';

/*
 * What there is to be seen of a case: three traces somewhere on the island, a sign with a number beside each of them, and
 * the holes in which one asks who has it.
 */

/** What lies on the ground may hang so high above it, or lie so deep in it. */
const GAP = 0.04;
/** How much the ground rises there with every metre, to the east and to the south. A trace lies on it just as slanted. */
function slopeAt(high: Footing['high'], [x, z]: Spot): Spot {
  const far = WIDE * 0.8;
  return [(high([x + far, z]) - high([x - far, z])) / (2 * far), (high([x, z + far]) - high([x, z - far])) / (2 * far)];
}

/** What lies there or has gone from there is a drawing, by its name. */
export const thingsOf = ({ signs, traces, gone }: NonNullable<IslandArt['cases']>) => ({
  laid: [...signs, ...Object.values(traces)],
  gone: Object.values(gone),
});

/* ------------------------------------------------------------------ whether all of it is there */

interface Around {
  things: Readonly<Record<string, Drawing>>;
  scenes: Readonly<Record<string, SceneArt>>;
  ground: Pick<Footing, 'inside' | 'high'>;
  /** Whether somebody or something needs a place, so many metres around it. Says what stands there. */
  taken: (spot: Spot, room: number) => string | undefined;
}
/** What is said if somebody is asked who has it, and if somebody is asked who has not. The rest is up to the hole. */
const [YES, NO] = [
  ['asks', 'yes', 'why', 'sorry'],
  ['asks', 'no', 'heard'],
];

export function checkCases(
  { cases: about }: Pick<IslandContent, 'cases'>,
  { cases, peeps }: Pick<IslandArt, 'cases' | 'peeps'>,
  { things, scenes, ground, taken }: Around,
): string[] {
  const out: string[] = [];
  const asks = (id: string) => (peeps[id]?.scenes ?? []).filter(({ scene }) => scenes[scene]?.asked);
  const suspects = Object.keys(about?.suspects ?? {});
  for (const id of Object.keys(peeps))
    if (!suspects.includes(id) && asks(id).length) out.push(`hole ${id}: nobody is ever asked anything in there`);
  if (!about || !cases) {
    if (about || cases) out.push(about ? 'nobody sees anything of its cases' : 'shows traces, and there is no case');
    return out;
  }
  const said = about.texts.de;
  const both = (what: string, wanted: readonly string[], there: object) => {
    const has = Object.keys(there);
    const [missing, idle] = [wanted.filter((id) => !has.includes(id)), has.filter((id) => !wanted.includes(id))];
    if (missing.length) out.push(`cases: nobody sees ${what} ${listed(missing)}`);
    if (idle.length) out.push(`cases: shows ${what} ${listed(idle)}, and there is no such thing`);
  };
  both('the trace of', [...new Set(Object.values(about.suspects).flatMap(({ is }) => is))], cases.traces);
  both('the spot', about.spots, cases.spots);
  both(
    'what has gone:',
    about.things.map(({ id }) => id),
    cases.gone,
  );

  for (const [id, one] of Object.entries(cases.spots)) {
    const tell = (problem: string) => void out.push(`cases, spot "${id}": ${problem}`);
    const { at } = one;
    if (ground.inside(at) < WIDE || ground.inside(besideTrace(one)) < FOOT) {
      tell('hangs over the rim');
      continue;
    }
    // It lies as slanted as the ground, and that is no more crooked than a trace is thick.
    const [east, south] = slopeAt(ground.high, at);
    const off = Array.from({ length: 12 }, (_, n) => {
      const [u, v] = around(n * 30, WIDE);
      return Math.abs(ground.high([at[0] + u, at[1] + v]) - ground.high(at) - u * east - v * south);
    });
    if (Math.max(...off) > GAP) tell(`the ground is ${Math.round(Math.max(...off) * 100)} cm crooked there`);
    const there = taken(at, WIDE) ?? taken(besideTrace(one), FOOT);
    if (there) tell(`lies in the middle of ${there}`);
  }

  for (const who of suspects) {
    const tell = (problem: string) => void out.push(`hole ${who}: ${problem}`);
    const peep = peeps[who];
    if (!peep) {
      tell('somebody may have it who lives there, and there is no such hole');
      continue;
    }
    const own = Object.keys(said?.suspects[who]?.lines ?? {});
    const heard = new Set<string>();
    for (const { scene } of peep.scenes) {
      const asked = scenes[scene]?.asked;
      if (!asked) {
        if (scenes[scene]) tell(`nobody can be asked anything in "${scene}"`);
        continue;
      }
      for (const [beats, needs, name] of [
        [asked.yes, YES, 'yes'],
        [asked.no, NO, 'no'],
      ] as const) {
        const lines = beats.flatMap(({ line }) => line ?? []);
        for (const line of lines) heard.add(line);
        for (const line of needs)
          if (lines.filter((one) => one === line).length !== 1) tell(`"${line}" is not said once if it is a ${name}`);
        const wrong = lines.filter((line) => !needs.includes(line) && !own.includes(line));
        if (wrong.length) tell(`nobody has written ${listed(wrong)}`);
      }
    }
    const idle = own.filter((line) => !heard.has(line));
    if (idle.length) tell(`nobody ever says ${listed(idle)} when asked`);
  }
  for (const thing of Object.values(cases.gone))
    if (things[thing] && !things[thing].parts.length) out.push(`cases: there is nothing to be seen of "${thing}"`);
  return out;
}

/** Whoever points at a trace does not want to touch somebody wild who sits right beside it. */
const APART = 1.4;
/** What is so much higher or lower is on another floor. */
const FLOOR = 2;

/**
 * Whoever comes for something else does not want to end up in the middle of a trace. goals: what one goes for, and where.
 * high: how high one stands there.
 */
export function inTheWay(
  { cases, haunts = {} }: Partial<Pick<IslandArt, 'cases' | 'haunts'>>,
  goals: readonly (readonly [string, Spot])[],
  high: Footing['high'] = () => 0,
): string[] {
  const sits = Object.entries(haunts).flatMap(([id, places]) =>
    places.map((place, n) => ({
      name: `${id} ${n + 1}`,
      at: isPerch(place) ? ([place.at[0], place.at[2]] as Spot) : place,
      floor: high(besideHaunt(place)),
    })),
  );
  return Object.entries(cases?.spots ?? {}).flatMap(([id, one]) => {
    const far = ([x, z]: Spot) => Math.hypot(x - one.at[0], z - one.at[1]);
    const names = goals.filter(([, at]) => far(at) < WIDE + GIRTH).map(([name]) => name);
    const wild = sits.filter(({ at, floor }) => far(at) < APART && Math.abs(floor - high(one.at)) < FLOOR);
    return [
      ...(names.length ? [`cases, spot "${id}": lies where one has to be for ${listed(names)}`] : []),
      ...wild.map(({ name }) => `cases, spot "${id}": lies right beside "${name}", where somebody wild turns up`),
    ];
  });
}

/** How heavy all of it is that lies around for one case at most. */
export function weightOfCase({ cases }: Pick<IslandArt, 'cases'>, things: Readonly<Record<string, Drawing>>): number {
  if (!cases) return 0;
  const weight = (thing: string) => (things[thing] ? weigh(things[thing]) : 0);
  const heaviest = Object.values(cases.traces)
    .map(weight)
    .sort((a, b) => b - a)
    .slice(0, cases.signs.length);
  return [...cases.signs.map(weight), ...heaviest].reduce((sum, one) => sum + one, 0);
}
