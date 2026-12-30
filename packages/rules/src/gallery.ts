/*
 * Those who live in the wild, and the gallery on the beach. In a world where a herring has a house of its
 * own nobody is eaten, sold or put into a tank. Whoever one gets to know is asked to sit for a portrait,
 * and then goes home. What fills up is the gallery, not a bucket.
 */
import type { ActionOf } from './actions.ts';
import { inSeason, phaseOf, skyOver } from './calendar.ts';
import type { Catalogue } from './catalogue.ts';
import { chance, seedOf } from './chance.ts';
import { blooms } from './garden.ts';
import { visit } from './people.ts';
import type { Creature, Haunt } from './schemas.ts';
import { ashore, bring, demand, earnStars, type Turn } from './turn.ts';
import type { Player, World } from './world.ts';

export const creatureOf = ({ gallery }: Catalogue, id: string): Creature | undefined =>
  gallery.creatures.find((creature) => creature.id === id);

export const hauntOf = ({ gallery }: Catalogue, id: string): Haunt | undefined =>
  gallery.haunts.find((haunt) => haunt.id === id);

/** Has a player met them before? */
export const isKnown = ({ sitters, portraits }: Player, id: string): boolean =>
  sitters.includes(id) || portraits.includes(id);

/** Somebody who is about right now. */
export interface Guest {
  haunt: string;
  spot: number;
  id: string;
}

/**
 * Everybody a player can meet on an island at this time of day. In the evening and at night others come,
 * and whoever one has met has gone to the easel or home. They are the same for everybody in the household,
 * and nobody takes one away from the other. Only the garden has as many guests as it has flowers.
 */
export function guestsOn(content: Catalogue, world: World, player: Player, island: string): Guest[] {
  const phase = phaseOf(content, world);
  return Object.entries(content.islands[island]?.haunts ?? {}).flatMap(([haunt, spots]) => {
    const room = hauntOf(content, haunt)?.blooms ? Math.min(spots, flowersIn(content, player)) : spots;
    return deal(content, world, island, haunt, spots)
      .slice(0, room)
      .flatMap((id, spot) =>
        id === null || player.visited.includes(spotOf(island, haunt, phase, spot)) ? [] : [{ haunt, spot, id }],
      );
  });
}

const spotOf = (island: string, haunt: string, phase: string, spot: number): string =>
  `${island}.${haunt}.${phase}.${spot}`;

const flowersIn = (content: Catalogue, { garden }: Player): number =>
  Object.values(garden.beds).filter((bed) => bed.colour !== null && blooms(content, bed)).length;

/** Draws a lot for every spot. Nobody is there twice, and on some there is nobody at all. */
function deal(content: Catalogue, world: World, island: string, haunt: string, spots: number): (string | null)[] {
  const { creatures, often, nobody } = content.gallery;
  const { season, weather } = skyOver(content, world, island);
  const phase = phaseOf(content, world);
  const roll = chance(seedOf(world.seed, 'guests', island, haunt, world.day, phase));
  const lots = creatures
    .filter(
      ({ at, seasons, phases, weather: skies }) =>
        at.includes(haunt) &&
        inSeason(seasons, season) &&
        (!phases || phases.includes(phase)) &&
        (!skies || skies.includes(weather)),
    )
    .map(({ id, stars }) => ({ id, count: often[stars - 1] ?? 0 }));
  return Array.from({ length: spots }, () => {
    let left = roll() * lots.reduce((all, { count }) => all + count, nobody);
    const n = lots.findIndex(({ count }) => {
      left -= count;
      return left < 0;
    });
    return lots.splice(n < 0 ? lots.length : n, 1)[0]?.id ?? null;
  });
}

/** Gets to know somebody. The first time they agree to be painted, later on they bring something. */
export function coax(turn: Turn, { haunt, spot }: ActionOf<'coax'>): void {
  const { content, world, by, player, news } = turn;
  const { id: at } = ashore(turn);
  const guest = guestsOn(content, world, player, at).find((one) => one.haunt === haunt && one.spot === spot);
  const creature = guest && creatureOf(content, guest.id);
  demand(creature, 'away');
  const { id, gives } = creature;
  const fresh = !isKnown(player, id);
  player.visited.push(spotOf(at, haunt, phaseOf(content, world), spot));
  news.push({ what: 'creature', who: by, id, fresh });
  if (fresh) player.sitters.push(id);
  else bring(turn, gives);
}

/** Everybody who waits at the easel is painted in one go, and is free to leave. */
export function portray(turn: Turn): void {
  const { content, by, player, news } = turn;
  visit(turn, content.gallery.by);
  const ids = player.sitters;
  demand(ids.length, 'empty');
  player.sitters = [];
  player.portraits.push(...ids);
  news.push({ what: 'portraits', who: by, ids });
  earnStars(
    turn,
    by,
    ids.reduce((all, id) => all + (creatureOf(content, id)?.stars ?? 0), 0),
  );
}
