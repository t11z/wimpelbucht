/*
 * Cooking. Three things go into the pot on the own stove, and something to eat comes of them, whatever they are:
 * nothing is ever spoiled. A pot that is put up at the evening fire is for everybody who sits there.
 */
import type { ActionOf } from './actions.ts';
import type { Catalogue } from './catalogue.ts';
import { chance, pick, seedOf } from './chance.ts';
import { unpack } from './house/share.ts';
import { firstTime, homeNow, whereabouts } from './people.ts';
import type { Dish } from './schemas.ts';
import { sum } from './stock.ts';
import { atHome, bring, demand, earnStars, pay, type Turn } from './turn.ts';
import type { World } from './world.ts';

export const dishCalled = ({ kitchen }: Catalogue, id: string): Dish | undefined =>
  kitchen.dishes.find((dish) => dish.id === id);

/** What comes of three things: the first dish in the book that they fit into, in whatever order they went into the pot. */
export function dishOf({ kitchen }: Catalogue, of: readonly string[]): Dish | undefined {
  const things = of.flatMap((good) => kitchen.ingredients.find(({ id }) => id === good) ?? []);
  if (things.length < of.length) return undefined;
  const fits = ([slot, ...slots]: readonly string[], left: typeof things): boolean =>
    slot === undefined
      ? !left.length
      : left.some(
          ({ id, kind }, n) => (slot === 'any' || slot === id || slot === kind) && fits(slots, left.toSpliced(n, 1)),
        );
  return kitchen.dishes.find((dish) => fits(dish.of, things));
}

/** Is there anything in this house to cook on? */
export const hasStove = (house: string): boolean => unpack(house)?.things.some(({ what }) => what === 'stove') ?? false;

export function cook(turn: Turn, { of }: ActionOf<'cook'>): void {
  atHome(turn);
  const { content, by, player, news } = turn;
  demand(hasStove(player.house), 'stove');
  const dish = dishOf(content, of);
  demand(dish, 'unknown');
  pay(turn, sum(...of.map((good) => ({ [good]: 1 }))));
  const fresh = !player.cooked.includes(dish.id);
  news.push({ what: 'dish', who: by, id: dish.id, fresh });
  bring(turn, { [dish.id]: 1 });
  if (!fresh) return;
  player.cooked.push(dish.id);
  earnStars(turn, by, dish.stars);
}

/** Everybody who sits at the evening fire right now. */
export const guestsAtFire = (content: Catalogue, world: World): string[] =>
  Object.keys(content.homes).filter((who) => {
    const { island, place, habit } = whereabouts(content, world, who) ?? {};
    return island === content.start.home && place !== 'away' && habit === content.kitchen.fire;
  });

/**
 * One pot an evening, and everybody at the fire has a bowl of it. For those whose favourite it is that is as good
 * as a present. Somebody returns the favour and tells how to cook something that is not in the player's book yet.
 */
export function serve(turn: Turn, { good }: ActionOf<'serve'>): void {
  const island = atHome(turn);
  const { content, world, by, player, news } = turn;
  demand(dishCalled(content, good), 'unknown');
  const guests = guestsAtFire(content, world);
  demand(guests.length, 'fire');
  demand(island.pot === null, 'enough');
  pay(turn, { [good]: 1 });
  island.pot = good;
  const glad = guests.filter((who) => homeNow(content, world, who)?.loves.includes(good));
  const roll = chance(seedOf(world.seed, 'recipe', by, world.day));
  const secret = content.kitchen.dishes.filter(({ id }) => ![...player.cooked, ...player.recipes].includes(id));
  const recipe = secret.length ? pick(roll, secret).id : null;
  if (recipe !== null) player.recipes.push(recipe);
  news.push({ what: 'meal', who: by, good, guests, glad, recipe, teller: pick(roll, guests) });
  for (const who of glad) if (firstTime(player, who, good)) earnStars(turn, by, 1);
}
