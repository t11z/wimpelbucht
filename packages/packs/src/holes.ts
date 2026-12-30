import type { IslandContent } from '@wimpelbucht/rules';
import { type Part, type Point, partsOf, type Thing } from './art.ts';
import { placing } from './extent.ts';
import type { Footing } from './ground.ts';
import type { IslandArt, Spot } from './island.ts';
import type { Asked, Beat, SceneArt } from './peep.ts';
import { beforeHole, CLOSE, GONE, holeAt, longOf, type Pose, poseAt, REST, STAGE } from './scene.ts';

/*
 * What is wrong with a hole that one can look into, and with what there is to be seen in there. A scene is a list of numbers,
 * and whoever writes them sees nothing of it. So nobody is sent somewhere without being there, speaks from behind the wall,
 * or does something that nobody would notice.
 */

/** Whoever looks in stands on the ground, and the middle of the hole is so high above it, at least and at most. */
const [LOW, HIGH] = [0.7, 1.3];
/** That is so close to a wall that nobody walks there. The game leads one there for the last bit, which is this long. */
const STEP = 0.5;
/** Whoever is as small as this is not there. */
const TINY = 0.03;
/** And whoever has got this large again is. */
const SEEN = 0.5;
/** Somebody who speaks may lean out of the hole so far. */
const OUT = 1;
/** What shows how somebody feels. */
const FEELS = ['speak', 'hop', 'wag', 'drip'];

const two = (v: number) => Number(v.toFixed(2));
export const listed = (all: readonly string[]) => all.map((one) => `"${one}"`).join(', ');

/** Everybody who has a part in a scene, and "" for whatever stands there. */
interface Actor {
  called: string;
  /** Whoever looks in, much smaller. */
  you: boolean;
  joints: ReadonlySet<string>;
  does: ReadonlySet<string>;
  lids: boolean;
  lamps: boolean;
  voice: boolean;
  at: readonly [number, number, number];
  size: number;
}
const NOBODY = { you: false, lids: false, lamps: false, voice: false, at: [0, 0, 0], size: 1 } as const;

function actorsOf({ set, cast }: SceneArt): Map<string, Actor> {
  const drawn = ({
    parts,
    moves = [],
    lamps,
  }: {
    parts: Part[];
    moves?: SceneArt['set']['moves'];
    lamps?: unknown;
  }) => {
    const all = [...partsOf(parts)];
    return {
      joints: new Set(all.flatMap((part) => (part.shape === 'joint' ? [part.id] : []))),
      does: new Set(moves.map(({ does }) => does)),
      lids: all.some(({ shape }) => shape === 'lid'),
      lamps: Boolean(lamps),
    };
  };
  return new Map<string, Actor>([
    ['', { ...NOBODY, called: 'what stands there', ...drawn(set) }],
    ...Object.entries(cast).map(([name, one]): [string, Actor] => {
      const { at, size } = one;
      const called = `"${name}"`;
      if ('you' in one) return [name, { ...NOBODY, called, you: true, joints: new Set(), does: new Set(), at, size }];
      return [name, { ...NOBODY, called, ...drawn(one), voice: Boolean(one.voice), at, size }];
    }),
  ]);
}

