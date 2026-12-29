import { describe, expect, it } from 'vitest';
import { ROWS, renew, type World } from '../src/index.ts';
import { content, Table } from './world.ts';

describe('what somebody has in their hand', () => {
  it('comes from the store and goes back there', () => {
    const table = new Table().give({ umbrella: 1 });
    expect(table.why({ do: 'carry', good: null })).toBe('empty');
    expect(table.why({ do: 'carry', good: 'kite' })).toBe('missing');
    table.do({ do: 'carry', good: 'umbrella' });
    expect(table.who().hand).toBe('umbrella');
    expect(table.bay.store.umbrella).toBeUndefined();
    expect(table.why({ do: 'carry', good: 'umbrella' })).toBe('taken');
    // There is only one hand for it. The other one waves.
    table.do({ do: 'carry', good: 'stone' });
    expect(table.bay.store).toMatchObject({ umbrella: 1, stone: (content.start.store.stone ?? 0) - 1 });
    table.do({ do: 'carry', good: null });
    expect(table.bay.store.stone).toBe(content.start.store.stone);
    expect(table.who().hand).toBeNull();
  });

  it('is still there for everything else, but only once there is no other left', () => {
    const table = new Table();
    const bulbs = content.start.store.tulipbulb ?? 0;
    table.do({ do: 'carry', good: 'tulipbulb' });
    for (let bed = 0; bed < bulbs; bed += 1) {
      expect(table.who().hand).toBe('tulipbulb');
      table.do({ do: 'plant', bed, seed: 'tulipbulb' });
    }
    expect(table.who().hand).toBeNull();
    expect(table.why({ do: 'plant', bed: bulbs, seed: 'tulipbulb' })).toBe('missing');
  });

  it('goes along to another island and takes up no room in the boat', () => {
    const table = new Table().give({ umbrella: 1 });
    table.do({ do: 'carry', good: 'umbrella' });
    table.do({ do: 'sail', crew: null });
    expect(table.why({ do: 'carry', good: null })).toBe('at-sea');
    table.do({ do: 'land', at: 'norway' });
    expect(table.who()).toMatchObject({ hand: 'umbrella', hold: {} });
    table.do({ do: 'carry', good: null });
    expect(table.who()).toMatchObject({ hand: null, hold: { umbrella: 1 } });
    table.do({ do: 'carry', good: 'umbrella' });
    expect(table.who().hold).toEqual({});
  });

  it('can be eaten, if it is something to eat, and then it is gone', () => {
    const table = new Table().give({ doughnut: 2 });
    expect(table.why({ do: 'eat' })).toBe('empty');
    table.do({ do: 'carry', good: 'stone' });
    expect(table.why({ do: 'eat' })).toBe('inedible');
    table.do({ do: 'carry', good: 'doughnut' });
    table.do({ do: 'eat' });
    expect(table.who().hand).toBeNull();
    expect(table.bay.store.doughnut).toBe(1);
    for (const { id } of content.kitchen.dishes) expect(content.goods[id]?.eaten, id).toBeDefined();
  });

  it('takes no time and is no work', () => {
    const table = new Table().give({ doughnut: 1 });
    const { time } = table.world;
    table.do({ do: 'carry', good: 'doughnut' });
    table.do({ do: 'eat' });
    expect(table.world).toMatchObject({ time, today: [] });
  });
});

describe('a world from before anybody had hands', () => {
  it('starts with empty ones, and its fields have been watered as a whole', () => {
    const table = new Table().give({ driftwood: 9 });
    for (const plot of [0, 1]) table.do({ do: 'dig', plot });
    const old = structuredClone(table.world);
    Reflect.deleteProperty(old.players.mia ?? {}, 'hand');
    for (const [n, { use }] of (old.islands.bay?.plots ?? []).entries())
      if (use?.kind === 'field') Object.assign(use, { wet: n === 0 });
    const renewed = renew(content, old as World);
    expect(renewed.players.mia?.hand).toBeNull();
    const rows = renewed.islands.bay?.plots.map(({ use }) => (use?.kind === 'field' ? use.wet.length : null));
    expect(rows?.slice(0, 2)).toEqual([ROWS, 0]);
    // Whoever is up to date stays as they are.
    expect(renew(content, renewed)).toEqual(renewed);
  });
});
