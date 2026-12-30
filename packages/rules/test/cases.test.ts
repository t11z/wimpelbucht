import { describe, expect, it } from 'vitest';
import {
  type CasesContent,
  type Catalogue,
  caseAt,
  check,
  hasSolved,
  type IslandContent,
  PICTURES,
  rankOf,
  renew,
  TRACES,
  type World,
  worldSchema,
} from '../src/index.ts';
import { content, Table } from './world.ts';

/* Who lives in the holes of an island, and what is true of them. */
const SUSPECTS: Record<string, string[]> = {
  ants: ['walks', 'day', 'light', 'queue'],
  woodworm: ['walks', 'day', 'dark', 'sawdust'],
  glowworm: ['walks', 'night', 'light', 'glow'],
  snail: ['walks', 'night', 'dark', 'slime'],
  moth: ['flies', 'night', 'light', 'holes'],
  bat: ['flies', 'night', 'dark', 'upside'],
  earwig: ['flies', 'day', 'dark', 'song'],
};
const THINGS = { watch: 'saw', sock: 'goal', ladle: 'soup', pot: 'quay', lens: 'mail' };
const SPOTS = ['saw', 'goal', 'soup', 'quay', 'mail', 'swing'];

const each = <T>(ids: readonly string[], one: (id: string) => T) => Object.fromEntries(ids.map((id) => [id, one(id)]));
const [who, traits, things] = [Object.keys(SUSPECTS), new Set(Object.values(SUSPECTS).flat()), Object.keys(THINGS)];

const cases = (): CasesContent => ({
  by: 'bolle',
  spots: SPOTS,
  suspects: Object.fromEntries(who.map((id) => [id, { is: SUSPECTS[id] as string[], gives: { stone: 2 } }])),
  things: Object.entries(THINGS).map(([id, spot]) => ({ id, spot })),
  ranks: [
    { cases: 1, stars: 1 },
    { cases: 3, stars: 2 },
  ],
  texts: {
    de: {
      board: 'Gesucht',
      pass: 'Ausweis',
      closed: 'Gelöst.',
      straight: 'Auf Anhieb.',
      asks: ['Du fragst.'],
      spots: each(SPOTS, () => 'Da'),
      traits: each([...traits], () => ({ is: 'So', traces: ['Eine Spur.'], heard: ['Da war etwas.'] })),
      suspects: each(who, () => ({
        about: 'Wohnt da.',
        no: ['Ich nicht.'],
        yes: 'Ich.',
        sorry: 'Hier.',
        closed: 'Aha.',
        lines: {},
      })),
      things: each(things, () => ({ name: 'Ding', text: 'Weg.', why: each(who, () => 'Darum.') })),
      ranks: ['Neuling', 'Kenner'],
    },
  },
});

/** The content with a case every day on Norwegen. */
function withCases(change: (cases: CasesContent, island: IslandContent) => void = () => {}): Catalogue {
  const draft = structuredClone(content);
  const island = draft.islands.norway as IslandContent;
  island.cases = cases();
  island.texts.de.peeps = each(who, () => ({ name: 'A. Meise', lines: {} }));
  change(island.cases, island);
  return draft;
}
const landed = (from = withCases(), names = ['mia', 'ben']) => {
  const table = new Table(names, from);
  for (const name of names) table.sail('norway', name);
  return table;
};
const today = (table: Table) => {
  const found = caseAt(table.content, table.world, 'norway');
  if (!found) throw new Error('Nothing has gone.');
  return found;
};
const solve = (table: Table, by = 'mia') =>
  table.do({ do: 'solve', who: today(table).who }, by).find(({ what }) => what === 'solved');

