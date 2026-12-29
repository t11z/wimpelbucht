import { describe, expect, it } from 'vitest';
import {
  bedsOf,
  blooms,
  type Catalogue,
  colourKnown,
  flowersOf,
  nightsLeft,
  parentsOf,
  plantOf,
  renew,
  thirstyIn,
} from '../src/index.ts';
import { content, Table, weather } from './world.ts';

const { garden } = content;
/** The same garden, but whatever may happen in a night does. */
const lucky = (from: Catalogue): Catalogue => ({
  ...from,
  garden: { ...from.garden, sprouts: { ...from.garden.sprouts, chance: 1 } },
});
/** Puts flowers in full bloom into the beds, by number. */
const bed = (table: Table, beds: Record<number, string>, name = 'mia'): Table => {
  for (const [n, flower] of Object.entries(beds)) {
    const [plant = '', colour = null] = flower.split('-');
    table.who(name).garden.beds[Number(n)] = { plant, colour, grown: garden.bloom };
  }
  return table;
};
const inBed = (table: Table, n: number) => table.who().garden.beds[n];

describe('a bed', () => {
  it('takes one bulb and shows its colour only once it blooms', () => {
    const table = new Table();
    expect(table.why({ do: 'plant', bed: 0, seed: 'driftwood' })).toBe('unknown');
    expect(table.why({ do: 'plant', bed: 0, seed: 'dahliatuber' })).toBe('missing');
    table.do({ do: 'plant', bed: 0, seed: 'tulipbulb' });
    expect(table.bay.store.tulipbulb).toBe((content.start.store.tulipbulb ?? 0) - 1);
    expect(inBed(table, 0)).toMatchObject({ plant: 'tulip', grown: 0 });
    expect(garden.seeds).toContain(inBed(table, 0)?.colour);
    expect(table.why({ do: 'plant', bed: 0, seed: 'tulipbulb' })).toBe('taken');
    expect(table.why({ do: 'pluck', bed: 0 })).toBe('unripe');
    expect(table.why({ do: 'pluck', bed: 1 })).toBe('empty');
  });

  it('blooms by itself, and in half the time with water', () => {
    for (const watered of [false, true]) {
      const table = new Table();
      table.do({ do: 'plant', bed: 3, seed: 'tulipbulb' });
      let nights = 0;
      while (table.why({ do: 'pluck', bed: 3 })) {
        const now = inBed(table, 3);
        expect(now && nightsLeft(content, now, watered)).toBe(garden.bloom / (watered ? 2 : 1) - nights);
        if (watered) table.do({ do: 'sprinkle', bed: 3 });
        table.sleep();
        nights += 1;
      }
      expect(nights).toBe(garden.bloom / (watered ? 2 : 1));
    }
  });

  it('is watered on its own, and dry again in the morning', () => {
    const table = new Table();
    expect(table.why({ do: 'sprinkle', bed: 0 })).toBe('empty');
    for (const n of [0, 9]) table.do({ do: 'plant', bed: n, seed: 'tulipbulb' });
    const thirsty = () => thirstyIn(content, table.world, table.who().garden);
    expect(thirsty()).toEqual([0, 9]);
    table.do({ do: 'sprinkle', bed: 9 });
    expect(table.why({ do: 'sprinkle', bed: 9 })).toBe('wet');
    expect(thirsty()).toEqual([0]);
    // The soil goes along with a plant that is moved.
    table.do({ do: 'shift', bed: 9, to: 1 });
    expect(thirsty()).toEqual([0]);
    table.sleep();
    expect([inBed(table, 0)?.grown, inBed(table, 1)?.grown]).toEqual([1, 2]);
    expect(thirsty()).toEqual([0, 1]);
  });

  it('is watered by the rain', () => {
    const table = new Table(['mia'], weather('rain'));
    table.do({ do: 'plant', bed: 0, seed: 'tulipbulb' });
    table.sleep();
    expect(table.why({ do: 'sprinkle', bed: 0 })).toBe('wet');
    // Whatever is planted into wet soil has been watered as well.
    table.do({ do: 'plant', bed: 1, seed: 'tulipbulb' });
    expect(thirstyIn(table.content, table.world, table.who().garden)).toEqual([]);
    table.sleep();
    expect([inBed(table, 0)?.grown, inBed(table, 1)?.grown]).toEqual([3, 2]);
  });

  it('gives a flower in its colour and blooms again', () => {
    const table = bed(new Table(), { 0: 'tulip-red' });
    expect(table.do({ do: 'pluck', bed: 0 })).toContainEqual({
      what: 'got',
      goods: { 'tulip-red': 1 },
      where: 'store',
    });
    expect(inBed(table, 0)).toMatchObject({ plant: 'tulip', colour: 'red', grown: garden.bloom - garden.again });
    table.do({ do: 'sprinkle', bed: 0 });
    table.sleep();
    expect(table.why({ do: 'pluck', bed: 0 })).toBeNull();
  });

  it('has no secrets once it has bloomed', () => {
    const table = new Table();
    const known = () => {
      const now = inBed(table, 0);
      return now && colourKnown(content, now);
    };
    table.do({ do: 'plant', bed: 0, seed: 'tulipbulb' });
    expect(known()).toBe(false);
    for (let night = 0; night < garden.bloom; night += 1) table.sleep();
    expect(known()).toBe(true);
    // Its colour stays known although nothing of it is to be seen any more, and wherever it is moved.
    table.do({ do: 'pluck', bed: 0 });
    expect(known()).toBe(true);
    table.do({ do: 'shift', bed: 0, to: 5 });
    table.do({ do: 'shift', bed: 5, to: 0 });
    expect(known()).toBe(true);
    // A new one in its place is a riddle again.
    table.do({ do: 'uproot', bed: 0 });
    table.do({ do: 'plant', bed: 0, seed: 'tulipbulb' });
    expect(known()).toBe(false);
  });

  it('can bear what grows wild elsewhere', () => {
    const table = bed(new Table(), { 5: 'rhubarb' });
    table.do({ do: 'pluck', bed: 5 });
    expect(table.bay.store.rhubarb).toBe(plantOf(content, 'rhubarb')?.fruit?.rhubarb);
  });

  it('may be cleared, and nothing is lost but the colour', () => {
    const table = bed(new Table(), { 0: 'tulip-black' });
    table.do({ do: 'uproot', bed: 0 });
    expect(table.bay.store).toMatchObject({ 'tulip-black': 1, tulipbulb: (content.start.store.tulipbulb ?? 0) + 1 });
    expect(inBed(table, 0)).toBeUndefined();
  });

  it('can be moved, and two change places', () => {
    const table = bed(new Table(), { 0: 'tulip-red', 1: 'dahlia-blue' });
    table.do({ do: 'shift', bed: 0, to: 1 });
    expect([inBed(table, 0)?.plant, inBed(table, 1)?.plant]).toEqual(['dahlia', 'tulip']);
    table.do({ do: 'shift', bed: 1, to: 7 });
    expect([inBed(table, 1), inBed(table, 7)?.colour]).toEqual([undefined, 'red']);
    expect(table.why({ do: 'shift', bed: 7, to: 7 })).toBe('taken');
    expect(table.why({ do: 'shift', bed: 7, to: 99 })).toBe('not-yet');
  });

  it('lies at home and nowhere else', () => {
    const table = bed(new Table(), { 0: 'tulip-red' });
    table.sail('norway');
    expect(table.why({ do: 'pluck', bed: 0 })).toBe('elsewhere');
    expect(table.why({ do: 'sprinkle', bed: 0 })).toBe('elsewhere');
  });
});

