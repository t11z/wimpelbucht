import { describe, expect, it } from 'vitest';
import { amount, farewell, freeLot, sum } from '../src/index.ts';
import { content, Table } from './world.ts';

const PLENTY = {
  driftwood: 90,
  stone: 90,
  reed: 90,
  plank: 200,
  tile: 40,
  glass: 60,
  blanket: 20,
  paint: 30,
  flax: 40,
};
const HOUSE = content.houses.long?.house ?? '';

describe('somebody who moves away', () => {
  it('leaves everything that was theirs to the others', () => {
    const table = new Table(['mia', 'ben']).give(PLENTY);
    const before = sum(table.bay.store);
    table.do({ do: 'build', house: HOUSE }, 'ben');
    table.do({ do: 'load', goods: { reed: 3 } }, 'ben');
    table.do({ do: 'carry', good: 'stone' }, 'ben');
    table.do({ do: 'plant', bed: 0, seed: 'tulipbulb' }, 'ben');
    for (const good of ['plank', 'reed', 'tulipbulb'])
      expect(amount(table.bay.store, good), good).toBeLessThan(amount(before, good));
    const world = farewell(content, table.world, 'ben');
    expect(Object.keys(world.players)).toEqual(['mia']);
    expect(world.islands.bay?.store).toEqual(before);
    // The world that was handed in stays as it is.
    expect(Object.keys(table.world.players)).toEqual(['mia', 'ben']);
  });

  it('leaves what they have built, and a free lot', () => {
    const table = new Table(['mia', 'ben']).give(PLENTY);
    table.do({ do: 'dig', plot: 0 }, 'ben');
    Object.assign(table.bay.plots[1] ?? {}, { owner: 'ben' });
    expect(freeLot(content, table.world)).toBe(2);
    const world = farewell(content, table.world, 'ben');
    expect(world.islands.bay?.plots[0]?.use?.kind).toBe('field');
    expect(world.islands.bay?.plots[1]?.owner).toBeNull();
    expect(world.today).toEqual([]);
    expect(freeLot(content, world)).toBe(1);
  });

  it('does not change a world they have never been to', () => {
    const table = new Table();
    expect(farewell(content, table.world, 'nobody')).toEqual(table.world);
  });
});
