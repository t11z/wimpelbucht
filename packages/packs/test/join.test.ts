import { apply, dishOf, check as fits, newWorld, renew, type World } from '@wimpelbucht/rules';
import { describe, expect, it } from 'vitest';
import { check, grown, join } from '../src/index.ts';
import { base, changed, packOf, twin } from './sample.ts';

const pack = packOf();
const both = join(base, [pack]);

describe('the game with a pack', () => {
  it('has everything of both, and the game itself stays as it is', () => {
    const before = JSON.stringify(base);
    expect(join(base, [])).toEqual(base);
    expect(Object.keys(both.goods)).toEqual([...Object.keys(base.goods), ...Object.keys(pack.content.goods)]);
    expect(both.start.charted).toEqual([...base.start.charted, 'sample.isle']);
    expect(JSON.stringify(base)).toBe(before);
  });

  it('cooks every dish it could cook before, out of the same pot', () => {
    const things = base.kitchen.ingredients.map(({ id }) => id);
    for (const one of things)
      for (const two of things)
        for (const three of things) {
          const pot = [one, two, three] as const;
          expect(dishOf(both, [...pot])?.id).toBe(dishOf(base, [...pot])?.id);
        }
    expect(dishOf(both, ['sample.moss', 'nut', 'sample.moss'])?.id).toBe('sample.mosssoup');
  });

  it('gives a world that has been there for a while a new island, and leaves everything else alone', () => {
    let world: World = newWorld(base, 7);
    const act = (content: typeof base, action: Parameters<typeof apply>[3]) => {
      const outcome = apply(content, world, 'mia', action);
      if (!outcome.ok) throw new Error(outcome.reason);
      world = outcome.world;
    };
    act(base, { do: 'come' });
    act(base, { do: 'gather', source: 'driftwood', spot: 0 });
    const before = structuredClone(world);
    world = renew(both, world);
    const { 'sample.isle': isle, ...others } = world.islands;
    expect(isle?.plots).toEqual([]);
    expect({ ...world, islands: others }).toEqual(before);
    // And one can sail there.
    act(both, { do: 'sail', crew: null });
    act(both, { do: 'land', at: 'sample.isle' });
    act(both, { do: 'gather', source: 'sample.coil', spot: 1 });
  });

  it('remembers in which order the packs have come', () => {
    const other = twin('other', -640, 300);
    const ids = (packs: Parameters<typeof join>[1]) => join(base, packs).kitchen.dishes.map(({ id }) => id);
    expect(ids([pack, other]).slice(0, 2)).toEqual(['sample.mosssoup', 'other.mosssoup']);
    expect(ids([other, pack]).slice(0, 2)).toEqual(['other.mosssoup', 'sample.mosssoup']);
    expect(() => join(base, [pack, { ...other, about: { ...other.about, id: 'sample' } }])).toThrow('there twice');
    const thief = { ...other, content: { ...other.content, goods: pack.content.goods } };
    expect(() => join(base, [pack, thief])).toThrow('goods: "sample.rope" is there twice.');
  });

  it('may rely on a pack that ships with it', () => {
    // As if beams were to be had on the island of the pack only. Every house with a second storey needs them.
    const { norway } = base.islands;
    if (!norway) throw new Error('No Norway.');
    const trades = norway.trades.filter(({ gives }) => !gives.beam);
    const bare = { ...base, islands: { ...base.islands, norway: { ...norway, trades } } };
    expect(fits(bare).join()).toContain('nobody can get hold of "beam"');
    const shipped = packOf(
      changed('islands/isle.json', ({ trades }) => trades.push({ ...trades[0], id: 'beams', gives: { beam: 3 } })),
    );
    expect(check(bare, shipped)).toEqual([]);
    // From here on both of them together are the game, and whatever comes later is checked against that.
    const game = join(bare, [shipped]);
    expect(fits(game)).toEqual([]);
    expect(check(game, twin('other', -640, 300))).toEqual([]);
  });

  it('gets a chart that is large enough, square by square', () => {
    const edges = { left: -600, right: 600, top: -600, bottom: 360 };
    expect(grown(edges, [{ x: 500, z: 0 }])).toEqual(edges);
    expect(grown(edges, [{ x: 541, z: 0 }])).toEqual({ ...edges, right: 840 });
    expect(grown(edges, [{ x: -1000, z: 320 }])).toEqual({ ...edges, left: -1080, bottom: 600 });
    expect(both.sea.world).toEqual({ ...base.sea.world, right: 840 });
  });
});