describe('a season', () => {
  it('lets its own flowers grow while the others rest, and nothing withers', () => {
    const table = bed(new Table(), { 0: 'tulip-red', 1: 'tulip-white' });
    table.give({ sunflowerseed: 1 }).do({ do: 'plant', bed: 15, seed: 'sunflowerseed' });
    table.do({ do: 'pluck', bed: 1 });
    expect(table.why({ do: 'sprinkle', bed: 0 })).toBe('ripe');
    expect(table.why({ do: 'sprinkle', bed: 1 })).toBeNull();
    expect(table.why({ do: 'sprinkle', bed: 15 })).toBe('season');
    for (let day = 1; day <= content.calendar.season; day += 1) table.sleep();
    // The last night of spring still belongs to the tulips.
    expect(inBed(table, 15)?.grown).toBe(0);
    table.sleep();
    expect(inBed(table, 15)?.grown).toBe(1);
    table.do({ do: 'pluck', bed: 0 });
    table.sleep();
    expect(inBed(table, 0)?.grown).toBe(garden.bloom - garden.again);
    for (let day = 0; day < content.calendar.season * 2; day += 1) table.sleep();
    expect(table.why({ do: 'pluck', bed: 1 })).toBeNull();
    expect(table.why({ do: 'sprinkle', bed: 0 })).toBe('season');
  });
});