type Told = Pick<Beat, 'does' | 'by' | 'line'>;
/** One way in which a scene can go: what is the case before, and its beats. where: what each of them is called. */
function checkPlay(
  actors: ReadonlyMap<string, Actor>,
  first: Told,
  beats: readonly Beat[],
  where: readonly [first: string, beat: string],
  out: string[],
): void {
  /** Where everybody is by now, and each of their joints. */
  const poses = new Map<string, Pose>();
  const beat = (called: string, { does, by, line }: Told, long: number) => {
    const tell = (problem: string) => void out.push(`${called}: ${problem}`);
    const sent = new Set<string>();
    for (const { who = '', joint, keys, every, feels, act, shines, asleep, looks } of does) {
      const one = actors.get(who);
      if (!one) {
        tell(`there is no "${who}"`);
        continue;
      }
      const { called, you, joints, does: can, lids, lamps } = one;
      if (joint && !joints.has(joint)) tell(`${called} has no joint "${joint}"`);
      if (act && !you) tell(`${called} cannot "${act}", only whoever looks in can do that`);
      if (feels && !you && !lids && !FEELS.some((move) => can.has(move)))
        tell(`${called} is ${feels}, and nothing of it shows that`);
      if (shines !== undefined && !lamps) tell(`${called} has no lamp`);
      if (asleep !== undefined && !lids) tell(`${called} has no lids to shut`);
      if (looks && !can.has('look')) tell(`${called} has no eyes that could look somewhere`);
      if (!keys) continue;
      const target = joint ? `"${joint}" of ${called}` : called;
      const id = `${who} ${joint ?? ''}`;
      if (sent.has(id)) tell(`${target} is sent somewhere twice, and only goes there the last time`);
      sent.add(id);
      const last = Math.max(...keys.map(({ when }) => when[1]));
      if (every && last > every) tell(`${target} begins anew after ${every} seconds, and needs ${last}`);
      poses.set(id, poseAt(poses.get(id) ?? REST, keys, every ? long % every : long));
    }
    if (by === undefined) return;
    const one = actors.get(by);
    if (!line) tell(`"${by}" speaks, and says nothing`);
    if (!one) tell(`there is no "${by}"`);
    else if (!one.voice) tell(`"${by}" has no voice`);
    if (!one) return;
    const { at, size } = poses.get(`${by} `) ?? REST;
    const [x, y, z] = [one.at[0] + at[0], one.at[1] + at[1], one.at[2] + at[2]];
    const { wide, up, down, deep } = STAGE;
    if (Math.abs(x) > wide || y > up || y < -down || z < -deep || z > OUT || one.size * size < TINY)
      tell(`"${by}" speaks, and is not to be seen at [${[x, y, z].map(two).join(', ')}]`);
  };
  beat(where[0], first, 0);
  for (const [n, one] of beats.entries()) beat(`${where[1]} ${n + 1}`, one, longOf(one));
}

/** Everywhere what has gone may stand. Whoever has it with them may be somewhere else every day. */
function placesOf({ on, at }: Asked['gone'], cast: SceneArt['cast']): Point[] {
  const one = on === undefined ? undefined : cast[on];
  if (!one || 'you' in one) return [at];
  const { turn = 0, size, days } = one;
  const r = typeof turn === 'number' ? ([0, turn, 0] as const) : turn;
  const there = ({ at: far, size: more }: Pose): Point => {
    const p: Point = [one.at[0] + far[0], one.at[1] + far[1], one.at[2] + far[2]];
    const s = size * more;
    return [...placing({ p, r, s: [s, s, s] })({ at, axes: [] }).at];
  };
  return [REST, ...(days?.keys ?? []).map(({ when }) => poseAt(REST, days?.keys ?? [], when[1]))].map(there);
}

export function checkScene(scene: SceneArt): string[] {
  const { cast, dark, tune, catching, asked } = scene;
  const out: string[] = [];
  const actors = actorsOf(scene);
  for (const [name, one] of Object.entries(cast)) {
    const { every, keys } = ('days' in one && one.days) || { every: 0, keys: [] };
    const last = keys.at(-1)?.when[1] ?? 0;
    if (last > every) out.push(`"${name}" gets where they go on day ${last}, and it begins anew every ${every} days`);
  }
  checkPlay(actors, dark, scene.beats, ['in the dark', 'beat'], out);
  if (asked) {
    const { on, at, size } = asked.gone;
    checkPlay(actors, asked, asked.no, ['when asked', 'when asked, no'], out);
    const found: Actor = { ...NOBODY, called: 'what has gone', joints: new Set(), does: new Set(), at, size };
    checkPlay(new Map([...actors, [GONE, found]]), asked, asked.yes, ['when asked', 'when asked, yes'], out);
    const holds = on === undefined ? undefined : cast[on];
    if (on !== undefined && (!holds || 'you' in holds)) out.push(`what has gone is with "${on}", who is not there`);
    const shown = asked.yes.some(({ does }) =>
      does.some(({ who, keys }) => who === GONE && keys?.some(({ size: large = 0 }) => large >= SEEN)),
    );
    if (!shown) out.push('nobody ever shows what has gone');
    const { wide, up, down, deep } = STAGE;
    for (const [x, y, z] of placesOf(asked.gone, cast))
      if (Math.abs(x) + size / 2 > wide || y + size > up || y < -down || z < -deep || z > 0)
        out.push(`what has gone is not to be seen at [${[x, y, z].map(two).join(', ')}]`);
  }
  const beats = [...scene.beats, ...(asked?.yes ?? []), ...(asked?.no ?? [])];

  const speaks = new Set(beats.flatMap(({ by }) => by ?? []));
  for (const [name, { called, voice, does }] of actors) {
    if (voice && !speaks.has(name)) out.push(`${called} has a voice, and never says a word`);
    if (does.has('speak') && !voice) out.push(`${called} opens a mouth, and has no voice`);
  }
  const heard = new Set<string>([
    ...(dark.make ? [dark.make] : []),
    ...beats.flatMap(({ sounds }) => sounds.map(({ make }) => make)),
  ]);
  if (heard.has('tune') && !tune) out.push('somebody sings, and there is no tune');
  if (tune && !heard.has('tune')) out.push('has a tune that nobody sings');
  if (catching && !tune) out.push('is something one does not get out of their head, and there is no tune');
  return [...new Set(out)];
}

