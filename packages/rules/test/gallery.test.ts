import { describe, expect, it } from 'vitest';
import { creatureOf, guestsOn, isKnown, phaseOf, renew } from '../src/index.ts';
import { content, Table, weather } from './world.ts';

const { gallery } = content;
const guests = (table: Table, name = 'mia') =>
  guestsOn(table.content, table.world, table.who(name), table.who(name).at);
/** Puts flowers in full bloom into the first beds. */
const plant = (table: Table, count: number, name = 'mia'): Table => {
  for (let n = 0; n < count; n += 1)
    table.who(name).garden.beds[n] = { plant: 'tulip', colour: 'red', grown: content.garden.bloom };
  return table;
};
/** Sleeps until somebody is about on the first morning on which that is so, and says who. */
const someone = (table: Table, name = 'mia') => {
  for (let n = 0; n < 60 && !guests(table, name).length; n += 1) table.sleep(...Object.keys(table.world.players));
  const [guest] = guests(table, name);
  if (!guest) throw new Error('Nobody turns up.');
  return guest;
};

describe('those who live in the wild', () => {
  it('are the same for everybody and do not come twice', () => {
    const table = new Table(['mia', 'ole']);
    for (let day = 0; day < 40; day += 1) {
      const here = guests(table);
      expect(guests(table, 'ole')).toEqual(here);
      expect(new Set(here.map(({ haunt, id }) => `${haunt} ${id}`)).size).toBe(here.length);
      table.sleep('mia', 'ole');
    }
  });

  it('come only in their season, at their time of day and in their weather', () => {
    for (const sky of [content, weather('rain'), weather('fog')]) {
      const table = plant(new Table(['mia'], sky), 2);
      for (let day = 0; day < 56; day += 1) {
        for (const until of [null, 'evening', 'night'] as const) {
          if (until) table.do({ do: 'rest', until });
          for (const { id, haunt } of guests(table)) {
            const about = creatureOf(content, id);
            expect(about?.at).toContain(haunt);
            expect(about?.phases ?? [phaseOf(content, table.world)]).toContain(phaseOf(content, table.world));
          }
        }
        table.sleep();
      }
    }
    const names = (from: typeof content) => {
      const table = plant(new Table(['mia'], from), 2);
      const seen = new Set<string>();
      for (let day = 0; day < 14; day += 1) {
        for (const { id } of guests(table)) seen.add(id);
        table.sleep();
      }
      return seen;
    };
    expect(names(weather('rain'))).toContain('snail');
    expect(names(weather('sun'))).not.toContain('snail');
    expect(names(weather('sun'))).not.toContain('cricket');
  });

  it('visit the garden only for its flowers', () => {
    const table = new Table();
    let most = 0;
    for (let day = 0; day < 20; day += 1) {
      expect(guests(table).filter(({ haunt }) => haunt === 'garden')).toEqual([]);
      const inBloom = plant(new Table(), 1);
      inBloom.world.day = table.world.day;
      most = Math.max(most, guests(inBloom).filter(({ haunt }) => haunt === 'garden').length);
      table.sleep();
    }
    expect(most).toBe(1);
  });

  it('all turn up within two years', () => {
    for (const seed of [1, 2, 3]) {
      const seen = new Set<string>();
      const table = plant(new Table(['mia'], content), 2);
      table.world.seed = seed;
      for (let day = 1; day <= 112; day += 1)
        for (const hour of [8, 19, 22]) {
          Object.assign(table.world, { day, time: hour * 60 });
          for (const at of Object.keys(content.islands))
            for (const { id } of guestsOn(content, table.world, table.who(), at)) seen.add(id);
        }
      expect(gallery.creatures.map(({ id }) => id).filter((id) => !seen.has(id))).toEqual([]);
    }
  });
});

describe('meeting somebody', () => {
  it('sends them to the easel the first time and brings something every time after that', () => {
    const table = new Table();
    const guest = someone(table);
    const time = table.world.time;
    expect(table.why({ do: 'coax', haunt: guest.haunt, spot: 9 })).toBe('away');
    const news = table.do({ do: 'coax', haunt: guest.haunt, spot: guest.spot });
    expect(news).toContainEqual({ what: 'creature', who: 'mia', id: guest.id, fresh: true });
    expect(news.some(({ what }) => what === 'got')).toBe(false);
    expect(table.who().sitters).toEqual([guest.id]);
    expect(isKnown(table.who(), guest.id)).toBe(true);
    expect(table.world.time).toBeGreaterThan(time);
    expect(table.why({ do: 'coax', haunt: guest.haunt, spot: guest.spot })).toBe('away');

    // Again on another day.
    let again = guests(table).find(({ id }) => id === guest.id);
    for (let n = 0; n < 60 && !again; n += 1) {
      table.sleep();
      again = guests(table).find(({ id }) => id === guest.id);
    }
    if (!again) throw new Error('They never came back.');
    expect(table.do({ do: 'coax', haunt: again.haunt, spot: again.spot })).toContainEqual({
      what: 'got',
      goods: creatureOf(content, guest.id)?.gives,
      where: 'store',
    });
    expect(table.who().sitters).toEqual([guest.id]);
  });

  it('takes nobody away from anybody else', () => {
    const table = new Table(['mia', 'ole']);
    const { haunt, spot, id } = someone(table);
    table.do({ do: 'coax', haunt, spot });
    table.do({ do: 'coax', haunt, spot }, 'ole');
    expect(table.who('ole').sitters).toEqual([id]);
  });

  it('works on an island and awake', () => {
    const table = new Table();
    table.do({ do: 'sail', crew: null });
    expect(table.why({ do: 'coax', haunt: 'jetty', spot: 0 })).toBe('at-sea');
    table.do({ do: 'land', at: 'norway' });
    expect(guests(table).every(({ haunt }) => haunt === 'icehole' || haunt === 'snow')).toBe(true);
    expect(table.why({ do: 'coax', haunt: 'jetty', spot: 0 })).toBe('away');
  });
});

describe('the gallery', () => {
  it('gives stars for every portrait, all in one go', () => {
    const table = new Table();
    expect(table.why({ do: 'portray' })).toBe('empty');
    table.who().sitters = ['sprat', 'angler'];
    const news = table.do({ do: 'portray' });
    expect(news).toContainEqual({ what: 'portraits', who: 'mia', ids: ['sprat', 'angler'] });
    expect(table.who()).toMatchObject({ sitters: [], portraits: ['sprat', 'angler'], stars: 4 });
    expect(table.why({ do: 'portray' })).toBe('empty');
  });

  it('is where the painter is', () => {
    const table = new Table();
    table.who().sitters = ['redfish'];
    table.sail('norway');
    expect(table.why({ do: 'portray' })).toBe('elsewhere');
    table.sail('bay');
    expect(table.why({ do: 'portray' })).toBe(null);
  });

  it('opens in a world that was saved before there was one', () => {
    const table = new Table();
    const { sitters, portraits, visited, ...before } = table.who();
    const old = { ...table.world, players: { mia: before } } as unknown as typeof table.world;
    expect(renew(content, old).players.mia).toMatchObject({ sitters, portraits, visited });
  });
});