describe('two flowers of a kind', () => {
  const night = (beds: Record<number, string>, from = lucky(weather('sun'))) => {
    const table = bed(new Table(['mia'], from), beds);
    return { table, news: table.sleep() };
  };

  it('leave a seedling in a free bed between them, in a mixed colour', () => {
    for (const { of, gives } of garden.mixes) {
      const { table, news } = night({ 0: `tulip-${of[0]}`, 2: `tulip-${of[1]}` });
      expect(inBed(table, 1) ?? inBed(table, 9), of.join(' and ')).toEqual({ plant: 'tulip', colour: gives, grown: 0 });
      expect(news).toContainEqual({ what: 'garden', who: 'mia', blooms: 0, sprouts: garden.sprouts.most });
    }
  });

  it('have children that take after one of them if the paint box knows no better', () => {
    const { table } = night({ 0: 'tulip-black', 2: 'tulip-white' });
    expect(['black', 'white']).toContain((inBed(table, 1) ?? inBed(table, 9))?.colour);
    const same = night({ 0: 'tulip-black', 2: 'tulip-black' }).table;
    expect((inBed(same, 1) ?? inBed(same, 9))?.colour).toBe('black');
  });

  it('need to be of one kind, in bloom, in their season and next to the bed', () => {
    const lonely: Record<number, string>[] = [
      { 0: 'tulip-red', 2: 'dahlia-red' },
      { 0: 'dahlia-red', 2: 'dahlia-white' },
      { 0: 'rhubarb', 2: 'rhubarb' },
      { 0: 'tulip-red', 3: 'tulip-white' },
      // The end of one row is not next to the beginning of the following one.
      { 7: 'tulip-red', 8: 'tulip-white' },
    ];
    for (const beds of lonely) expect(Object.keys(night(beds).table.who().garden.beds)).toHaveLength(2);
    const table = bed(new Table(['mia'], lucky(weather('sun'))), { 0: 'tulip-red', 2: 'tulip-white' });
    table.do({ do: 'pluck', bed: 0 });
    table.sleep();
    expect(Object.keys(table.who().garden.beds)).toHaveLength(2);
  });

  it('do so in about every other night, and never in more beds than two', () => {
    const table = new Table();
    let grown = 0;
    for (let day = 1; day <= content.calendar.season; day += 1) {
      table.who().garden.beds = {};
      bed(table, { 0: 'tulip-red', 2: 'tulip-white', 4: 'tulip-red', 6: 'tulip-white' });
      expect(parentsOf(content, table.who().garden, 1, 'spring')).toHaveLength(2);
      table.sleep();
      const young = Object.keys(table.who().garden.beds).length - 4;
      expect(young).toBeLessThanOrEqual(garden.sprouts.most);
      grown += young;
    }
    expect(grown).toBeGreaterThan(content.calendar.season);
  });
});

