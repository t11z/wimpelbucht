import { describe, expect, it } from 'vitest';
import { newWorld, renew } from '../src/index.ts';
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
