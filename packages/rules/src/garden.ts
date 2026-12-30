/*
 * The garden beside the own house. It takes no plot, and nothing that is traded for a living grows in it:
 * flowers in all colours, and the wild fruit of the bay. Nothing ever withers. What blooms waits until
 * somebody picks it, and a plant whose season is over rests until it comes round again.
 */
import type { ActionOf } from './actions.ts';
import { inSeason, skyOver } from './calendar.ts';
import type { Catalogue } from './catalogue.ts';
import { chance, pick, seedOf } from './chance.ts';
import type { Colour, Plant } from './schemas.ts';
import { type Stock, sum } from './stock.ts';
import { atHome, bring, demand, pay, type Turn } from './turn.ts';
import type { Bed, Garden, Player, World } from './world.ts';
import type { Season } from './year.ts';

/* ------------------------------------------------------------------ what there is */

export const plantOf = ({ garden }: Catalogue, id: string): Plant | undefined =>
  garden.plants.find((plant) => plant.id === id);

export const colourOf = ({ garden }: Catalogue, id: string): Colour | undefined =>
  garden.colours.find((colour) => colour.id === id);

/** Flowers are goods. Their name is the plant and its colour. */
const nameOf = (plant: string, colour: string): string => `${plant}-${colour}`;

/** All flowers there are, kind after kind and each in all of its colours: the pages of the plant book. */
export const flowersOf = ({ garden }: Catalogue): { good: string; plant: string; colour: string }[] =>
  garden.plants
    .filter(({ fruit }) => !fruit)
    .flatMap(({ id }) =>
      garden.colours.map((colour) => ({ good: nameOf(id, colour.id), plant: id, colour: colour.id })),
    );

export const flowerOf = (content: Catalogue, good: string): { plant: string; colour: string } | undefined =>
  flowersOf(content).find((flower) => flower.good === good);

/** Beds that belong to a player. The garden starts small, and further rows are for sale. */
export const bedsOf = ({ garden, shop }: Catalogue, { owned }: Player): number =>
  garden.columns *
  Math.min(
    garden.most,
    owned.reduce((rows, ware) => rows + (shop[ware]?.rows ?? 0), garden.rows),
  );

/* ------------------------------------------------------------------ how it grows */

/** Is it in bloom, or does it bear fruit? */
export const blooms = ({ garden }: Catalogue, { grown }: Bed): boolean => grown >= garden.bloom;

/** Has anybody been able to see its colour yet? */
export const colourKnown = (content: Catalogue, bed: Bed): boolean => bed.known === true || blooms(content, bed);

export const growsNow = (content: Catalogue, { plant }: Bed, season: Season): boolean =>
  inSeason(plantOf(content, plant)?.seasons, season);

/** The beds in which something would be glad of some water today, by number. */
export function thirstyIn(content: Catalogue, world: World, { beds, wet }: Garden): number[] {
  const { season } = skyOver(content, world, content.start.home);
  const isThirsty = (bed: Bed) => !wet && !bed.wet && !blooms(content, bed) && growsNow(content, bed, season);
  return Object.entries(beds).flatMap(([n, bed]) => (isThirsty(bed) ? [Number(n)] : []));
}

/** Nights until it blooms if it gets water every day from now on, or if it never does. */
export const nightsLeft = ({ garden }: Catalogue, { grown }: Bed, watered: boolean): number =>
  Math.ceil(Math.max(0, garden.bloom - grown) / (watered ? 2 : 1));

/** The eight beds around a bed. */
const around = (columns: number, n: number): number[] =>
  [-1, 0, 1].flatMap((down) =>
    [-1, 0, 1].flatMap((right) => {
      const [x, y] = [(n % columns) + right, Math.floor(n / columns) + down];
      return (right || down) && x >= 0 && x < columns && y >= 0 ? [y * columns + x] : [];
    }),
  );

/** The flowers that could leave a seedling in a free bed: at least two of a kind, in bloom and in their season. */
export function parentsOf(content: Catalogue, { beds }: Garden, n: number, season: Season): Bed[] {
  if (beds[n]) return [];
  const near = around(content.garden.columns, n)
    .flatMap((next) => beds[next] ?? [])
    .filter((bed) => bed.colour !== null && blooms(content, bed) && growsNow(content, bed, season));
  return near.filter(({ plant }) => near.filter((other) => other.plant === plant).length > 1);
}

/** A seedling of two of them. Its colour is what a paint box makes of theirs, or that of one of them. */
function seedling({ garden }: Catalogue, parents: readonly Bed[], roll: () => number): Bed {
  const one = pick(roll, parents);
  const two = pick(
    roll,
    parents.filter((other) => other !== one && other.plant === one.plant),
  );
  const mix = garden.mixes.find(
    ({ of: [a, b] }) => [one, two].every(({ colour }) => colour === a || colour === b) && one.colour !== two.colour,
  );
  return { plant: one.plant, colour: mix?.gives ?? pick(roll, [one, two]).colour, grown: 0 };
}

