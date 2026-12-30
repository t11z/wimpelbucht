import { describe, expect, it } from 'vitest';
import {
  amount,
  type Catalogue,
  check,
  type IslandContent,
  type Law,
  lawAt,
  offersAt,
  renew,
  votesFor,
  worldSchema,
} from '../src/index.ts';
import { content, Table } from './world.ts';

const about = content.islands.norway as IslandContent;
const first = about.laws[0]?.id;

/** Two people, and one of them stands in Norwegen. */
const landed = (from?: Catalogue) => {
  const table = new Table(['mia', 'ben'], from);
  table.sail('norway');
  return table;
};
const lawOf = (table: Table) => table.norway.law as Law;
/** Everybody goes to bed where they are. */
const night = (table: Table) => {
  for (const who of ['mia', 'ben']) table.do({ do: 'sleep' }, who);
};
/** Sails there, and says what has happened as the boat made fast. */
const lands = (table: Table, who = 'mia') => {
  table.do({ do: 'sail', crew: null }, who);
  return table.do({ do: 'land', at: 'norway' }, who);
};
/** There and back again on the next day. */
const nextDay = (table: Table) => {
  table.sail('bay');
  night(table);
  lands(table);
};
/** The island as if this law held there. */
const under = (table: Table, id: string) => {
  lawOf(table).id = id;
  return table;
};
const lawThat = (does: 'adds' | 'goes' | 'doubles') =>
  about.laws.find((law) => law[does]) as (typeof about.laws)[number];

describe('a law', () => {
  it('begins with the first one there is, as soon as somebody lands, and asks about two others', () => {
    const table = new Table(['mia', 'ben']);
    expect(lawOf(table)).toMatchObject({ id: first, since: 0, votes: {} });
    night(table);
    table.sail('norway');
    expect(lawOf(table)).toMatchObject({ id: first, since: 2 });
    const { next } = lawOf(table);
    expect(new Set([first, ...next]).size).toBe(3);
    for (const id of next) expect(about.laws.some((law) => law.id === id)).toBe(true);
  });

  it('holds until somebody is there on another day, however long that takes', () => {
    const table = landed();
    const { next } = lawOf(table);
    table.do({ do: 'vote', law: next[1] });
    table.sail('bay');
    for (let n = 0; n < 5; n += 1) night(table);
    expect(lawOf(table).id).toBe(first);
    expect(lands(table)).toContainEqual({ what: 'law', island: 'norway', id: next[1], won: [1, 0] });
    expect(lawOf(table)).toMatchObject({ id: next[1], since: 6, won: [1, 0], votes: {} });
    // Whoever comes later on the same day finds the same one.
    expect(lands(table, 'ben').some(({ what }) => what === 'law')).toBe(false);
  });

  it('changes in the morning for whoever has slept there, and for whoever comes back into the game there', () => {
    const table = landed();
    const [one] = lawOf(table).next;
    table.do({ do: 'vote', law: one });
    night(table);
    expect(lawOf(table)).toMatchObject({ id: one, since: 2 });
    // Mia is not there any more, and Ben goes on without her. A law needs somebody it can hold for.
    table.do({ do: 'leave' });
    table.do({ do: 'sleep' }, 'ben');
    expect(lawOf(table)).toMatchObject({ id: one, since: 2 });
    table.do({ do: 'come' });
    expect(lawOf(table).since).toBe(3);
  });

  it('is what most have voted for, and everybody has one vote that they may change', () => {
    const table = landed();
    const [one, two] = lawOf(table).next;
    table.sail('norway', 'ben');
    table.do({ do: 'vote', law: one });
    table.do({ do: 'vote', law: two });
    expect(votesFor(lawOf(table))).toEqual([0, 1]);
    table.do({ do: 'vote', law: two }, 'ben');
    expect(votesFor(lawOf(table))).toEqual([0, 2]);
    night(table);
    expect(lawOf(table)).toMatchObject({ id: two, won: [2, 0] });
  });

  it('is drawn by lot if there are as many for one as for the other, and always the same one', () => {
    const drawn = [1, 2].map(() => {
      const table = landed();
      const { next } = lawOf(table);
      nextDay(table);
      expect(next).toContain(lawOf(table).id);
      expect(lawOf(table).won).toEqual([0, 0]);
      return lawOf(table).id;
    });
    expect(drawn[0]).toBe(drawn[1]);
  });

  it('can only be voted for there, and only if it may come next', () => {
    const table = landed();
    const [one] = lawOf(table).next;
    expect(table.why({ do: 'vote', law: one }, 'ben')).toBe('unknown');
    expect(table.why({ do: 'vote', law: first ?? '' })).toBe('unknown');
    const { time, today } = table.world;
    table.do({ do: 'vote', law: one });
    // It takes no time, and nobody has lent a hand by it.
    expect(table.world).toMatchObject({ time, today });
    table.do({ do: 'sail', crew: null });
    expect(table.why({ do: 'vote', law: one })).toBe('at-sea');
  });

  it('asks about every other one before any of them comes again, and never about the one that holds', () => {
    const table = landed();
    const seen: string[] = [];
    for (let day = 0; day < 40; day += 1) {
      const { id, next } = lawOf(table);
      expect(next).not.toContain(id);
      expect(next[0]).not.toBe(next[1]);
      seen.push(...next);
      nextDay(table);
    }
    const rounds = Math.floor((about.laws.length - 1) / 2);
    expect(new Set(seen.slice(0, rounds * 2)).size).toBe(rounds * 2);
    expect(new Set(seen).size).toBe(about.laws.length);
  });
});

