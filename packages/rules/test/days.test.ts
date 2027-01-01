import { describe, expect, it } from 'vitest';
import { builder, type Farm, Game, Household, lister, quester, wayTo, whim } from '../scripts/bots.ts';
import {
  type Action,
  actionSchema,
  addressOf,
  amount,
  bedsOf,
  chance,
  colourOf,
  contentsOf,
  cratesOf,
  type Entry,
  furnitureOf,
  hut,
  keyOf,
  landOf,
  newWorld,
  pack,
  partyOf,
  placeOf,
  plantOf,
  replay,
  type Stock,
  starsIn,
  takenBy,
  unpack,
  type World,
  whyNotThere,
  without,
  worldSchema,
} from '../src/index.ts';
import { content, withCharts } from './world.ts';

const HOUSES = [content.start.house, ...Object.values(content.houses).map(({ house }) => house)];
/** With sea charts to save up for, as on a server that packs have come to. */
const SEA = withCharts(content, { id: 'moss', stars: 9 }, { id: 'fog', stars: 40 }, { id: 'moon', late: true });

/** What has to be true of a world on any day, whatever anybody has done. */
function expectSound(world: World): void {
  const stocks = [
    ...Object.values(world.islands).map(({ store }) => store),
    ...Object.values(world.players).map(({ hold }) => hold),
    ...Object.values(world.players).flatMap(({ used }) => Object.values(used).map(contentsOf)),
  ];
  for (const stock of stocks)
    for (const [good, count] of Object.entries(stock)) {
      expect(content.goods[good], good).toBeDefined();
      expect(Number.isSafeInteger(count) && count > 0, `${count} ${good}`).toBe(true);
    }
  for (const player of Object.values(world.players)) {
    expect(cratesOf(player.hold, content.goods)).toBeLessThanOrEqual(player.crates);
    expect(player.stars).toBeGreaterThanOrEqual(0);
    expect(unpack(player.house)?.flaws()).toEqual([]);
    const standing = unpack(player.house)?.things.filter(({ what }) => !furnitureOf(what).flat);
    const pieces = new Map(standing?.map((thing) => [addressOf(thing), furnitureOf(thing.what)]));
    for (const [at, { holds = {} }] of Object.entries(player.used)) {
      const { places = 0, single = false } = pieces.get(at) ?? {};
      if (Object.keys(holds).length) expect(Math.max(...Object.keys(holds).map(Number)), at).toBeLessThan(places);
      if (single) for (const { count } of Object.values(holds)) expect(count).toBe(1);
    }
    for (const [n, bed] of Object.entries(player.garden.beds)) {
      expect(Number(n)).toBeLessThan(bedsOf(content, player));
      expect(bed.grown >= 0 && bed.grown <= content.garden.bloom, `${bed.plant} ${bed.grown}`).toBe(true);
      const colour = plantOf(content, bed.plant)?.fruit ? null : (colourOf(content, bed.colour ?? '')?.id ?? '?');
      expect(bed.colour).toBe(colour);
    }
  }
  for (const [id, { price, stars }] of Object.entries(world.jars)) {
    expect(Math.min(...Object.values(stars)), id).toBeGreaterThan(0);
    expect(starsIn({ stars }), id).toBeLessThan(price);
    expect(world.charts[id]).toBeUndefined();
  }
  // Nobody sits in two boats, or in one that is somewhere else.
  const seated = Object.values(world.players).flatMap(({ guests }) => guests);
  expect(new Set(seated).size).toBe(seated.length);
  for (const { at, voyage, guests } of Object.values(world.players))
    for (const guest of guests.map((id) => world.players[id])) {
      expect(guest?.guests).toEqual([]);
      expect([guest?.at, Boolean(guest?.voyage)]).toEqual([at, Boolean(voyage)]);
    }
  // Whoever comes along does so with one of them.
  const along = Object.values(world.players).flatMap(({ crew, voyage }) => (voyage ?? { crew }).crew ?? []);
  expect(new Set(along).size).toBe(along.length);
  for (const [id, { plots, outdoors }] of Object.entries(world.islands)) {
    const about = content.islands[id];
    expect(plots.length).toBeLessThanOrEqual((about?.plots ?? 0) + (about?.earned ?? 0));
    const [taken, land] = [takenBy(content, outdoors), landOf(content, world, id)];
    for (const [at, piece] of Object.entries(outdoors.pieces))
      expect(
        whyNotThere(content, world, id, piece, placeOf(at), { ignore: at, taken, land }),
        `${at} ${piece.what}`,
      ).toBe(null);
    for (const at of Object.keys(outdoors.paving)) expect(['house', null], at).not.toContain(land(...placeOf(at)));
  }
  // It can be sent, and whoever takes it along to another server finds it as it was.
  expect(worldSchema.parse(JSON.parse(JSON.stringify(world)))).toEqual(world);
}

