/*
 * What somebody has in their hand. It is one thing out of the store or the hold, and it stays one like any other:
 * whoever builds, plants or trades uses it up as well once there is no other left. What is only done for fun with it
 * the rules do not know. An open umbrella changes nothing in the world, and what is eaten is gone.
 */
import type { ActionOf } from './actions.ts';
import { ashore, bring, demand, pay, type Turn } from './turn.ts';

/** Takes something into the hand, or puts away what is in it. What was in it before goes back. */
export function carry(turn: Turn, { good }: ActionOf<'carry'>): void {
  ashore(turn);
  const { player } = turn;
  const before = player.hand;
  demand(good !== before, good === null ? 'empty' : 'taken');
  if (good !== null) pay(turn, { [good]: 1 });
  player.hand = good;
  if (before !== null) bring(turn, { [before]: 1 });
}

/** Eats it. It does no good and no harm, it only tastes. */
export function eat(turn: Turn): void {
  ashore(turn);
  const { content, player } = turn;
  demand(player.hand !== null, 'empty');
  demand(content.goods[player.hand]?.eaten, 'inedible');
  player.hand = null;
}