/** What a night does to all gardens. It belongs to the day that has just ended, and the new one may begin with rain. */
export function growAll({ content, world, news }: Turn): void {
  const { start, garden: about } = content;
  const { season } = skyOver(content, world, start.home, -1);
  const rain = skyOver(content, world, start.home).weather === 'rain';
  for (const [who, player] of Object.entries(world.players)) {
    const { garden } = player;
    const roll = chance(seedOf(world.seed, 'garden', who, world.day));
    // The seedlings come from those that were in bloom by day.
    const young: Record<number, Bed> = {};
    const free = Array.from({ length: bedsOf(content, player) }, (_, n): [number, number] => [roll(), n]);
    for (const [, n] of free.sort(([a], [b]) => a - b)) {
      const parents = parentsOf(content, garden, n, season);
      if (!parents.length || Object.keys(young).length >= about.sprouts.most) continue;
      if (roll() < about.sprouts.chance) young[n] = seedling(content, parents, roll);
    }
    let opened = 0;
    for (const bed of Object.values(garden.beds)) {
      const wet = garden.wet || bed.wet;
      delete bed.wet;
      if (blooms(content, bed) || !growsNow(content, bed, season)) continue;
      bed.grown = Math.min(bed.grown + (wet ? 2 : 1), about.bloom);
      if (!blooms(content, bed)) continue;
      bed.known = true;
      opened += 1;
    }
    Object.assign(garden.beds, young);
    garden.wet = rain;
    const sprouts = Object.keys(young).length;
    if (opened || sprouts) news.push({ what: 'garden', who, blooms: opened, sprouts });
  }
}

/* ------------------------------------------------------------------ what one does there */

function bedAt(turn: Turn, n: number): Bed {
  atHome(turn);
  const bed = turn.player.garden.beds[n];
  demand(bed, 'empty');
  return bed;
}

/** One digs only where there is a bed. */
const within = ({ content, player }: Turn, n: number): void => demand(n < bedsOf(content, player), 'not-yet');

export function plant(turn: Turn, { bed: n, seed }: ActionOf<'plant'>): void {
  atHome(turn);
  const { content, world, by, player } = turn;
  within(turn, n);
  demand(!player.garden.beds[n], 'taken');
  const { plants, seeds } = content.garden;
  const about = plants.find((plant) => plant.seed === seed);
  demand(about, 'unknown');
  pay(turn, { [seed]: 1 });
  // Nobody can tell by looking at a bulb.
  const roll = chance(seedOf(world.seed, 'seed', by, world.day, n));
  player.garden.beds[n] = { plant: about.id, colour: about.fruit ? null : pick(roll, seeds), grown: 0 };
}

/** Waters one plant. What blooms or rests has no use for it. */
export function sprinkle(turn: Turn, { bed: n }: ActionOf<'sprinkle'>): void {
  const bed = bedAt(turn, n);
  const { content, world, player } = turn;
  demand(!player.garden.wet && !bed.wet, 'wet');
  demand(!blooms(content, bed), 'ripe');
  demand(growsNow(content, bed, skyOver(content, world, content.start.home).season), 'season');
  bed.wet = true;
}

/** What can be picked. */
/** What a bed gives right now. */
export const cropOf = (content: Catalogue, bed: Bed): Stock =>
  blooms(content, bed) ? (plantOf(content, bed.plant)?.fruit ?? { [nameOf(bed.plant, bed.colour ?? '')]: 1 }) : {};

export function pluck(turn: Turn, { bed: n }: ActionOf<'pluck'>): void {
  const bed = bedAt(turn, n);
  const { content } = turn;
  demand(blooms(content, bed), 'unripe');
  bring(turn, cropOf(content, bed));
  bed.grown = Math.max(0, content.garden.bloom - content.garden.again);
  bed.known = true;
}

/** Plants do not mind being moved, whatever they are doing. Two of them change places. */
export function shift(turn: Turn, { bed: n, to }: ActionOf<'shift'>): void {
  const bed = bedAt(turn, n);
  const { beds } = turn.player.garden;
  within(turn, to);
  demand(to !== n, 'taken');
  const other = beds[to];
  beds[to] = bed;
  if (other) beds[n] = other;
  else delete beds[n];
}

/** One flower drinks something that gives it another colour for good. */
export function tint(turn: Turn, { bed: n }: ActionOf<'tint'>): void {
  const bed = bedAt(turn, n);
  const { of, takes, gives } = turn.content.garden.tint;
  demand(bed.colour !== null, 'colour');
  demand(blooms(turn.content, bed), 'unripe');
  demand(bed.colour === of, 'colour');
  pay(turn, takes);
  bed.colour = gives;
}

/** Gives back what was planted, and what was in bloom with it. The colour is gone. */
export function uproot(turn: Turn, { bed: n }: ActionOf<'uproot'>): void {
  const bed = bedAt(turn, n);
  const about = plantOf(turn.content, bed.plant);
  demand(about, 'unknown');
  delete turn.player.garden.beds[n];
  bring(turn, sum(cropOf(turn.content, bed), { [about.seed]: 1 }));
}
