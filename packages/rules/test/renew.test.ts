import { describe, expect, it } from 'vitest';
import { newWorld, received, renew } from '../src/index.ts';
import { content, Table } from './world.ts';

describe('an island that has grown since a world was saved', () => {
  it('has its new plots there as well, and what stands on the old ones stays', () => {
    const table = new Table().give({ driftwood: 9 });
    table.do({ do: 'dig', plot: 0 });
    const saved = structuredClone(table.world);
    const plots = newWorld(content, 1).islands.bay?.plots.length ?? 0;
    saved.islands.bay?.plots.splice(2);
    const { bay } = renew(content, saved).islands;
    expect(bay?.plots).toHaveLength(plots);
    expect(bay?.plots[0]).toEqual(table.bay.plots[0]);
    expect(bay?.plots.at(-1)).toEqual({ owner: null, use: null });
  });
});

describe('a world to which a pack comes', () => {
  const { norway, ...before } = content.islands;
  if (!norway) throw new Error('no island to come');

  it('has its island from then on, remembers it, and is the same otherwise', () => {
    const table = new Table(['mia'], { ...content, islands: before }).give({ driftwood: 9 });
    table.do({ do: 'dig', plot: 0 });
    const world = received(content, table.world, ['north']);
    expect(world.islands.norway).toEqual(newWorld(content, table.world.seed).islands.norway);
    expect({ ...world, packs: [], islands: { ...table.world.islands } }).toEqual(table.world);
    expect(world.islands.bay).toEqual(table.bay);
    expect(world.packs).toEqual(['north']);
  });

  it('remembers them all in the order in which they came', () => {
    const first = received(content, newWorld(content, 3), ['b']);
    expect(received(content, first, ['c', 'a']).packs).toEqual(['b', 'c', 'a']);
    expect(received(content, first, []).packs).toEqual(['b']);
  });
});
