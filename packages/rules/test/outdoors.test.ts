import { describe, expect, it } from 'vitest';
import {
  type Action,
  type Catalogue,
  check,
  costOf,
  type Ground,
  landOf,
  type Metre,
  metre,
  metresOf,
  Plan,
  type Player,
  pack,
  pieceOf,
  plus,
  renew,
  type Stock,
  sum,
  wishesOn,
} from '../src/index.ts';
import { content, Table, weather } from './world.ts';

/** What has to be there, or the test makes no sense. */
function must<T>(one: T | undefined): T {
  if (one === undefined) throw new Error('It is not there.');
  return one;
}
const PLENTY = { driftwood: 90, plank: 90, stone: 90, tile: 90, glass: 90, blanket: 9, nut: 9, 'tulip-red': 9 };
const rich = (from?: Catalogue) => new Table(['mia', 'leo'], from).give(PLENTY);
/** The first place from the north-west where a whole block is of one kind. */
function find(table: Table, kind: Ground, [w, d]: readonly [number, number] = [1, 1], at = 'bay', from = -99): Metre {
  const { map } = table.content.islands[at] ?? {};
  const land = landOf(table.content, table.world, at);
  if (!map) throw new Error('There is no map.');
  for (let z = Math.max(from, map.z); z < map.z + map.rows.length; z += 1)
    for (let x = map.x; x < map.x + (map.rows[0]?.length ?? 0); x += 1) {
      const all = Array.from({ length: w * d }, (_, n) => land(x + (n % w), z + Math.floor(n / w)));
      if (all.every((one) => one === kind)) return [x, z];
    }
  throw new Error(`There is no ${kind}.`);
}
const put = (what: string, [x, z]: Metre, more: Partial<Extract<Action, { do: 'put' }>> = {}): Action => ({
  do: 'put',
  what,
  x,
  z,
  turn: 0,
  tone: null,
  flower: null,
  ...more,
});
const standing = (table: Table) => Object.keys(table.bay.outdoors.pieces);

