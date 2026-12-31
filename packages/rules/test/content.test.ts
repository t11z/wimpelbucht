import { describe, expect, it } from 'vitest';
import {
  actionSchema,
  BUBBLE_MAX,
  check,
  FURNITURE_IDS,
  flowerOf,
  goodSchema,
  islandSchema,
  type Quest,
  questSchema,
  type Talk,
  unpack,
} from '../src/index.ts';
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
    const [bolle, norway] = [content.cast.bolle?.texts.de, content.islands.norway?.texts.de];
    const cuckoo = `gallery/creatures/${content.gallery.creatures.findIndex(({ id }) => id === 'cuckoo')}`;
    const cases: [string, ...Change[]][] = [
      ['there is no good "gold"', at('crafts/saw/gives', { gold: 1 })],
      ['there is no island "atlantis"', at('start/charted', ['norway', 'atlantis'])],
      ['there is no character "nobody"', at('islands/norway/trades/0/by', 'nobody')],
      ['is there twice', at('islands/norway/lists', [list, list])],
      ['there is nowhere to sail to', at('start/charted', [])],
      ['nobody answers the bell', at('islands/norway/host')],
      ['there is no character "nobody"', at('islands/norway/host', 'nobody')],
      ['nothing earns a pennant here', at('islands/norway/lists', []), at('quests', {})],
      ['nobody is there who could say anything', at('islands/norway/host')],
      ['and nobody asks for that', at('islands/norway/rooms/0/sights/4/after/order', 'nonsense')],
      ['nobody can give anything to "nobody"', at('islands/norway/rooms/0/museum', 'nobody')],
      ['says nothing about sight "sea"', at('islands/norway/rooms/0/texts/de/sights/sea')],
      ['says something about curio "pool"', at('islands/norway/rooms/0/curios', ['uvula'])],
      ['has a view and no word for it', at('islands/norway/rooms/0/texts/de/view')],
      ['has a museum and says nothing about it', at('islands/norway/rooms/0/texts/de/museum')],
      ['does not say what it is about', at('islands/norway/rooms/0/texts/de/museum/cards', ['Sehr schön.'])],
      ['nobody can get hold of "blanket"', at('crafts/loom')],
      ['nobody can get hold of "tile"', at('islands/bay/trades', [])],
      ['likes none of the houses', at('houses/long')],
      ['this house cannot stand', at('start/house', 'AAAA')],
      ['has nothing to tell at sea', at('chats', {})],
      // whoever comes along in a boat
      ['character bolle: has nothing to say in a boat', at('cast/bolle/texts/de/aboard')],
      ['says something in a boat and never gets into one', at('cast/bodo/texts/de/aboard', bolle?.aboard)],
      ['character zipp: goes home from a visit without', at('cast/zipp/texts/de/aboard/gone')],
      ['character bolle: goes home from where they live', at('cast/bolle/texts/de/aboard/gone', 'Bolle ist weg.')],
      ['moved flora: goes home from a visit without', at('moved/flora/texts/de/aboard/gone')],
      ['says something about "sweden", which is no island', at('cast/zipp/texts/de/aboard/islands/sweden', {})],
      ['has gone to see "stall" on "bay", which is not there', at('islands/bay/stops', ['jetty'])],
      ['"bolle" has gone to see "saw", which is not there', at('islands/treehouse/stops', ['bell'])],
      ['island bay, stops: "sign" is there twice', at('islands/bay/stops', ['sign', 'sign'])],
      ['"zipp" has said something here already', at('islands/norway/texts/de/crew/zipp', norway?.crew.bolle)],
      ['nobody meets "kraken" at sea', at('quests/aunt/steps/2/needs/0/met', 'kraken')],
      ['the first step waits', at('quests/aunt/steps/0/needs', [{ nights: 1 }])],
      ['there is no talk "speech"', at('quests/aunt/steps/0/talk', 'speech')],
      ['is never heard', at('quests/aunt/talks/extra', { begin: { who: 'norway' } })],
      ['is missing', at('quests/aunt/texts/de/lines/letter.begin')],
      ['is never said', at('quests/aunt/texts/de/lines/letter.nonsense', 'Unsinn.')],
      ['belongs to no talk', at('quests/aunt/texts/de/lines/speech.begin', 'Liebe Gäste.')],
      ['nothing notes "sunday"', at('quests/aunt/talks/visit/begin/noted', { sunday: 'begin' })],
      ['lies too close to the edge', at('islands/norway/place', { x: -590, z: 0 })],
      ['lie too close together', at('islands/norway/place', { x: 90, z: 90 })],
      ['is in the way of "norway"', at('sea/encounters/0/place', { x: -455, z: -200 })],
      ['is too small to sail on', at('sea/world', { left: -60, right: 60, top: -60, bottom: 60 })],
      ['nobody turns up on the way', at('sea/encounters', content.sea.encounters.slice(0, 1))],
      ['has no home where one could go to see them', at('homes/bodo')],
      ['nobody called "gull" lives anywhere', at('homes/gull', { ...content.homes.bodo, id: 'gull' })],
      ['has one already', at('homes/mimi/house', content.homes.bodo?.house)],
      ['this house cannot stand', at('homes/bodo/house', 'AAAA')],
      ['has no shelf for presents', at('homes/bodo/house', content.start.house)],
      ['says nothing in the house', at('homes/bodo/talks/inside', {})],
      ['says nothing out of doors', at('homes/bodo/talks/outside', {})],
      ['talks in a house and has none', at('homes/bodo/house')],
      ['talk "wood" is there twice', at('homes/bodo/talks/inside/wood', content.homes.bodo?.talks.outside.wood)],
      ['leaves no note on the door', at('homes/bodo/texts/de/out')],
      ['says nothing about "box"', at('homes/bodo/texts/de/loved', { plank: 'Ein Brett!' })],
      ['does not love "gold"', at('homes/bodo/texts/de/loved/gold', 'Gold!')],
      ['character aunt: has no home', at('homes/aunt')],
      ['nobody called "aunt" lives anywhere', at('cast/aunt/stays')],
      ['comes to stay somewhere and has a home already', at('cast/aunt/lives', 'bay')],
      ['comes to stay without anybody saying so', at('cast/aunt/texts/de/came')],
      ['comes to stay without anybody saying so, or the other', at('cast/bodo/texts/de/came', 'Bodo ist da.')],
      ['there is no island "sweden"', at('cast/aunt/stays/island', 'sweden')],
      ['"norway" has no list "cellar"', at('cast/aunt/stays/list', 'cellar')],
      ['"norway" has no quest "wedding"', at('cast/aunt/stays/after', 'wedding')],
      ['is called like something that a quest leaves', at('quests/aunt/leaves', 'aunt')],
      ['nothing notes "uncle"', at('homes/norway/talks/outside/neighbours/begin/noted', { uncle: 'has' })],
      ['says "hello" more than once', at('homes/aunt/talks/outside/hello', content.homes.aunt?.hello)],
      ['is missing', at('homes/aunt/texts/de/lines/hello.begin')],
      // whoever is only there at some times of the day
      ['has a house, and is not there at all', at('homes/bodo/there', ['day'])],
      ['has an island, and nobody answers the bell', at('islands/nightisle/host', 'night')],
      ['leaves without a word', at('homes/night/parting')],
      ['takes leave and never goes', at('homes/night/there')],
      ['leaves without a word (de)', at('homes/night/texts/de/goes')],
      ['says "parting" more than once', at('homes/night/talks/outside/parting', content.homes.night?.parting)],
      ['is missing', at('homes/night/texts/de/lines/parting.go')],
      // whatever one needs to find an island
      ['needs "bowlantern", and nobody sells that for a boat', at('shop/bowlantern')],
      ['needs "crate-five", and nobody sells that for a boat', at('islands/nightisle/needs/gear', 'crate-five')],
      ['there is no character "nobody"', at('islands/nightisle/needs/says', 'nobody')],
      ['never says what one needs to find it', at('islands/nightisle/texts/de/needs')],
      ['says what one needs to find it, and needs nothing', at('islands/nightisle/needs')],
      ['ware bowlantern: does not say what it is good for', at('shop/bowlantern/texts/de/note')],
      // whoever comes home
      ['moved flora: there is no island "sweden"', at('moved/flora/island', 'sweden')],
      ['has been at home there all the time', at('moved/flora/island', 'bay')],
      ['"treehouse" has no quest "aunt"', at('moved/flora/after', 'aunt')],
      ['waits for another home already', at('cast/flora/moves', content.cast.mimi?.moves)],
      ['has been heard where they lived before', at('moved/flora/talks/outside/tent', { begin: { who: 'flora' } })],
      ['moved flora: this house cannot stand', at('moved/flora/house', 'AAAA')],
      ['moved flora: says nothing in the house', at('moved/flora/talks/inside', {})],
      // whoever wishes for something near their door
      ['home hugo: has no door to put anything near', at('islands/bay/map/doors/hugo')],
      ['island bay, map: "aunt" does not live here', at('islands/bay/map/doors/aunt', { x: 40, z: 60 })],
      ['there is hardly any room for what "hugo" wishes for', at('islands/bay/map/doors/hugo', { x: 900, z: 0 })],
      [
        'moved flora: has no door to put anything near',
        at('moved/flora/yard', content.homes.hugo?.yard),
        at('islands/bay/map/doors/flora', content.islands.bay?.map?.doors.hugo),
      ],
      ['a goal is told for "party", and there is no such step', at('quests/address/texts/de/goals', { party: 'Hin!' })],
      [
        'home bolle: nobody can get hold of "coconut"',
        at('sea/finds', content.sea.finds.slice(0, 1)),
        at('gallery/creatures/28/gives', { stone: 1 }),
      ],
      ['there is no haunt "volcano"', at('islands/bay/haunts', { volcano: 1 })],
      ['"garden" needs a garden, and "norway" has none', at('islands/norway/haunts', { garden: 1 })],
      ['"redfish" never turns up', at('islands/norway/haunts', {})],
      ['"snail" never turns up', at('gallery/creatures/20/weather', ['snow'])],
      // what an island is spared
      ['"driftwood" waits for weather that never comes', at('islands/bay/spared', ['wind'])],
      ['home fluffi: habit "rain" waits for a day that never comes', at('islands/bay/spared', ['rain'])],
      ['home luna: habit "snow" waits for a day that never comes', at('islands/nightisle/spared', ['snow'])],
      ['has a word for "wind", which never comes there', at('islands/nightisle/spared', ['wind'])],
      ['paints everybody and does not live on the home island', at('gallery/by', 'norway')],
      ['never gets round to the player', at('gallery/you', 99)],
      ['"cuckoo" turns up where one sings, and has no song', at(`${cuckoo}/song`), at(`${cuckoo}/texts/de/song`)],
      [
        '"sprat" has a song, and nobody ever hears it',
        at('gallery/creatures/0/song', [
          [
            [60, 1],
            [62, 1],
          ],
        ]),
      ],
      ['a song in de that does not have a syllable for every note', at(`${cuckoo}/texts/de/song`, [['Kuck']])],
      ['does not say where to find the haunt "twigs"', at('islands/treehouse/texts/de/haunts/twigs')],
    ];
    for (const [problem, ...changes] of cases) expect(broken(...changes).join('\n'), problem).toContain(problem);
  });

  it('has no talk that goes round in circles, forgets a line or never ends', () => {
    const talk = (nodes: Talk, lines: Record<string, string>) =>
      broken((d) => {
        d.sea.encounters[0].talks = { one: nodes };
        d.sea.encounters[0].texts.de.lines = Object.fromEntries(
          Object.entries(lines).map(([id, line]) => [`one.${id}`, line]),
        );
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

  it('has a word for everything that stands in the house of a resident', () => {
    for (const { id, house, texts } of Object.values(content.homes)) {
      // Whoever moves in may get any house, and with it anything that can stand in one.
      const all = content.cast[id]?.moves ? FURNITURE_IDS : [];
      const here = house ? (unpack(house)?.things.map(({ what }) => what) ?? []) : all;
      const told = Object.keys(texts.de.things ?? {});
      // Some have no other shelf than the one for presents, and those speak for themselves.
      const silent = here.filter((what) => what !== 'shelf' && !told.includes(what));
      expect([...new Set(silent)], id).toEqual([]);
    }
  });

  it('says of everything one can own where it comes from', () => {
    for (const { id, texts } of Object.values(content.goods)) {
      const { one, many, from } = texts.de;
      // Every colour of a flower comes about in its own way, so one speaks of a single one.
      const name = texts.de.name ?? (flowerOf(content, id) ? `Eine ${one}` : many);
      const sentence = `${name} ${from}.`;
      expect(sentence.length, id).toBeLessThanOrEqual(BUBBLE_MAX);
      // It stands at the beginning of the sentence, and the end of it is written by the game.
      expect(sentence[0], id).toBe(sentence[0]?.toUpperCase());
      expect(from, id).not.toMatch(/[.!?]$/);
    }
  });

  it('is text and nothing else, wherever somebody reads it', () => {
    const { stone } = content.goods;
    const { aunt } = content.quests;
    if (!stone || !aunt) throw new Error('No stone or no aunt.');
    for (const many of [
      '<b>Steine</b>',
      'Steine<img src=x onerror=alert(1)>',
      'Stein&auml;',
      'a > b',
      'Steine" onfocus="alert(1)',
      'Stei\u0000ne',
    ]) {
      const german = { ...stone.texts.de, many };
      expect(goodSchema.safeParse({ ...stone, texts: { de: german } }).success, many).toBe(false);
      const letter = structuredClone(aunt);
      letter.texts.de.lines['letter.begin'] = many;
      expect(questSchema.safeParse(letter).success, many).toBe(false);
    }
    const german = { ...stone.texts.de, many: '„Steine“, sagt Hugo' };
    expect(goodSchema.safeParse({ ...stone, texts: { de: german } }).success).toBe(true);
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

  it('lets a pack put its name in front of a thing, and never of something inside a file', () => {
    const { stone } = content.goods;
    expect(goodSchema.safeParse({ ...stone, id: 'treehouse.rope' }).success).toBe(true);
    for (const id of [
      'tree.house.rope',
      '.rope',
      'treehouse.',
      'tree-house.rope',
      'constructor.rope',
      'treehouse.valueOf',
    ])
      expect(goodSchema.safeParse({ ...stone, id }).success, id).toBe(false);
    // Lines are called "letter.begin", so a talk or a bubble with a full stop in its name would be somebody else's line.
    const quest = structuredClone(content.quests.aunt) as Quest;
    expect(questSchema.safeParse(quest).success).toBe(true);
    (quest.steps[0] as Quest['steps'][number]).talk = 'treehouse.letter';
    expect(questSchema.safeParse(quest).success).toBe(false);
  });
});

describe('an action from outside', () => {
  it('has a known shape or is none', () => {
    const good: unknown[] = [
      { do: 'come' },
      { do: 'gather', source: 'driftwood', spot: 3 },
      { do: 'load', goods: { stone: 4 } },
      { do: 'sail', crew: null },
      { do: 'achieve', feat: 'west' },
    ];
    const bad: unknown[] = [
      { do: 'fly' },
      { do: 'achieve', feat: 'moon' },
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
