import { describe, expect, it } from 'vitest';
import { answersFor } from '../scripts/bots.ts';
import {
  type Catalogue,
  check,
  FEAST,
  homeNow,
  homeOf,
  homeTalk,
  isMet,
  newRun,
  whereabouts,
  wishesOn,
} from '../src/index.ts';
import { content, Table } from './world.ts';

const { moved, quests } = content;
const flora = moved.flora;
const quest = quests[flora?.after ?? ''];
if (!flora || !quest) throw new Error('Flora stays in her tent.');
const { id, island, leaves } = quest;
const [DAY, EVENING] = [8 * 60, 18 * 60];

const visit = (...names: string[]) => {
  const table = new Table(names.length ? names : ['mia']);
  for (const name of Object.keys(table.world.players)) table.sail(island, name);
  return table;
};
/** The next step with the first answers that lead anywhere. */
const step = (table: Table, by = 'mia') => {
  const run = table.who(by).quests[id];
  const talk = quest.talks[quest.steps[run?.step ?? 0]?.talk ?? ''] ?? {};
  return { do: 'step', quest: id, answers: answersFor(talk, table.at(island).traces) } as const;
};
const where = ({ content: all, world }: Table) => whereabouts(all, world, 'flora');
/** Back to the bay and out again with her on board. */
const fetch = (table: Table, by = 'mia') => {
  table.sail('bay', by);
  for (let day = 0; where(table)?.place === 'away'; day += 1) {
    if (day > 5) throw new Error('She never comes back.');
    table.sleep(...Object.keys(table.world.players));
  }
  table.sail(island, by, 'flora');
};
const home = (...names: string[]) => {
  const table = visit(...names);
  table.do(step(table));
  fetch(table);
  table.do(step(table));
  return table;
};

