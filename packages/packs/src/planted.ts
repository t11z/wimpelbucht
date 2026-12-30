import type { PieceContent } from '@wimpelbucht/rules';
import { checkAcross } from './across.ts';
import type { PieceArt } from './art.ts';
import { extentOf, skinsOf } from './extent.ts';
import type { Spot } from './island.ts';
import { checkSeats, checkSitting, type Neighbours, sweptBy, unreached } from './seats.ts';
import { type Obstacle, reach } from './way.ts';

/*
 * What is wrong with a piece that somebody can put up out of doors. Nobody knows where it is going to stand, and what is
 * going to stand beside it. So it keeps to its metres, one gets to its seats, and whoever swings there bumps into nothing.
 */

/** What is lower than this may stick out by so much on each side, and what is higher by so much. */
const [TALL, LOW, HIGH] = [2, 0.15, 1];
/** What one bumps into stays inside, give or take a hair. */
const HAIR = 0.02;
/** So much of the meadow around it is looked at. */
const ROOM = 2;
/** A meadow that never ends. */
const MEADOW: Neighbours = {
  ground: { inside: () => 100, high: () => 0, level: () => 0, sole: () => null, solid: [] },
  seen: () => undefined,
  walls: [],
};
const two = (v: number) => Number(v.toFixed(2));

export function checkPiece(art: PieceArt, about: PieceContent): string[] {
  const { parts, solid, lamps, seats, paint } = art;
  const { size, lights, tones, flower } = about;
  const out: string[] = [];
  if (Boolean(lights) !== Boolean(lamps))
    out.push(lights ? 'shines after dark, and has no lamp' : 'has a lamp, and nobody can put it out without "lights"');
  if (Boolean(tones) !== Boolean(paint))
    out.push(
      tones ? 'can be painted, and nobody knows which "paint" that changes' : 'has a "paint" that nobody can change',
    );
  if (flower) out.push('takes a flower, and so far nobody would see it');

  /** How far something reaches beyond its metres, to the side on which it is the most. */
  const beyond = (reach: readonly [number, number]) =>
    Math.max(...reach.map((far, n) => far - (size[n] as number) / 2));
  const reachOf = (skins: ReturnType<typeof skinsOf>): readonly [number, number] => {
    const { low, high } = extentOf(skins);
    return [Math.max(-low[0], high[0]), Math.max(-low[2], high[2])];
  };
  const skins = skinsOf(parts);
  const isLow = (skin: (typeof skins)[number]) => extentOf([skin]).low[1] < TALL;
  for (const [some, most, where] of [
    [skins.filter(isLow), LOW, ''],
    [skins.filter((skin) => !isLow(skin)), HIGH, ' high up'],
  ] as const) {
    const more = some.length ? beyond(reachOf(some)) : 0;
    if (more > most) out.push(`reaches ${two(more)} metres beyond its ${size.join(' by ')} metres${where}`);
  }
  const { round = [], boxes = [] } = solid ?? {};
  const wide = [
    ...round.map(({ x, z, r }) => [Math.abs(x) + r, Math.abs(z) + r] as const),
    ...boxes
      .filter(({ low = 0 }) => low < TALL)
      .map(({ x, z, w, d, turn = 0 }) => {
        const [s, c] = [Math.sin, Math.cos].map((way) => Math.abs(way((turn * Math.PI) / 180))) as [number, number];
        return [Math.abs(x) + w * c + d * s, Math.abs(z) + w * s + d * c] as const;
      }),
  ];
  if (wide.some((one) => beyond(one) > HAIR)) out.push('one bumps into something beyond its metres');

  out.push(...checkAcross(art));
  if (!seats) return out;
  const stand = { thing: about.id, at: [0, 0] as [number, number] };
  const own: Obstacle = { stand, solid: { round, boxes } };
  /** One comes over the meadow, from its front. */
  const far = Math.max(...size) / 2 + ROOM;
  const inside = ([x, z]: Spot) => far - Math.max(Math.abs(x), Math.abs(z));
  out.push(...checkSeats(art), ...checkSitting(stand, art, MEADOW));
  out.push(...unreached(stand, art, reach({ inside, away: 0 }, [own], [0, far])));
  for (const [n, seat] of seats.entries()) {
    const more = beyond(sweptBy(art, seat));
    if (more > LOW) out.push(`whoever is on seat ${n + 1} gets ${two(more)} metres beyond its metres`);
  }
  return out;
}