describe('a piece out of doors', () => {
  it('is paid from the store and comes back whole', () => {
    const table = rich();
    const before = { ...table.bay.store };
    const [x, z] = find(table, 'meadow');
    table.do(put('lantern', [x, z]));
    expect(table.bay.outdoors.pieces[metre(x, z)]).toEqual({ what: 'lantern', turn: 0, tone: null, flower: null });
    expect(table.bay.store.glass).toBe(PLENTY.glass - 1);
    // Whoever is there may take it away again, whoever has put it up.
    table.do({ do: 'lift', x, z }, 'leo');
    expect(table.bay.store).toEqual(before);
    expect(table.why({ do: 'lift', x, z })).toBe('empty');
  });

  it('has a light that anybody may put out, and it stays out wherever the lantern goes', () => {
    const table = rich();
    const [x, z] = find(table, 'meadow', [3, 3]);
    table.do(put('lantern', [x, z]));
    table.do(put('stump', [x + 2, z]));
    expect(table.why({ do: 'flick', x: x + 2, z })).toBe('unknown');
    expect(table.why({ do: 'flick', x: x + 1, z })).toBe('empty');
    table.do({ do: 'flick', x, z }, 'leo');
    table.do({ do: 'adjust', x, z, to: [x, z + 1], turn: 1, tone: null });
    expect(table.bay.outdoors.pieces[metre(x, z + 1)]?.off).toBe(true);
    table.do({ do: 'flick', x, z: z + 1 });
    expect(table.bay.outdoors.pieces[metre(x, z + 1)]).toEqual({ what: 'lantern', turn: 1, tone: null, flower: null });
  });

  it('needs room for all of it, whichever way it is turned', () => {
    const table = rich();
    const [x, z] = find(table, 'meadow', [3, 3]);
    table.do(put('bench', [x, z]));
    expect(metresOf(must(pieceOf(content, 'bench')), 1, x, z)).toEqual([
      [x, z],
      [x, z + 1],
    ]);
    expect(table.why(put('stump', [x + 1, z]))).toBe('taken');
    expect(table.why(put('stump', [x, z + 1]))).toBeNull();
    // It may turn on the spot, where only its own feet are in the way.
    table.do({ do: 'adjust', x, z, to: [x, z], turn: 1, tone: 'sun' });
    expect(table.why(put('stump', [x + 1, z]))).toBeNull();
    expect(table.why(put('stump', [x, z + 1]))).toBe('taken');
    table.do({ do: 'adjust', x, z, to: [x + 1, z + 1], turn: 0, tone: null });
    expect(standing(table)).toEqual([metre(x + 1, z + 1)]);
  });

  it('stands on the ground it is made for, and never on a way', () => {
    const table = rich();
    expect(table.why(put('lantern', find(table, 'way')))).toBe('way');
    expect(table.why(put('lantern', [-190, 0]))).toBe('ground');
    expect(table.why(put('castle', find(table, 'meadow')))).toBe('ground');
    expect(table.why(put('castle', find(table, 'sand')))).toBeNull();
  });

  it('is painted only if it can be, and takes a flower only if it wants one', () => {
    const table = rich();
    const at = find(table, 'meadow');
    expect(table.why(put('lantern', at, { tone: 'sun' }))).toBe('unknown');
    expect(table.why(put('bench', at, { flower: 'tulip-red' }))).toBe('flower');
    expect(table.why(put('tub', at))).toBe('flower');
    expect(table.why(put('tub', at, { flower: 'driftwood' }))).toBe('flower');
    table.do(put('tub', at, { flower: 'tulip-red', tone: 'berry' }));
    expect(table.bay.store['tulip-red']).toBe(8);
    table.do({ do: 'lift', x: at[0], z: at[1] });
    expect(table.bay.store['tulip-red']).toBe(9);
  });

  it('may need a drawing first, and everybody buys their own', () => {
    const table = rich();
    const at = find(table, 'meadow', [3, 3]);
    expect(table.why(put('fountain', at))).toBe('drawing');
    table.who().stars = must(content.shop['drawing-fountain']).price;
    table.do({ do: 'buy', ware: 'drawing-fountain' });
    expect(table.why(put('fountain', at), 'leo')).toBe('drawing');
    table.do(put('fountain', at));
    expect(standing(table)).toEqual([metre(...at)]);
  });

  it('asks for a pennant on an island that is not home, and goes into the hold there', () => {
    const table = rich();
    table.sail('norway');
    const at = find(table, 'meadow', [1, 1], 'norway');
    table.who().hold = { driftwood: 2, glass: 1 };
    expect(table.why(put('lantern', at))).toBe('pennant');
    table.who().pennants.push('norway');
    table.do(put('lantern', at));
    expect(table.who().hold).toEqual({});
    table.do({ do: 'lift', x: at[0], z: at[1] });
    expect(table.who().hold).toEqual({ driftwood: 2, glass: 1 });
  });

  it('has an end somewhere', () => {
    const few = { ...content, outdoors: { ...content.outdoors, most: { pieces: 1, paving: 2 } } };
    const table = rich(few);
    const [x, z] = find(table, 'meadow', [4, 1]);
    table.do(put('stump', [x, z]));
    expect(table.why(put('stump', [x + 1, z]))).toBe('enough');
    const metres: [number, number][] = [0, 1, 2].map((n) => [x + n, z]);
    expect(table.why({ do: 'pave', what: 'boards', metres })).toBe('enough');
    table.do({ do: 'pave', what: 'boards', metres: metres.slice(0, 2) });
    // Laying something else on the same ground makes it no fuller.
    expect(table.why({ do: 'pave', what: 'stepping', metres: metres.slice(0, 2) })).toBeNull();
  });
});