describe('somebody who comes home', () => {
  it('lives where they have always lived until somebody brings them', () => {
    const table = visit();
    expect(where(table)?.island).toBe('bay');
    expect(homeNow(content, table.world, 'flora')).toBe(content.homes.flora);
    expect(table.do(step(table))).not.toContainEqual(expect.objectContaining({ what: 'stars' }));
    expect(table.why(step(table))).toBe('not-yet');
    // Somebody else on board does not help.
    table.sail('bay');
    table.sail(island, 'mia', 'bolle');
    expect(table.why(step(table))).toBe('not-yet');
    fetch(table);
    expect(where(table)).toMatchObject({ island, place: 'along' });
    expect(table.do(step(table))).toContainEqual({ what: 'stars', who: 'mia', count: quest.reward.stars });
    expect(table.at(island).traces).toContain(leaves);
  });

  it('stays there from then on, and goes about their day', () => {
    const table = home();
    expect(table.who().crew).toBeNull();
    expect(homeOf(content, table.world, 'flora')).toEqual({ island, plot: null });
    const habits = flora.habits.map((habit) => habit.id);
    const places = new Set<string>();
    for (let day = 0; day < 20; day += 1, table.sleep())
      for (const time of [DAY, EVENING]) {
        const at = whereabouts(content, { ...table.world, time }, 'flora');
        expect(at?.island).toBe(island);
        if (at?.habit) expect(habits).toContain(at.habit);
        places.add(at?.place ?? '');
      }
    expect(places).toEqual(new Set(['inside', 'outside', 'away']));
    // In the bay nobody lies in her sleeping bag any more, and nobody finds her there to take her along.
    table.sail('bay');
    expect(table.why({ do: 'greet', who: 'flora', answers: [] })).toBe('elsewhere');
    expect(table.why({ do: 'sail', crew: 'flora' })).not.toBeNull();
  });

  it('talks about other things there, and loves the same ones', () => {
    const table = home();
    const heard = new Set<string>();
    for (let day = 0; day < 30; day += 1, table.sleep()) {
      // Under the sky of this world, because that decides whether she is in or out.
      const next = homeTalk(table.content, table.world, table.who(), 'flora');
      if (next) {
        heard.add(next.id);
        table.do({ do: 'greet', who: 'flora', answers: answersFor(next.talk, table.at(island).traces) });
      }
    }
    const { inside, outside } = flora.talks;
    expect(heard).toEqual(new Set([...Object.keys(inside), ...Object.keys(outside)]));
    const before = content.homes.flora;
    expect(flora.loves).toEqual(before?.loves);
    expect(flora.flower).toBe(before?.flower);
    expect(flora.texts.de.loved).toEqual(before?.texts.de.loved);
    const [good = ''] = flora.loves;
    table.give({ [good]: 1 }, island);
    while (where(table)?.place === 'away') table.sleep();
    expect(table.do({ do: 'give', who: 'flora', good })).toContainEqual({ what: 'stars', who: 'mia', count: 1 });
  });

  it('may wish for something near the door there, and says so once they live there', () => {
    const { hugo } = content.homes;
    const wish = { yard: hugo?.yard, texts: { de: { ...flora.texts.de, yard: hugo?.texts.de.yard } } };
    const door = { x: 9, z: 9 };
    const map = { x: 0, z: 0, rows: Array(20).fill('.'.repeat(20)), lots: [], doors: { flora: door } };
    const more = {
      ...content,
      moved: { ...moved, flora: { ...flora, ...wish } },
      islands: { ...content.islands, [island]: { ...content.islands[island], map } },
    } as Catalogue;
    expect(check(more)).toEqual([]);
    expect(wishesOn(more, visit().world, island)).toEqual([]);
    expect(wishesOn(more, home().world, island)).toEqual([{ who: 'flora', door, ...hugo?.yard }]);
  });

  it('comes back for a feast, and is at home again on the next day', () => {
    const table = home('mia', 'ben');
    const [feast] = content.feasts;
    if (!feast) throw new Error('There is nothing to celebrate.');
    table.world.feasts[feast.id] = { given: {}, ready: table.world.day, joined: [], held: 0, colours: [] };
    table.world.time = EVENING;
    expect(where(table)).toMatchObject({ island: 'bay', plot: null, place: 'outside', habit: FEAST });
    table.sail('bay', 'ben');
    expect(table.why({ do: 'greet', who: 'flora', answers: [] }, 'mia')).toBe('elsewhere');
    // Whoever meets her there hears what she has to say by now.
    const talk = homeTalk(content, table.world, table.who('ben'), 'flora');
    expect(Object.values(flora.talks.outside)).toContain(talk?.talk);
    delete table.world.feasts[feast.id];
    expect(where(table)?.island).toBe(island);
  });

  it('does not have to be brought a second time', () => {
    const table = home('mia', 'ben');
    table.do(step(table, 'ben'), 'ben');
    while (where(table)?.place === 'away') table.sleep('mia', 'ben');
    expect(table.do(step(table, 'ben'), 'ben')).toContainEqual({
      what: 'stars',
      who: 'ben',
      count: quest.reward.stars,
    });
    expect(table.at(island).traces.filter((trace) => trace === leaves)).toHaveLength(1);
  });

  it('gets off whoever has brought them, however many have come along', () => {
    const table = visit('mia', 'ben');
    table.do(step(table));
    table.do(step(table, 'ben'), 'ben');
    fetch(table);
    // She stands on the island. Whoever is there as well has seen it all.
    expect(table.do(step(table, 'ben'), 'ben')).toContainEqual(expect.objectContaining({ who: 'ben', what: 'stars' }));
    expect(table.who('mia').crew).toBeNull();
    expect(where(table)?.island).toBe(island);
    expect(table.why(step(table))).toBeNull();
  });

  it('is waited for in vain on a day on which they are gone', () => {
    const table = home();
    const { world } = table;
    const crew = { crew: 'flora' };
    const met = () => isMet(content, table.world, table.who(), crew, newRun(world.day));
    while (where(table)?.place !== 'away') table.sleep();
    expect(met()).toBe(false);
    while (where(table)?.place === 'away') table.sleep();
    expect(met()).toBe(true);
    table.sail('bay');
    expect(met()).toBe(false);
  });
});
