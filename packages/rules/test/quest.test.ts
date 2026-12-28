import { describe, expect, it } from 'vitest';
import { answersFor } from '../scripts/bots.ts';
import { hear, seaTalk } from '../src/index.ts';
import { content, Table } from './world.ts';

const quest = content.quests.aunt;
if (!quest) throw new Error('The aunt does not come.');

/** Does the next step with the first answers that lead anywhere. */
const step = (table: Table, by = 'mia') => {
  const run = table.who(by).quests.aunt;
  const talk = quest.talks[quest.steps[run?.step ?? 0]?.talk ?? ''] ?? {};
  const known = [...(run?.notes ?? []), ...table.norway.traces];
  return { do: 'step', quest: 'aunt', answers: answersFor(talk, known) } as const;
};
const visit = (names: readonly string[] = ['mia']) => {
  const table = new Table(names);
  for (const name of names) table.sail('norway', name);
  return table.give({ blanket: 20, plank: 40 }, 'norway');
};
/** Out to the gull and back again. */
const cross = (table: Table, by = 'mia') => {
  table.do({ do: 'sail', crew: null }, by);
  table.do({ do: 'meet', who: 'gull', answers: answersFor(quest.talks.gull ?? {}) }, by);
  table.do({ do: 'land', at: 'norway' }, by);
};
const finish = (table: Table, by = 'mia') => {
  table.do(step(table, by), by);
  table.do(step(table, by), by);
  cross(table, by);
  table.do(step(table, by), by);
  for (const [name, { present }] of Object.entries(table.world.players)) if (present) table.sleep(name);
  return table.do(step(table, by), by);
};

describe('a quest', () => {
  it('runs from its first step to its last and pays once', () => {
    const table = visit();
    const news = finish(table);
    expect(news).toContainEqual({ what: 'stars', who: 'mia', count: quest.reward.stars });
    expect(table.who().hold).toMatchObject(quest.reward.goods);
    expect(table.norway.traces).toEqual([quest.leaves]);
    expect(table.why(step(table))).toBe('over');
    table.do({ do: 'hoist' });
    expect(table.norway.plots).toEqual([{ owner: 'mia', use: null }]);
  });

  it('says what it waits for: goods, somebody at sea, a night', () => {
    const table = visit();
    table.do(step(table));
    table.norway.store = {};
    expect(table.why(step(table))).toBe('missing');
    table.give({ blanket: 3, plank: 8 }, 'norway');
    table.do(step(table));
    expect(table.why(step(table))).toBe('not-yet');
    cross(table);
    table.do(step(table));
    expect(table.why(step(table))).toBe('not-yet');
    table.sleep();
    expect(table.why(step(table))).toBeNull();
  });

  it('sends whoever it needs on the very next voyage, every time', () => {
    const roaming = structuredClone(content);
    for (const encounter of roaming.sea.encounters) delete encounter.place;
    for (let seed = 0; seed < 50; seed += 1) {
      const table = new Table(['mia'], roaming);
      table.sail('norway');
      table.give({ blanket: 20, plank: 40 }, 'norway');
      table.world.seed = seed;
      table.do(step(table));
      table.do(step(table));
      table.do({ do: 'sail', crew: null });
      expect(table.who().voyage?.encounter).toBe('gull');
      expect(seaTalk(roaming, table.who(), 'gull')).toMatchObject({ quest: 'aunt', id: 'gull' });
    }
  });

  it('is left at any time and found again as it was', () => {
    const table = visit();
    table.do(step(table));
    table.sail('bay');
    for (let day = 0; day < 90; day += 1) table.sleep();
    table.sail('norway');
    expect(table.who().quests.aunt?.step).toBe(1);
    expect(table.why(step(table))).toBeNull();
  });

  it('happens only where it happens', () => {
    const table = new Table();
    expect(table.why({ do: 'step', quest: 'aunt', answers: [] })).toBe('elsewhere');
    expect(table.why({ do: 'step', quest: 'uncle', answers: [] })).toBe('unknown');
  });

  it('breaks off without a trace if somebody says no', () => {
    const table = visit();
    const letter = quest.talks.letter ?? {};
    const no = wayTo(letter, (heard) => heard.stopped);
    if (!no) throw new Error('Nobody can say no.');
    expect(table.why({ do: 'step', quest: 'aunt', answers: no })).toBe('broken-off');
    expect(table.who().quests).toEqual({});
  });

  it('does not take answers that nobody asked for', () => {
    const table = visit();
    const { answers } = step(table);
    expect(table.why({ do: 'step', quest: 'aunt', answers: [...answers, 0] })).toBe('unknown');
    expect(table.why({ do: 'step', quest: 'aunt', answers: answers.slice(1) })).toBe('unknown');
  });

  it('is there for everybody in the house, and leaves its trace once', () => {
    const table = visit(['mia', 'ben']);
    finish(table);
    finish(table, 'ben');
    expect(table.norway.traces).toEqual([quest.leaves]);
    expect(table.who('ben').stars).toBeGreaterThanOrEqual(quest.reward.stars);
    for (const name of ['mia', 'ben']) table.do({ do: 'hoist' }, name);
    expect(table.norway.plots.map(({ owner }) => owner)).toEqual(['mia', 'ben']);
  });
});

/** All ways through a talk as lists of answers, until one of them is what is looked for. */
function wayTo(talk: Parameters<typeof hear>[0], fits: (heard: NonNullable<ReturnType<typeof hear>>) => boolean) {
  const open: number[][] = [[]];
  for (let way = open.shift(); way; way = open.shift()) {
    const heard = hear(talk, way);
    if (heard && fits(heard)) return way;
    if (!heard && way.length < 6) for (const n of [0, 1, 2]) open.push([...way, n]);
  }
  return null;
}

describe('a talk', () => {
  const talk = {
    begin: { who: 'norway', ask: ['yes', 'no'] },
    yes: { who: 'norway', note: 'kind', go: 'later' },
    no: { who: 'norway', go: 'later' },
    later: { who: 'norway', noted: { kind: 'thanks' }, go: 'pity' },
    thanks: { who: 'norway' },
    pity: { who: 'norway' },
  };

  it('remembers what was said, within a talk and from one to the next', () => {
    expect(hear(talk, [0])?.path).toEqual(['begin', 'yes', 'later', 'thanks']);
    expect(hear(talk, [1])?.path).toEqual(['begin', 'no', 'later', 'pity']);
    expect(hear(talk, [1], ['kind'])?.path).toEqual(['begin', 'no', 'later', 'thanks']);
  });

  it('refuses too few, too many and unknown answers', () => {
    for (const answers of [[], [0, 0], [2]]) expect(hear(talk, answers)).toBeNull();
  });
});