describe('paving', () => {
  it('may lie on the ways and under whatever stands there', () => {
    const table = rich();
    const before: Stock = { ...table.bay.store };
    const [x, z] = find(table, 'way', [3, 1]);
    const metres: [number, number][] = [0, 1, 2].map((n) => [x + n, z]);
    table.do({ do: 'pave', what: 'stepping', metres });
    expect(table.bay.store.stone).toBe((before.stone ?? 0) - 3);
    expect(table.why({ do: 'pave', what: 'stepping', metres })).toBe('taken');
    // Only what is new is paid, and what lay there comes back.
    table.do({ do: 'pave', what: 'bricks', metres: metres.slice(1) });
    expect([table.bay.store.stone, table.bay.store.tile]).toEqual([(before.stone ?? 0) - 1, PLENTY.tile - 2]);
    table.do({ do: 'bare', metres });
    expect(table.bay.store).toEqual(before);
    expect(table.why({ do: 'bare', metres })).toBe('empty');
    const at = find(table, 'meadow');
    table.do(put('stump', at));
    expect(table.why({ do: 'pave', what: 'boards', metres: [[...at]] })).toBeNull();
    expect(table.why({ do: 'pave', what: 'boards', metres: [[-190, 0]] })).toBe('ground');
  });
});

describe('the lot of the own house', () => {
  const { x, z } = must(content.islands.bay?.map?.lots[0]);

  it('is a garden as far as the house does not reach, and one gets out of every door', () => {
    const table = rich();
    const land = landOf(content, table.world, 'bay');
    expect(land(Math.floor(x), Math.floor(z))).toBe('house');
    expect(land(Math.floor(x), Math.floor(z - 2.4))).toBe('way');
    expect(land(Math.floor(x + 4), Math.floor(z - 4))).toBe('meadow');
    expect(table.why(put('stump', [Math.floor(x), Math.floor(z)]))).toBe('house');
    expect(table.why({ do: 'pave', what: 'boards', metres: [[Math.floor(x), Math.floor(z)]] })).toBe('house');
    expect(table.why({ do: 'pave', what: 'boards', metres: [[Math.floor(x), Math.floor(z - 2.4)]] })).toBeNull();
  });

  it('is cleared when the house grows, and everything goes back into the store', () => {
    const table = rich();
    const beside: [number, number] = [Math.floor(x + 4), Math.floor(z)];
    const away: [number, number] = [Math.floor(x - 5), Math.floor(z - 4)];
    table.do(put('stump', beside));
    table.do(put('stump', away));
    table.do({ do: 'pave', what: 'stepping', metres: [beside, away] });
    const plan = new Plan();
    plan.high[4] = 1;
    plan.high[5] = 1;
    plan.settle();
    const { driftwood = 0, stone = 0 } = table.bay.store;
    const news = table.do({ do: 'build', house: pack(plan) });
    const paid = news.filter((one) => one.what === 'paid').reduce<Stock>((all, { goods }) => plus(all, goods), {});
    expect(standing(table)).toEqual([metre(...away)]);
    expect(Object.keys(table.bay.outdoors.paving)).toEqual([metre(...away)]);
    expect(table.bay.store.driftwood).toBeGreaterThanOrEqual(driftwood + 2 - (paid.driftwood ?? 0));
    expect(table.bay.store.stone).toBeGreaterThanOrEqual(stone + 1 - (paid.stone ?? 0));
  });
});

