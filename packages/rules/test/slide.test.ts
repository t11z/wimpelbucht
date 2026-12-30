import { describe, expect, it } from 'vitest';
import { check, renew, type SlideContent, timesOn, worldSchema } from '../src/index.ts';
import { content, Table } from './world.ts';

const run = content.islands.norway?.slides[0] as SlideContent;
const { id, bells, least, stars } = run;
const theirs = Math.min(...run.times.map(({ seconds }) => seconds)) * 100;

/** Two people on Norwegen. */
const landed = () => {
  const table = new Table(['mia', 'ben']);
  for (const name of ['mia', 'ben']) table.sail('norway', name);
  return table;
};
const down = (table: Table, time: number, rung = 0, by = 'mia') =>
  table.do({ do: 'slide', slide: id, time, bells: rung }, by).find(({ what }) => what === 'slid');

describe('a slide', () => {
  it('gives its stars for the first ride and for all bells on one of them, once each', () => {
    const table = landed();
    const before = table.who().stars;
    expect(down(table, 4000)).toMatchObject({ who: 'mia', first: true, best: true, lead: false, full: false });
    expect(table.who().stars).toBe(before + stars.down);
    down(table, 4000, bells - 1);
    expect(table.who().stars).toBe(before + stars.down);
    expect(down(table, 5000, bells)).toMatchObject({ first: false, best: false, full: true });
    expect(down(table, 5000, bells)).toMatchObject({ full: false });
    expect(table.who().stars).toBe(before + stars.down + stars.bells);
  });

  it('keeps the best time and the most bells, whichever ride they are from', () => {
    const table = landed();
    down(table, 3000, 2);
    down(table, 3500, 5);
    down(table, 2900, 1);
    expect(table.who().slides[id]).toEqual({ time: 2900, bells: 5 });
  });

  it('writes everybody on its board, the fastest first', () => {
    const table = landed();
    expect(timesOn(table.world, run).map(({ who }) => who)).toEqual(run.times.map(({ by }) => by));
    expect(down(table, theirs + 100)).toMatchObject({ lead: false });
    expect(down(table, theirs - 100, 0, 'ben')).toMatchObject({ lead: true });
    expect(timesOn(table.world, run).map(({ who }) => who)).toEqual(['ben', run.times[0]?.by, 'mia']);
    // Whoever is as fast as somebody else has not beaten them.
    expect(down(table, theirs - 100)).toMatchObject({ lead: false });
  });

  it('takes no time, and believes nobody who was faster than anybody can be', () => {
    const table = landed();
    const { time } = table.world;
    down(table, 3000);
    expect(table.world.time).toBe(time);
    const ride = { do: 'slide', slide: id, time: 3000, bells: 0 } as const;
    expect(table.why({ ...ride, time: least * 100 - 1 })).toBe('unknown');
    expect(table.why({ ...ride, time: least * 100 })).toBeNull();
    expect(table.why({ ...ride, bells: bells + 1 })).toBe('unknown');
    expect(table.why({ ...ride, slide: 'chute' })).toBe('unknown');
    table.sail('bay');
    expect(table.why(ride)).not.toBeNull();
  });

  it('is there for a world that was saved before there was one', () => {
    const table = landed();
    const old = structuredClone(table.world);
    for (const player of Object.values(old.players)) Reflect.deleteProperty(player, 'slides');
    const now = renew(table.content, old);
    expect(now.players.mia?.slides).toEqual({});
    expect(worldSchema.safeParse(now).success).toBe(true);
  });

  it('is refused if it does not fit together', () => {
    const broken = (change: (slide: SlideContent) => void) => {
      const draft = structuredClone(content);
      change(draft.islands.norway?.slides[0] as SlideContent);
      return check(draft).join('\n');
    };
    expect(broken(() => {})).toBe('');
    expect(broken((one) => void Object.assign(one, { bells: 0 }))).toContain('gives stars for bells and has none');
    expect(broken((one) => void Object.assign(one, { times: [{ by: 'nobody', seconds: 30 }] }))).toContain(
      'there is no character "nobody"',
    );
    expect(broken((one) => void Object.assign(one, { least: 26 }))).toContain('nobody can be faster than 26');
  });
});
