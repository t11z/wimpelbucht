import { describe, expect, it } from 'vitest';
import { apply, check, dawnAt, type IslandContent, renew, type World } from '../src/index.ts';
import { content, Table } from './world.ts';

const [DAY, EVENING, NIGHT] = [10 * 60, 18 * 60, 21 * 60];
const isle = content.islands.nightisle as IslandContent;
const { dawn, lists } = isle;
if (!dawn) throw new Error('Nobody pulls up a morning there.');
const last = lists.findIndex(({ id }) => id === dawn.after);

/** Everything has been brought there but one thing, and mia has that in her hold. */
function nearly(names = ['mia']) {
  const table = new Table(names);
  for (const who of names) table.equip('nightisle', who).sail('nightisle', who);
  const [first, ...rest] = lists[last]?.orders ?? [];
  if (!first) throw new Error('Nothing is missing.');
  const there = table.at('nightisle');
  there.list = last;
  there.given = Object.fromEntries(rest.map(({ id, count }) => [id, { mia: count }]));
  table.give({ [first.good]: first.count }, 'nightisle');
  const finish = () => table.do({ do: 'deliver', order: first.id, count: first.count });
  return { table, there: () => table.at('nightisle'), finish };
}
const at = (table: Table, time: number) => {
  table.world.time = time;
  return dawnAt(content, table.world, 'nightisle');
};

describe('a morning where it is always night', () => {
  it('takes everything that is on the list for it', () => {
    const { table, finish } = nearly();
    expect(at(table, DAY)).toBeNull();
    expect(table.why({ do: 'dawn' })).toBe('not-yet');
    finish();
    expect(at(table, DAY)).toBe('now');
    expect(table.why({ do: 'dawn' })).toBeNull();
  });

  it('comes by day only, and there is a later one every other day', () => {
    const { table, finish } = nearly();
    finish();
    for (const time of [EVENING, NIGHT]) {
      expect(at(table, time)).toBe('later');
      expect(table.why({ do: 'dawn' })).toBe('not-yet');
    }
    at(table, DAY);
    table.do({ do: 'dawn' });
    table.sleep();
    expect(at(table, DAY)).toBe('now');
    table.do({ do: 'dawn' });
  });

  it('leaves something to talk about, once, and nothing else', () => {
    const { table, there, finish } = nearly(['mia', 'ben']);
    finish();
    // Not by bringing the last thing, or everybody would talk about something that nobody has seen yet.
    expect(there().traces).not.toContain(dawn.leaves);
    const before = structuredClone(table.world);
    expect(table.do({ do: 'dawn' })).toEqual([]);
    const traces = [...there().traces];
    expect(traces).toContain(dawn.leaves);
    there().traces = before.islands.nightisle?.traces ?? [];
    expect(table.world).toEqual(before);
    there().traces = traces;
    table.do({ do: 'dawn' }, 'ben');
    expect(there().traces).toEqual(traces);
  });

  it('is nowhere else, and nobody has one who is somewhere else', () => {
    const { table, finish } = nearly();
    finish();
    for (const id of Object.keys(content.islands))
      if (id !== 'nightisle') expect(dawnAt(content, table.world, id)).toBeNull();
    expect(dawnAt(content, table.world, 'nowhere')).toBeNull();
    table.sail('bay');
    expect(table.why({ do: 'dawn' })).toBe('not-yet');
    table.do({ do: 'sail', crew: null });
    expect(apply(content, table.world, 'mia', { do: 'dawn' }).ok).toBe(false);
  });

  it('is still there in a world that has been kept', () => {
    const { table, finish } = nearly();
    finish();
    table.do({ do: 'dawn' });
    const kept = renew(content, JSON.parse(JSON.stringify(table.world)) as World);
    expect(kept.islands.nightisle?.traces).toContain(dawn.leaves);
    expect(dawnAt(content, { ...kept, time: DAY }, 'nightisle')).toBe('now');
  });

  it('needs somebody for each thing that is said, and a list', () => {
    const errors = (more: Partial<NonNullable<IslandContent['dawn']>>) =>
      check({ ...content, islands: { ...content.islands, nightisle: { ...isle, dawn: { ...dawn, ...more } } } }).join(
        '\n',
      );
    expect(errors({})).toBe('');
    expect(errors({ after: 'lunch' })).toContain('nightisle');
    expect(errors({ pulls: 'nobody' })).toContain('nobody');
  });
});