describe('a household of four', () => {
  const map = must(content.islands.bay?.map);
  const garden = must(map.garden);
  const four = ['mia', 'leo', 'ada', 'tom'];
  const middle = (place: { x: number; z: number }): Metre => [Math.floor(place.x), Math.floor(place.z)];
  const bed = (n: number): Metre => {
    const { x, z } = must(map.lots[n]);
    return middle({ x: x + garden.x, z: z + garden.z });
  };

  it('has a lot and a garden for everybody, and none for a fifth', () => {
    const table = new Table(four);
    const land = landOf(content, table.world, 'bay');
    expect(four.map((name) => table.who(name).lot)).toEqual([0, 1, 2, 3]);
    for (const [n, lot] of map.lots.entries()) {
      expect(land(...middle(lot)), `lot ${n}`).toBe('house');
      expect(land(...bed(n)), `garden ${n}`).toBeNull();
    }
    expect(table.why({ do: 'come' }, 'eva')).toBe('full');
    expect(table.why({ do: 'come' }, 'tom')).toBeNull();
  });

  it('has room for every house to grow to its full size without touching another one or a garden', () => {
    const plan = new Plan();
    plan.high.fill(3);
    plan.settle();
    const table = new Table(four);
    for (const name of four) table.who(name).house = pack(plan);
    const land = landOf(content, table.world, 'bay');
    for (const [n, { x, z }] of map.lots.entries()) {
      // Two metres in front of every wall one can still walk around the house.
      for (const [u, v] of [
        [-7.4, 0],
        [6.4, 0],
        [0, -7.4],
        [0, 6.4],
        [-7.4, -7.4],
        [6.4, 6.4],
      ] as const)
        expect(['meadow', 'way', 'lot'], `beside house ${n}`).toContain(land(...middle({ x: x + u, z: z + v })));
      expect(land(...bed(n))).toBeNull();
    }
  });

  it('may use a lot nobody lives on, and whoever moves in finds it empty', () => {
    const table = rich();
    const [lawn, beds] = [middle(must(map.lots[2])), bed(2)];
    const before = { ...table.bay.store };
    table.do(put('stump', lawn));
    table.do({ do: 'pave', what: 'stepping', metres: [[...beds]] });
    expect(table.bay.store).not.toEqual(before);
    table.do({ do: 'come' }, 'ada');
    expect(standing(table)).toEqual([]);
    expect(table.bay.outdoors.paving).toEqual({});
    expect(table.bay.store).toEqual(before);
    // Coming back is not moving in.
    table.do({ do: 'leave' }, 'ada');
    expect(table.do({ do: 'come' }, 'ada')).toEqual([]);
  });
});

describe('a bay that has been laid out anew', () => {
  it('keeps what still stands well, and everything else goes back into the store', () => {
    const table = rich();
    const good = find(table, 'meadow');
    table.do(put('lantern', good));
    table.do({ do: 'pave', what: 'stepping', metres: [[...good]] });
    const store = { ...table.bay.store };
    const old = structuredClone(table.world);
    const { pieces, paving } = must(old.islands.bay).outdoors;
    const { x, z } = must(content.islands.bay?.map?.lots[0]);
    pieces[metre(Math.floor(x), Math.floor(z))] = { what: 'tub', turn: 0, tone: null, flower: 'tulip-red' };
    pieces[metre(-190, 0)] = { what: 'nothing like that', turn: 0, tone: null, flower: null };
    paving[metre(-190, 0)] = 'bricks';
    delete (must(old.players.leo) as Partial<Player>).lot;
    const world = renew(content, old);
    const back = sum(costOf(must(pieceOf(content, 'tub')), 'tulip-red'), { tile: 1 });
    expect(Object.keys(world.islands.bay?.outdoors.pieces ?? {})).toEqual([metre(...good)]);
    expect(Object.keys(world.islands.bay?.outdoors.paving ?? {})).toEqual([metre(...good)]);
    expect(world.islands.bay?.store).toEqual(sum(store, back));
    expect(world.players.leo?.lot).toBe(1);
    // Opening it once more changes nothing.
    expect(renew(content, world)).toEqual(world);
  });
});