/** The names of all lines that a scene needs from the hole through which one sees it. */
const linesOf = ({ dark, beats }: SceneArt): string[] => [dark.line, ...beats.flatMap(({ line }) => line ?? [])];

/** Every hole of an island: whether one gets to see what is in there, and whether everything there is to say is there. */
export function checkPeeps(
  { texts }: Pick<IslandContent, 'texts'>,
  { peeps }: Pick<IslandArt, 'peeps'>,
  { things, scenes }: { things: Readonly<Record<string, Thing>>; scenes: Readonly<Record<string, SceneArt>> },
  ground: Pick<Footing, 'inside' | 'high'>,
): string[] {
  const out: string[] = [];
  const about = texts.de.peeps;
  for (const id of Object.keys(about))
    if (!peeps[id]) out.push(`says what is in "${id}", and one cannot look in there`);
  for (const [id, peep] of Object.entries(peeps)) {
    const tell = (problem: string) => void out.push(`hole ${id}: ${problem}`);
    const said = about[id];
    if (!said) tell('nobody knows who lives in there');
    const hole = things[peep.thing]?.hole;
    if (things[peep.thing] && !hole) tell(`there is no hole in "${peep.thing}"`);
    if (hole) {
      const spot: Spot = beforeHole(peep, hole);
      const high = holeAt(peep, hole)[1] - ground.high(spot);
      if (ground.inside(spot) < 0) tell('there is no ground to stand on in front of it');
      else if (high < LOW || high > HIGH)
        tell(`is ${two(high)} m above the ground, and one looks in between ${LOW} and ${HIGH} m`);
      if (peep.tips !== undefined && !hole.name) tell(`its sheet hangs crooked, and "${peep.thing}" has none`);
    }
    const later = peep.scenes.some(({ when }) => when?.seen);
    if (said && later !== Boolean(said.news))
      tell(
        later
          ? 'there is something else in there as soon as one has seen all others, and no "news" say so'
          : 'has "news", and nothing in there waits until one has seen all others',
      );
    for (const { own, when } of peep.scenes)
      if (own && !(when?.seen && hole?.name))
        tell(
          'gets the name of whoever looks in, and that needs a sheet and has to wait until all others have been seen',
        );
    if (!said) continue;
    const needs = new Set(peep.scenes.flatMap(({ scene }) => (scenes[scene] ? linesOf(scenes[scene]) : [])));
    const missing = [...needs].filter((line) => said.lines[line] === undefined);
    const idle = Object.keys(said.lines).filter((line) => !needs.has(line));
    if (missing.length) tell(`nobody has written ${listed(missing)}`);
    if (idle.length) tell(`nobody ever says ${listed(idle)}`);
  }
  return out;
}
/** Where one comes from to each of them. The last step to a wall, close to it, is not something one could do on foot. */
export const lookingIn = (
  { peeps }: Pick<IslandArt, 'peeps'>,
  things: Readonly<Record<string, Thing>>,
): [string, Spot][] =>
  Object.entries(peeps).flatMap(([id, peep]): [string, Spot][] => {
    const hole = things[peep.thing]?.hole;
    return hole ? [[`hole ${id}`, beforeHole(peep, hole, CLOSE + STEP)]] : [];
  });
