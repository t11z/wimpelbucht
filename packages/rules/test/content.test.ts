import { describe, expect, it } from 'vitest';
import { actionSchema, BUBBLE_MAX, check, goodSchema, islandSchema, questSchema, type Talk } from '../src/index.ts';
import { content } from './world.ts';

// biome-ignore lint/suspicious/noExplicitAny: whoever breaks something does not stick to the types
type Change = (draft: any) => void;
/** What the check says about the content with something broken in it. */
const broken = (...changes: Change[]): string[] => {
  const draft = structuredClone(content);
  for (const change of changes) change(draft);
  return check(draft);
};

describe('the content', () => {
  it('fits together', () => {
    expect(check(content)).toEqual([]);
  });

  it('is refused if something in it leads nowhere', () => {
    /** Puts something else in one place of the content, or takes away what is there. */
    const at =
      (path: string, value?: unknown): Change =>
      (draft) => {
        const keys = path.split('/');
        const last = keys.pop() ?? '';
        const place = keys.reduce((node, key) => node[key], draft);
        if (value === undefined) delete place[last];
        else place[last] = value;
      };
    const list = content.islands.norway?.lists[0];
    const cases: [string, ...Change[]][] = [
      ['there is no good "gold"', at('crafts/saw/gives', { gold: 1 })],
      ['there is no island "atlantis"', at('start/charted', ['norway', 'atlantis'])],
      ['there is no character "nobody"', at('islands/norway/trades/0/by', 'nobody')],
      ['is there twice', at('islands/norway/lists', [list, list])],
      ['nothing earns a pennant here', at('islands/norway/lists', []), at('quests', {})],
      ['nobody can get hold of "blanket"', at('crafts/loom')],
      ['nobody can get hold of "tile"', at('islands/bay/trades', [])],
      ['likes none of the houses', at('houses/long')],
      ['this house cannot stand', at('start/house', 'AAAA')],
      ['has nothing to tell at sea', at('chats', {})],
      ['nobody meets "kraken" at sea', at('quests/aunt/steps/2/needs/0/met', 'kraken')],
      ['the first step waits', at('quests/aunt/steps/0/needs', [{ nights: 1 }])],
      ['there is no talk "speech"', at('quests/aunt/steps/0/talk', 'speech')],
      ['is never heard', at('quests/aunt/talks/extra', { begin: { who: 'norway' } })],
      ['is missing', at('quests/aunt/texts/de/lines/letter.begin')],
      ['is never said', at('quests/aunt/texts/de/lines/letter.nonsense', 'Unsinn.')],
      ['belongs to no talk', at('quests/aunt/texts/de/lines/speech.begin', 'Liebe Gäste.')],
      ['nothing notes "sunday"', at('quests/aunt/talks/visit/begin/noted', { sunday: 'begin' })],
    ];
    for (const [problem, ...changes] of cases) expect(broken(...changes).join('\n'), problem).toContain(problem);
  });

  it('has no talk that goes round in circles, forgets a line or never ends', () => {
    const talk = (nodes: Talk, lines: Record<string, string>) =>
      broken((d) => {
        d.sea.encounters[0].talk = nodes;
        d.sea.encounters[0].texts.de.lines = lines;
      }).join('\n');
    expect(
      talk({ begin: { who: 'gull', go: 'a' }, a: { who: 'gull', go: 'begin' } }, { begin: '1', a: '2' }),
    ).toContain('comes round again');
    expect(talk({ begin: { who: 'gull', go: 'b' } }, { begin: '1' })).toContain('leads to "b"');
    expect(talk({ begin: { who: 'gull' }, a: { who: 'gull' } }, { begin: '1', a: '2' })).toContain('is never reached');
    expect(talk({ begin: { who: 'gull', stop: true } }, { begin: '1' })).toContain('only ever breaks off');
    expect(talk({ a: { who: 'gull' } }, { a: '1' })).toContain('is missing');
    expect(talk({ begin: { who: 'kraken' } }, { begin: '1' })).toContain('nobody is called');
  });

  it('keeps to the size of a bubble', () => {
    const aunt = structuredClone(content.quests.aunt);
    if (!aunt) throw new Error('No aunt.');
    expect(questSchema.safeParse(aunt).success).toBe(true);
    aunt.texts.de.lines['letter.begin'] = 'x'.repeat(BUBBLE_MAX + 1);
    expect(questSchema.safeParse(aunt).success).toBe(false);
  });

  it('knows no fields that the game does not know', () => {
    const { norway } = content.islands;
    expect(islandSchema.safeParse(norway).success).toBe(true);
    expect(islandSchema.safeParse({ ...norway, script: 'alert(1)' }).success).toBe(false);
  });

  it('names nothing with a word that every object answers to', () => {
    const { stone } = content.goods;
    expect(goodSchema.safeParse(stone).success).toBe(true);
    for (const id of ['constructor', '__proto__', 'toString', 'valueOf', 'Stone', 'a b', ''])
      expect(goodSchema.safeParse({ ...stone, id }).success, id).toBe(false);
  });
});

describe('an action from outside', () => {
  it('has a known shape or is none', () => {
    const good: unknown[] = [
      { do: 'come' },
      { do: 'gather', source: 'driftwood', spot: 3 },
      { do: 'load', goods: { stone: 4 } },
      { do: 'sail', to: 'norway', crew: null, rest: false },
    ];
    const bad: unknown[] = [
      { do: 'fly' },
      { do: 'come', by: 'ben' },
      { do: 'gather', source: 'driftwood', spot: -1 },
      { do: 'gather', source: 'driftwood', spot: 0.5 },
      { do: 'load', goods: { stone: 0 } },
      { do: 'load', goods: { constructor: 1 } },
      { do: 'install', plot: 0, craft: 'constructor' },
      { do: 'build', house: 'A'.repeat(7000) },
      { do: 'step', quest: 'aunt', answers: Array(61).fill(0) },
      null,
    ];
    for (const action of good) expect(actionSchema.safeParse(action).success, JSON.stringify(action)).toBe(true);
    for (const action of bad) expect(actionSchema.safeParse(action).success, JSON.stringify(action)).toBe(false);
  });
});