describe('a case for every day', () => {
  it('can be solved by whoever has read the three traces, on every day of two years', () => {
    const from = withCases();
    const start = new Table(['mia'], from).world;
    for (const seed of [1, 7, 4711]) {
      const pairs = new Set<string>();
      let last: ReturnType<typeof caseAt>;
      for (let day = 1; day <= 112; day += 1) {
        const one = caseAt(from, { ...start, seed, day }, 'norway');
        if (!one) throw new Error('Nothing has gone.');
        expect(one.traces.length).toBe(TRACES);
        expect(new Set(one.pictures).size).toBe(PICTURES);
        const fits = (trait: string) => one.pictures.filter((id) => SUSPECTS[id]?.includes(trait));
        const left = one.traces.map(({ trait }) => fits(trait));
        expect(left.reduce((some, more) => some.filter((id) => more.includes(id)))).toEqual([one.who]);
        // Each of them tells something, and the first one tells least.
        for (const some of left) expect(some.length).toBeLessThan(PICTURES);
        expect(left.map((some) => some.length)).toEqual(left.map((some) => some.length).sort((a, b) => b - a));
        expect(one.traces[0]?.spot).toBe(THINGS[one.thing as keyof typeof THINGS]);
        expect(new Set(one.traces.map(({ spot }) => spot)).size).toBe(TRACES);
        // What the others say is true, and nothing that one has read already.
        expect(SUSPECTS[one.who]).toContain(one.heard);
        expect(one.traces.map(({ trait }) => trait)).not.toContain(one.heard);
        expect([one.thing, one.who]).not.toContain(last?.thing);
        expect(one.who).not.toBe(last?.who);
        pairs.add(`${one.who} ${one.thing}`);
        last = one;
      }
      // Hardly ever has the same one the same thing again.
      expect(pairs.size).toBeGreaterThan((who.length * things.length * 3) / 4);
    }
  });

  it('is the same for everybody of a household and another one tomorrow', () => {
    const table = landed();
    const first = today(table);
    expect(today(table)).toEqual(first);
    table.sleep('mia', 'ben');
    expect(today(table)).not.toEqual(first);
  });

  it('begins with whatever the pictures hang on', () => {
    const list = content.islands.norway?.lists[0];
    const order = list?.orders[0];
    if (!list || !order) throw new Error('Nobody has ordered anything.');
    const table = landed(withCases((one) => void Object.assign(one, { after: { list: list.id, order: order.id } })));
    expect(caseAt(table.content, table.world, 'norway')).toBeUndefined();
    expect(table.why({ do: 'solve', who: 'moth' })).toBe('unknown');
    table.who().hold[order.good] = order.count;
    table.do({ do: 'deliver', order: order.id, count: order.count });
    expect(caseAt(table.content, table.world, 'norway')).toBeDefined();
    // It stays there when other orders hang on the list.
    const later: World = { ...table.world, islands: { ...table.world.islands } };
    later.islands.norway = { ...table.norway, list: 1, given: {} };
    expect(caseAt(table.content, later, 'norway')).toBeDefined();
  });

  it('is solved by asking the right one, once a day by each of them', () => {
    const table = landed();
    const { time } = table.world;
    const right = today(table).who;
    const wrong = today(table).pictures.find((id) => id !== right) as string;
    expect(table.why({ do: 'solve', who: wrong })).toBe('unknown');
    expect(hasSolved(table.world, 'mia', 'norway')).toBe(false);
    const stars = table.who().stars;
    expect(solve(table)).toMatchObject({ who: 'mia', island: 'norway', solved: 1, rank: 0, thing: today(table).thing });
    expect(table.world.time).toBeGreaterThan(time);
    expect(hasSolved(table.world, 'mia', 'norway')).toBe(true);
    expect(hasSolved(table.world, 'ben', 'norway')).toBe(false);
    expect(table.who().stars).toBe(stars + 1);
    expect(table.norway.store.stone ?? table.who().hold.stone).toBe(2);
    expect(table.why({ do: 'solve', who: right })).toBe('over');
    expect(solve(table, 'ben')).toMatchObject({ who: 'ben', solved: 1, rank: 0 });
  });

  it('gives a title now and then, and stars only with a new one', () => {
    const table = landed(withCases(), ['mia']);
    const [ranks, stars] = [[] as unknown[], [] as number[]];
    for (let n = 0; n < 4; n += 1) {
      const before = table.who().stars;
      ranks.push((solve(table) as { rank: unknown }).rank);
      stars.push(table.who().stars - before);
      table.sleep();
    }
    expect(ranks).toEqual([0, null, 1, null]);
    expect(stars).toEqual([1, 0, 2, 0]);
    const { solved } = table.who().cases.norway ?? { solved: 0 };
    expect(solved).toBe(4);
    expect([0, 1, 2, 3, 40].map((many) => rankOf(cases(), many))).toEqual([-1, 0, 0, 1, 1]);
  });

  it('is nowhere where nobody has written any, and in a world that was saved before there were any', () => {
    const table = landed(content);
    expect(caseAt(table.content, table.world, 'norway')).toBeUndefined();
    expect(table.why({ do: 'solve', who: 'moth' })).toBe('unknown');
    const old = structuredClone(table.world);
    for (const player of Object.values(old.players)) Reflect.deleteProperty(player, 'cases');
    const now = renew(table.content, old);
    expect(now.players.mia?.cases).toEqual({});
    expect(worldSchema.safeParse(now).success).toBe(true);
  });

  it('is refused if it does not fit together', () => {
    const broken = (change: (cases: CasesContent, island: IslandContent) => void) =>
      check(withCases(change)).join('\n');
    const is = (one: CasesContent, id: string) => one.suspects[id]?.is ?? [];
    const said = (one: CasesContent) => one.texts.de as NonNullable<CasesContent['texts']['de']>;
    expect(broken(() => {})).toBe('');
    expect(broken((one) => void Object.assign(one, { by: 'nobody' }))).toContain('there is no character "nobody"');
    expect(broken((one) => void Object.assign(one, { after: { list: 'x', order: 'y' } }))).toContain(
      'wait for "y" on the list "x", and there is no such order',
    );
    const [moth, bat] = [who.indexOf('moth'), who.indexOf('bat')].map((n) => who[n] as string) as [string, string];
    // Whoever is all that somebody else is could never be told from them, if there were nobody else to hang up.
    expect(
      broken((one) => {
        for (const id of ['ants', 'woodworm', 'glowworm']) {
          delete one.suspects[id];
          delete said(one).suspects[id];
          for (const { why } of Object.values(said(one).things)) delete why[id];
        }
        for (const id of ['queue', 'sawdust', 'glow']) delete said(one).traits[id];
        (one.suspects[bat] as { is: string[] }).is = [...(one.suspects[moth]?.is ?? []), 'dark', 'upside'];
      }),
    ).toContain('no three traces ever tell "moth" from the others on the board');
    expect(broken((one) => void is(one, 'moth').push('night'))).toContain('"moth" is something twice');
    expect(broken((one) => void is(one, 'moth').push('fluffy'))).toContain(
      'nothing is written about the trait "fluffy"',
    );
    expect(broken((one) => void Object.assign(said(one).spots, { roof: 'Dach' }))).toContain(
      'there is no spot "roof" to write about',
    );
    expect(broken((one) => void one.things.push({ id: 'flag', spot: 'roof' }))).toContain(
      '"flag" was at "roof", and nobody looks there',
    );
    expect(broken((one) => void delete said(one).things.watch?.why.snail)).toContain(
      'nothing is written about the reason for "watch" of "snail"',
    );
    expect(broken((one) => void one.ranks.reverse())).toContain('a title comes before an easier one');
    expect(broken((one) => void said(one).ranks.pop())).toContain('2 titles have 1 names');
    expect(broken((_, island) => void delete island.texts.de.peeps.bat)).toContain('"bat" does not live in any hole');
    expect(broken((one) => void Object.assign(one.suspects.bat ?? {}, { gives: { gold: 1 } }))).toContain(
      'there is no good "gold"',
    );
  });
});
