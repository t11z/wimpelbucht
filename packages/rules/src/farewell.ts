import { contentsOf } from './belongings.ts';
import type { Catalogue } from './catalogue.ts';
import { cropOf, plantOf } from './garden.ts';
import { bill } from './house/bill.ts';
import { stepOut } from './sea.ts';
import { change, plus, type Stock, sum } from './stock.ts';
import { houseOf, inHand } from './turn.ts';
import type { World } from './world.ts';

/**
 * The world after somebody has moved away for good. Nobody loses anything by it: whatever was theirs lies in the store
 * at home, what they have built stays and belongs to everybody, and there is a free lot again.
 */
export function farewell(content: Catalogue, before: World, who: string): World {
  const world = structuredClone(before);
  const player = world.players[who];
  const store = world.islands[content.start.home]?.store;
  if (!player || !store) return world;
  const beds = Object.values(player.garden.beds).map((bed): Stock => {
    const seed = plantOf(content, bed.plant)?.seed;
    return sum(cropOf(content, bed), seed ? { [seed]: 1 } : {});
  });
  // The crate they came in goes with them.
  const [crate, house] = [content.start.house, player.house].map((text) => bill(houseOf(text), content.building));
  const { back } = change(house ?? {}, crate ?? {});
  const belongings = Object.values(player.used).map(contentsOf);
  plus(store, sum(player.hold, inHand(player), player.voyage?.tow ?? {}, back, ...beds, ...belongings));
  for (const { plots } of Object.values(world.islands))
    for (const plot of plots) if (plot.owner === who) plot.owner = null;
  world.today = world.today.filter((other) => other !== who);
  // Whoever sat in their boat goes on in the own one.
  stepOut(world, who);
  delete world.players[who];
  return world;
}
