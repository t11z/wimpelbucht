import { type Catalogue, merge } from '@wimpelbucht/rules';
import type { Pack } from './pack.ts';

/**
 * One catalogue of the game and the packs of a world. A pack only ever adds something. It knows the game and itself,
 * and no other pack, so any two of them get along. The order is the one in which a world has got its packs, and a
 * world remembers it.
 */
export function join(base: Catalogue, packs: readonly Pack[]): Catalogue {
  const names = packs.map(({ about }) => about.id);
  const again = names.find((name, n) => names.indexOf(name) < n);
  if (again) throw new Error(`Pack "${again}" is there twice.`);
  return merge(
    base,
    packs.map(({ content }) => content),
  );
}