/** Days until the own pennant hangs over Norwegen. */
const daysOf = (play: (game: Game, fields: number) => void, fields: number, world?: World): number => {
  const game = new Game(content, 'mia', world);
  const first = game.world.day;
  while (!game.me.pennants.length && game.world.day < first + 60) play(game, fields);
  return game.world.day - first;
};

describe('the first days', () => {
  it('put a roof over the crate on the first one and add a room on the second', () => {
    const game = new Game(content);
    const crate = unpack(content.start.house) ?? hut();
    const roofed = crate.with(keyOf('y', 1, 1, 0), 0);
    const wider = roofed?.add(0, 1);
    if (!roofed || !wider) throw new Error('No such house.');
    game.gatherAll();
    game.must({ do: 'trade', trade: 'oven', times: 1 });
    game.must({ do: 'build', house: pack(roofed) });
    game.install('saw');
    game.dig(1, 'flax');
    game.tend();
    game.make('saw');
    game.must({ do: 'sleep' });
    game.gatherAll();
    game.must({ do: 'trade', trade: 'oven', times: 1 });
    game.make('saw');
    game.must({ do: 'build', house: pack(wider) });
    expect(game.world.day).toBe(2);
  });

  it('lead to the pennant equally fast by the list and by the quest', () => {
    for (const fields of [1, 2, 3]) {
      const [list, quest] = [daysOf(lister, fields), daysOf(quester, fields)];
      expect(Math.abs(list - quest), `${fields} fields`).toBeLessThanOrEqual(1);
      expect(Math.max(list, quest)).toBeLessThanOrEqual(8);
    }
  });

  it('finish every house that can be copied within a month', () => {
    for (const { id, house } of Object.values(content.houses)) {
      const game = new Game(content);
      while (game.me.house !== house && game.world.day < 60) {
        const before = game.me.house;
        builder(game, { fields: 2 }, wayTo(house), house);
        if (game.me.house === before && game.priceOf(house).due && pack(unpack(before) ?? hut()) === house) break;
        const [now, then] = [unpack(game.me.house), unpack(house)];
        if (now && then && now.rooms().length === then.rooms().length && !Object.keys(game.priceOf(house).due).length)
          break;
      }
      expect(game.world.day, id).toBeLessThanOrEqual(30);
    }
  });
});

describe('a house with all its rooms', { timeout: 30_000 }, () => {
  const YEAR = 4 * content.calendar.season;
  /** On which day everybody has built all of it, the fastest first. */
  const finished = (names: readonly string[], farm: Farm): number[] => {
    const household = new Household(content, names);
    while (!household.isFull && household.day <= 2 * YEAR) household.play(farm);
    return household.rooms.map((days) => days.at(-1) ?? 0).sort((a, b) => a - b);
  };

  it('takes somebody on their own about a year, one room every other day', () => {
    const household = new Household(content, ['mia']);
    while (!household.isFull && household.day <= 2 * YEAR) household.play({ fields: 2 });
    const days = household.rooms[0] ?? [];
    expect(days).toHaveLength(27);
    expect(days.at(-1)).toBeGreaterThan(YEAR * 0.8);
    expect(days.at(-1)).toBeLessThan(YEAR * 1.2);
    // Nobody ever waits for more than a week.
    for (const [n, day] of days.entries()) expect(day - (days[n - 1] ?? 0), `room ${n + 1}`).toBeLessThanOrEqual(7);
  });

  it('takes a household of four no longer, although everybody builds their own', () => {
    const days = finished(['mia', 'ben', 'ida', 'tom'], { fields: 2 });
    expect(days[0]).toBeGreaterThan(YEAR * 0.6);
    expect(days.at(-1)).toBeLessThan(YEAR * 1.2);
  });

  it('is done sooner with a second saw, for the price of a plot, and still not in a season', () => {
    const [days = 0] = finished(['mia'], { fields: 2, saws: 2 });
    expect(days).toBeGreaterThan(2 * content.calendar.season);
    expect(days).toBeLessThan(YEAR * 0.8);
  });
});