describe('a night', () => {
  it('leaves everything that was paid for where it is', () => {
    const table = rich(weather('rain'));
    table.do(put('lantern', find(table, 'meadow')));
    for (let n = 0; n < 3 * content.calendar.season; n += 1) table.sleep('mia', 'leo');
    expect(standing(table)).toHaveLength(1);
  });

  it('washes sand castles away if it rains, and melts snowmen with the winter', () => {
    const dry = rich();
    const at = find(dry, 'sand');
    dry.do(put('castle', at));
    dry.sleep('mia', 'leo');
    expect(standing(dry)).toHaveLength(1);
    const wet = rich(weather('rain'));
    wet.do(put('castle', at));
    wet.sleep('mia', 'leo');
    expect(standing(wet)).toHaveLength(0);
    const { season } = content.calendar;
    expect(dry.why(put('snowman', find(dry, 'meadow')))).toBe('season');
    dry.world.day = 4 * season;
    dry.do(put('snowman', find(dry, 'meadow')));
    dry.sleep('mia', 'leo');
    expect(standing(dry)).toEqual([metre(...at)]);
    // In Norway it is always winter.
    dry.who().pennants.push('norway');
    dry.sail('norway');
    dry.do(put('snowman', find(dry, 'meadow', [1, 1], 'norway')));
    dry.sleep('mia', 'leo');
    expect(Object.keys(dry.norway.outdoors.pieces)).toHaveLength(1);
  });
});

describe('what the residents wish for', () => {
  const doors = must(content.islands.bay?.map?.doors);

  it('pleases them once, when it is near enough', () => {
    const table = rich();
    const wish = must(wishesOn(content, table.world, 'bay').find(({ who }) => who === 'hugo'));
    table.do(put('lantern', find(table, 'meadow')));
    expect(table.bay.outdoors.pleased).toEqual([]);
    const { x, z } = must(doors.hugo);
    const near = Array.from({ length: 49 }, (_, n): Metre => [x - 3 + (n % 7), z - 3 + Math.floor(n / 7)]);
    const free = near.filter((at) => table.why(put('lantern', at)) === null);
    const news = table.do(put('lantern', must(free[0])));
    expect(news).toContainEqual({ what: 'pleased', who: 'hugo', island: 'bay' });
    expect(table.who().stars).toBe(wish.stars);
    expect(table.do(put('lantern', must(free.at(-1)))).some((one) => one.what === 'pleased')).toBe(false);
    expect(wishesOn(content, table.world, 'bay').some(({ who }) => who === 'hugo')).toBe(false);
    expect(table.who().stars).toBe(wish.stars);
  });

  it('can be put up somewhere near every door', () => {
    for (const { who, door, what, count } of wishesOn(content, new Table().world, 'bay')) {
      const table = rich();
      table.who().owned.push(...Object.keys(content.shop));
      for (let n = 0; n < 169 && !table.bay.outdoors.pleased.includes(who); n += 1) {
        const at: Metre = [door.x - 6 + (n % 13), door.z - 6 + Math.floor(n / 13)];
        const action = put(what, at, { flower: pieceOf(content, what)?.flower ? 'tulip-red' : null });
        if (table.why(action) === null) table.do(action);
      }
      expect(table.bay.outdoors.pleased, `${who}, ${count} × ${what}`).toContain(who);
    }
  });
});

describe('everything out of doors', () => {
  it('is there after an old world has been opened', () => {
    const table = rich();
    const old = structuredClone(table.world);
    for (const island of Object.values(old.islands)) delete (island as Partial<typeof island>).outdoors;
    expect(renew(content, old).islands.bay?.outdoors).toEqual({ paving: {}, pieces: {}, pleased: [] });
  });

  it('costs nothing if it does not last', () => {
    const [one, ...rest] = content.outdoors.pieces;
    const first = must(one);
    const pieces = [{ ...first, washes: true as const }, ...rest];
    const wrong = { ...content, outdoors: { ...content.outdoors, pieces } };
    expect(check(wrong)).toContain('outdoors: "lantern" does not last and costs something');
    expect(costOf(first, null)).toBe(first.cost);
  });
});