describe('what a law does', () => {
  it('puts something on top of every trade', () => {
    const { id, adds = {} } = lawThat('adds');
    const table = under(landed(), id);
    const [[good, more] = ['', 0]] = Object.entries(adds);
    const offer = about.trades.find(({ gives }) => !gives[good]);
    table.give(offer?.takes ?? {}, 'norway');
    const before = amount(table.who().hold, good);
    table.do({ do: 'trade', trade: offer?.id ?? '', times: 1 });
    expect(amount(table.who().hold, good) + amount(table.norway.store, good) - before).toBe(more);
    expect(offersAt(table.content, table.world, 'norway').map(({ gives }) => gives[good])).toEqual(
      about.trades.map(({ gives }) => (gives[good] ?? 0) + more),
    );
  });

  it('lets one trade more often', () => {
    const { id, goes = 0 } = lawThat('goes');
    const offer = about.trades[0];
    if (!offer) throw new Error('Nobody trades there.');
    const often = (table: Table) => {
      table.give(Object.fromEntries(Object.entries(offer.takes).map(([good, n]) => [good, n * 99])), 'norway');
      const trade = (times: number) => table.why({ do: 'trade', trade: offer.id, times });
      return [trade(offer.perDay), trade(offer.perDay + goes), trade(offer.perDay + goes + 1)];
    };
    const plain = about.laws.find((law) => !law.goes)?.id ?? '';
    expect(often(under(landed(), id))).toEqual([null, null, 'enough']);
    expect(often(under(landed(), plain))).toEqual([null, 'enough', 'enough']);
  });

  it('gives twice as much at a source', () => {
    const { id, doubles = '' } = lawThat('doubles');
    const source = about.sources.find((one) => one.id === doubles);
    const [[good, count] = ['', 0]] = Object.entries(source?.gives ?? {});
    const table = under(landed(), id);
    table.do({ do: 'gather', source: doubles, spot: 0 });
    expect(amount(table.who().hold, good) + amount(table.norway.store, good)).toBe(count * 2);
    expect(lawAt(table.content, table.world, 'norway')?.id).toBe(id);
    expect(lawAt(table.content, table.world, 'bay')).toBeUndefined();
  });
});

describe('a world from before', () => {
  it('has laws as soon as the game does', () => {
    const table = landed();
    const old = structuredClone(table.world);
    Reflect.deleteProperty(old.islands.norway ?? {}, 'law');
    const now = renew(table.content, old);
    expect(now.islands.norway?.law).toMatchObject({ id: first, since: 0 });
    expect(worldSchema.safeParse(now).success).toBe(true);
    // And one that has a law keeps it.
    expect(renew(table.content, table.world)).toEqual(table.world);
  });

  it('goes on if a law has been struck out since', () => {
    const table = landed();
    const [gone] = lawOf(table).next;
    table.do({ do: 'vote', law: gone });
    const fewer = structuredClone(table.content);
    const norway = fewer.islands.norway as IslandContent;
    norway.laws = norway.laws.filter(({ id }) => id !== gone);
    const now = renew(fewer, table.world).islands.norway?.law;
    expect(now).toMatchObject({ id: first, since: 1, votes: {} });
    expect(now?.next).not.toContain(gone);
    norway.laws = norway.laws.filter(({ id }) => id !== first);
    expect(renew(fewer, table.world).islands.norway?.law?.id).toBe(norway.laws[0]?.id);
    // Without any laws there is nothing to vote on either.
    norway.laws = [];
    expect(renew(fewer, table.world).islands.norway).not.toHaveProperty('law');
  });
});

describe('laws', () => {
  it('are refused if they do not fit together', () => {
    const broken = (change: (island: IslandContent) => void) => {
      const draft = structuredClone(content);
      change(draft.islands.norway as IslandContent);
      return check(draft).join('\n');
    };
    expect(broken(() => {})).toBe('');
    expect(broken(({ laws }) => laws.push(structuredClone(laws[0] as (typeof laws)[number])))).toContain(
      `"${first}" is there twice`,
    );
    expect(broken(({ laws }) => void Object.assign(laws[1] ?? {}, { doubles: 'shells' }))).toContain(
      'doubles "shells", and there is no such source',
    );
    expect(broken(({ laws }) => void Object.assign(laws[1] ?? {}, { adds: { gold: 1 } }))).toContain(
      'there is no good "gold"',
    );
    expect(broken((island) => void Object.assign(island, { trades: [] }))).toContain('and nobody trades there');
    expect(broken(({ texts }) => Reflect.deleteProperty(texts.de, 'laws'))).toContain('nobody talks about them');
    expect(broken(({ texts }) => texts.de.laws?.won.push('Es gilt etwas Neues.'))).toContain(
      'it is not said which one holds',
    );
    expect(broken(({ laws }) => void Object.assign(laws[1]?.texts.de ?? {}, { title: 'x'.repeat(40) }))).toContain(
      'too long with the longest title',
    );
  });
});