describe('somebody who presses everything', () => {
  it('never gets the world into a state it cannot be in, and always finds a way out', { timeout: 30_000 }, () => {
    const worked = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const roll = chance(seed);
      const game = new Game(SEA, 'mia', newWorld(SEA, seed));
      // Every other one finds full stores, or nobody would ever get round to the expensive things.
      if (seed % 2)
        for (const { store } of Object.values(game.world.islands))
          for (const good of Object.keys(content.goods)) store[good] = 400;
      // Every third one comes when everything has been brought. Some things only begin after that.
      if (seed % 3 === 0)
        for (const [id, island] of Object.entries(game.world.islands))
          island.list = content.islands[id]?.lists.length ?? 0;
      for (let n = 0; n < 5000; n += 1) {
        const action = whim(game, roll, HOUSES);
        if (!game.try(action)) continue;
        worked.add(action.do);
        if (n % 10 === 0) expectSound(game.world);
      }
      expectSound(game.world);
      // However it looks by now, there is a way to a pennant, and a short one.
      if (game.me.voyage) game.must({ do: 'land', at: content.start.home });
      if (!game.isHome) game.sail(content.start.home);
      game.world.players.mia = { ...game.me, pennants: [], lived: {} };
      expect(daysOf(lister, 2, game.world), `seed ${seed}`).toBeLessThanOrEqual(14);
    }
    const deeds = actionSchema.options.map((option) => option.shape.do.value);
    // On one's own there is nobody to get up again for, and no other boat.
    expect(deeds.filter((deed) => !worked.has(deed))).toEqual(['come', 'leave', 'wake', 'board']);
  });
});

describe('two at one table', () => {
  it('share a world that stays sound, whoever comes, goes or falls asleep first', { timeout: 30_000 }, () => {
    const roll = chance(26);
    const mia = new Game(SEA, 'mia', newWorld(SEA, 21));
    const ben = new Game(SEA, 'ben', mia.world);
    let world = ben.world;
    let woken = 0;
    let together = 0;
    for (let n = 0; n < 12_000; n += 1) {
      const game = roll() < 0.5 ? mia : ben;
      game.world = world;
      const there = game.me.present;
      const goes = roll() < (there ? 0.002 : 0.05);
      const action: Action = goes
        ? { do: there ? 'leave' : 'come' }
        : there
          ? whim(game, roll, HOUSES)
          : { do: 'leave' };
      const party = action.do === 'land' ? partyOf(world, game.by).length : 0;
      if (game.try(action)) {
        if (action.do === 'wake') woken += 1;
        if (party > 1) together += 1;
      }
      world = game.world;
      if (n % 20 === 0) expectSound(world);
    }
    // Nobody waits for ever: the day has gone on although each of them was away now and then.
    expect(world.day).toBeGreaterThan(10);
    expect(woken).toBeGreaterThan(0);
    expect(together).toBeGreaterThan(0);
  });
});

describe('the logbook', () => {
  /** Two hundred things that worked, and the world they led to. */
  const played = () => {
    const from = newWorld(content, 9);
    const game = new Game(content, 'mia', from);
    const log: Entry[] = [{ by: 'mia', action: { do: 'come' } }];
    const roll = chance(9);
    while (log.length < 200) {
      const action = whim(game, roll, HOUSES);
      if (game.try(action)) log.push({ by: 'mia', action });
    }
    return { from, log, world: game.world };
  };

  it('leads to the same world every time', () => {
    const { from, log, world } = played();
    expect(replay(content, from, log)).toEqual({ world, dropped: [] });
  });

  it('takes one thing back and names what no longer works without it', () => {
    const from = newWorld(content, 1);
    const deeds = [
      { do: 'come' },
      { do: 'gather', source: 'driftwood', spot: 0 },
      { do: 'dig', plot: 0 },
      { do: 'sow', plot: 0, crop: 'flax' },
      { do: 'gather', source: 'stones', spot: 0 },
      { do: 'water', plot: 0, row: 0 },
    ] as const;
    const log = deeds.map((action) => ({ by: 'mia', action }));
    const { world, dropped } = without(content, from, log, 2);
    expect(dropped).toEqual([3, 5]);
    const store: Stock = world.islands.bay?.store ?? {};
    expect(amount(store, 'driftwood')).toBe((content.start.store.driftwood ?? 0) + 1);
    expect(amount(store, 'stone')).toBe((content.start.store.stone ?? 0) + 1);
    expect(world.islands.bay?.plots[0]?.use).toBeNull();
  });

  it('leaves the world alone that it starts from', () => {
    const { from } = played();
    expect(from).toEqual(newWorld(content, 9));
  });
});
