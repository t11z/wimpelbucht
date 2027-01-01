import { describe, expect, it } from 'vitest';
import { chartsFor, farewell, priceOf, received, renew, starsIn } from '../src/index.ts';
import { content, Table, withCharts } from './world.ts';

const SEA = withCharts(content, { id: 'moss' }, { id: 'fog', stars: 8 }, { id: 'moon', late: true });

/** Everybody has so many stars to begin with. */
function table(stars: Record<string, number>, from = SEA): Table {
  const made = new Table(Object.keys(stars), from);
  for (const [name, count] of Object.entries(stars)) made.who(name).stars = count;
  return made;
}
const some = (stars: number, chart = 'moss') => ({ do: 'pool', chart, stars }) as const;

describe('a jar beside a sea chart', () => {
  it('takes stars from everybody until it is full, and then the chart belongs to all of them', () => {
    const home = table({ mia: 20, ben: 4 });
    expect(home.do(some(3), 'ben')).toEqual([]);
    home.do(some(9));
    expect(home.world.jars.moss).toEqual({ price: 15, stars: { ben: 3, mia: 9 } });
    expect(home.who().stars).toBe(11);
    expect(home.who('ben').stars).toBe(1);
    expect(home.do(some(3))).toEqual([{ what: 'chart', id: 'moss' }]);
    expect(home.world.jars).toEqual({});
    expect(home.world.charts).toEqual({ moss: { ben: 3, mia: 12 } });
    expect(home.why(some(1))).toBe('owned');
    expect(chartsFor(SEA, home.world).map(({ id }) => id)).toEqual(['fog', 'moon']);
  });

  it('takes no more than is missing', () => {
    const home = table({ mia: 30, ben: 30 });
    home.do(some(14), 'ben');
    home.do(some(9));
    expect(home.who().stars).toBe(29);
    expect(home.world.charts.moss).toEqual({ ben: 14, mia: 1 });
  });

  it('gives back what somebody has thrown in, but nothing of the others', () => {
    const home = table({ mia: 5, ben: 5 });
    home.do(some(4));
    home.do(some(2), 'ben');
    home.do(some(-1));
    expect(home.world.jars.moss?.stars).toEqual({ mia: 3, ben: 2 });
    home.do(some(-9));
    expect(home.who().stars).toBe(5);
    expect(home.world.jars.moss?.stars).toEqual({ ben: 2 });
    expect(home.why(some(-1))).toBe('empty');
    home.do(some(-2), 'ben');
    expect(home.world.jars).toEqual({});
  });

  it('cannot be filled with stars that somebody does not have, from elsewhere, or for an island nobody can reach yet', () => {
    const home = table({ mia: 2 });
    expect(home.why(some(3))).toBe('stars');
    expect(home.why(some(1, 'moon'))).toBe('not-yet');
    expect(home.why(some(1, 'nowhere'))).toBe('unknown');
    home.sail('norway');
    expect(home.why(some(1))).toBe('elsewhere');
  });

  it('takes no time and is no work', () => {
    const home = table({ mia: 9 });
    const { time } = home.world;
    home.do(some(9));
    expect(home.world.time).toBe(time);
    expect(home.world.today).toEqual([]);
  });

  it('keeps the price it had when the first star fell in', () => {
    const home = table({ mia: 40 });
    const [moss] = chartsFor(SEA, home.world);
    const dearer = withCharts(content, { id: 'moss', stars: 25 });
    const [later] = dearer.charts;
    if (!moss || !later) throw new Error('nothing on offer');
    expect(priceOf(later, home.world)).toBe(25);
    home.do(some(1));
    expect(priceOf(later, home.world)).toBe(15);
    const next = table({ mia: 0 }, dearer);
    next.world = structuredClone(home.world);
    next.do(some(20));
    expect(starsIn({ stars: next.world.charts.moss ?? {} })).toBe(15);
  });

  it('keeps the stars of somebody who moves away', () => {
    const home = table({ mia: 20, ben: 6 });
    home.do(some(6), 'ben');
    home.world = farewell(SEA, home.world, 'ben');
    home.do(some(9));
    expect(home.world.charts.moss).toEqual({ ben: 6, mia: 9 });
  });
});

describe('a jar that nobody needs any more', () => {
  const begun = () => {
    const home = table({ mia: 5, ben: 7 });
    home.do(some(4));
    home.do(some(6), 'ben');
    home.do(some(1, 'fog'), 'ben');
    return home.world;
  };

  it('pays everybody back when the pack comes in another way', () => {
    const world = received(withCharts(content, { id: 'fog', stars: 8 }), begun(), ['moss']);
    expect(world.packs).toEqual(['moss']);
    expect(world.jars).toEqual({ fog: { price: 8, stars: { ben: 1 } } });
    expect([world.players.mia?.stars, world.players.ben?.stars]).toEqual([5, 6]);
  });

  it('pays them back as well if nobody offers the chart any more', () => {
    const world = renew(content, begun());
    expect(world.jars).toEqual({});
    expect([world.players.mia?.stars, world.players.ben?.stars]).toEqual([5, 7]);
  });

  it('stays as it is as long as the chart is on offer', () => {
    const world = begun();
    expect(renew(SEA, world)).toEqual(world);
  });
});
