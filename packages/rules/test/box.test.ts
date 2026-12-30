import { describe, expect, it } from 'vitest';
import { Game, whim } from '../scripts/bots.ts';
import { chance, newWorld, packsOf, unboxed, type World } from '../src/index.ts';
import { content } from './world.ts';

/** What somebody has played on their own for a while, with full stores. */
function lived(seed: number, deeds = 1500): World {
  const roll = chance(seed);
  const game = new Game(content, 'me', newWorld(content, seed));
  for (const { store } of Object.values(game.world.islands))
    for (const good of Object.keys(content.goods)) store[good] = 40;
  const houses = Object.values(content.houses).map(({ house }) => house);
  for (let n = 0; n < deeds; n += 1) game.try(whim(game, roll, houses));
  return game.world;
}
/** As it arrives at the server. */
const sent = (world: World): World => JSON.parse(JSON.stringify(world));

describe('the packs a bay needs', () => {
  it('are known before anything else in the box is looked at', () => {
    expect(packsOf({ packs: ['treehouse', 'night'], whatever: 1 })).toEqual(['treehouse', 'night']);
  });
  it('are none in a bay from before there were any', () => {
    expect(packsOf({ day: 7 })).toEqual([]);
  });
  it.each([
    ['nothing', null],
    ['a list of something else', { packs: [7] }],
    ['no list', { packs: 'treehouse' }],
    ['a folder', { packs: ['../treehouse'] }],
    ['far too many', { packs: Array.from({ length: 101 }, (_, n) => `pack${n}`) }],
  ])('are not known if there is %s', (_, saved) => {
    expect(packsOf(saved)).toBe(null);
  });
});

describe('a bay that moves in with a household', () => {
  const world = lived(5);

  it('comes along as it was, and nobody is in it yet', () => {
    const brought = unboxed(content, sent(world));
    if (!brought.ok) throw new Error(brought.why);
    const me = { ...world.players.me, present: false, asleep: false, resting: null };
    expect(brought.world).toEqual({ ...world, players: { me } });
  });

  it('gets what has been added since', () => {
    const old = sent(world) as unknown as { players: { me: Record<string, unknown> }; feasts?: unknown };
    delete old.feasts;
    delete old.players.me.drawing;
    const brought = unboxed(content, old);
    expect(brought.ok && brought.world.feasts).toEqual({});
    expect(brought.ok && brought.world.players.me?.drawing).toBe(null);
  });

  it('stays outside if there is something in it that nobody here knows', () => {
    const later = sent(world);
    Object.assign(later.islands.bay?.store ?? {}, { moonstone: 2 });
    expect(unboxed(content, later)).toEqual({ ok: false, why: 'strange' });
  });

  it.each([
    ['nothing', null],
    ['a word', 'hello'],
    ['a list', []],
    ['an empty box', {}],
  ])('is none if it is %s', (_, saved) => {
    expect(unboxed(content, saved)).toEqual({ ok: false, why: 'broken' });
  });

  it.each<[string, (world: World) => unknown]>([
    ['a number is a word', (w) => Object.assign(w, { day: '7' })],
    ['there is less than nothing of a good', (w) => Object.assign(w.islands.bay?.store ?? {}, { plank: -7 })],
    ['a player is missing', (w) => Object.assign(w, { players: {} })],
    ['somebody lives beyond the last lot', (w) => Object.assign(w.players.me ?? {}, { lot: 99 })],
    ['two share a lot', (w) => Object.assign(w.players, { you: w.players.me })],
    ['the house cannot stand', (w) => Object.assign(w.players.me ?? {}, { house: 'nothing of the kind' })],
    ['a name is markup', (w) => Object.assign(w.players.me ?? {}, { feats: ['<b>'] })],
    ['there is something nobody has asked for', (w) => Object.assign(w, { more: true })],
    ['a player has the name of something else', (w) => Object.assign(w, { players: { constructor: w.players.me } })],
  ])('is broken if %s', (_, spoil) => {
    const spoiled = sent(world);
    spoil(spoiled);
    expect(unboxed(content, spoiled)).toEqual({ ok: false, why: 'broken' });
  });
});