describe('blue', () => {
  it('comes out of a bucket from the north and stays', () => {
    const table = bed(new Table(), { 0: 'tulip-white', 1: 'tulip-red', 2: 'rhubarb' });
    expect(table.why({ do: 'tint', bed: 0 })).toBe('missing');
    table.give({ meltwater: 2 });
    expect(table.why({ do: 'tint', bed: 1 })).toBe('colour');
    expect(table.why({ do: 'tint', bed: 2 })).toBe('colour');
    table.do({ do: 'tint', bed: 0 });
    expect(table.why({ do: 'tint', bed: 0 })).toBe('colour');
    table.do({ do: 'pluck', bed: 0 });
    expect(table.bay.store).toMatchObject({ meltwater: 1, 'tulip-blue': 1 });
    expect(table.why({ do: 'tint', bed: 0 })).toBe('unripe');
    expect(inBed(table, 0)?.colour).toBe('blue');
  });
});

describe('the collection', () => {
  it('has one place for each flower and pays for it once', () => {
    const table = new Table().give({ 'tulip-black': 2, driftwood: 1 });
    expect(table.why({ do: 'show', good: 'driftwood' })).toBe('unknown');
    expect(table.why({ do: 'show', good: 'dahlia-black' })).toBe('missing');
    expect(table.do({ do: 'show', good: 'tulip-black' })).toContainEqual({ what: 'stars', who: 'mia', count: 3 });
    expect(table.why({ do: 'show', good: 'tulip-black' })).toBe('shown');
    expect(table.bay.store['tulip-black']).toBe(1);
  });

  it('belongs to each player', () => {
    const table = new Table(['mia', 'ben']).give({ 'tulip-red': 2 });
    table.do({ do: 'show', good: 'tulip-red' });
    table.do({ do: 'show', good: 'tulip-red' }, 'ben');
    expect([table.who().stars, table.who('ben').stars]).toEqual([1, 1]);
    bed(table, { 0: 'tulip-red' });
    expect(table.why({ do: 'pluck', bed: 0 }, 'ben')).toBe('empty');
  });

  it('is worth a second boat in stars', () => {
    const stars = flowersOf(content).reduce(
      (sum, { colour }) => sum + (garden.colours.find(({ id }) => id === colour)?.stars ?? 0),
      0,
    );
    expect(flowersOf(content)).toHaveLength(36);
    expect(stars).toBe(56);
  });
});

describe('a flower as a present', () => {
  it('is loved for its colour, whatever kind it is, and earns one star for that', () => {
    const table = new Table(['mia'], weather('sun')).give({ 'tulip-red': 1, 'dahlia-red': 1, 'tulip-white': 1 });
    table.sail('norway');
    for (const [good, stars] of [
      ['tulip-white', 0],
      ['tulip-red', 1],
      ['dahlia-red', 1],
    ] as const) {
      table.at('norway').store[good] = 1;
      table.do({ do: 'give', who: 'norway', good });
      expect(table.who().stars, good).toBe(stars);
      table.sleep();
    }
  });
});

describe('a further row', () => {
  it('is bought with stars', () => {
    const table = new Table();
    const { columns, rows, most } = garden;
    expect(bedsOf(content, table.who())).toBe(columns * rows);
    expect(table.why({ do: 'plant', bed: columns * rows, seed: 'tulipbulb' })).toBe('not-yet');
    expect(table.why({ do: 'buy', ware: 'garden-row' })).toBe('stars');
    table.who().stars = content.shop['garden-row']?.price ?? 0;
    table.do({ do: 'buy', ware: 'garden-row' });
    expect(bedsOf(content, table.who())).toBe(columns * most);
    expect(table.why({ do: 'plant', bed: columns * rows, seed: 'tulipbulb' })).toBeNull();
  });
});

describe('a world from before there were gardens', () => {
  it('gets empty ones', () => {
    const { world } = new Table();
    const { garden: _, shown: __, ...old } = world.players.mia ?? {};
    const renewed = renew(content, { ...world, players: { mia: old as never } });
    expect(renewed.players.mia).toMatchObject({ garden: { beds: {}, wet: false }, shown: [] });
    expect(blooms(content, { plant: 'tulip', colour: 'red', grown: garden.bloom })).toBe(true);
  });
});
