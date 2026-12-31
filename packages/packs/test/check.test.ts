import { describe, expect, it } from 'vitest';
import { check, checkAll, checkDrawing, type Drawing, drawingSchema, lost, MOST } from '../src/index.ts';
import { base, type Change, changed, dot, files, lived, packOf, plain, seat, tree, treeless, twin } from './sample.ts';

/** What the check says about the sample with these things changed in it. */
const about = (...changes: [string, Change | null][]) =>
  check(base, packOf(changes.reduce((from, [path, change]) => changed(path, change, from), files)));

/** As many lamps as one thing may have. */
const lit: Change = (one) => Object.assign(one, { lamps: Array(4).fill({ at: [0, 1, 0], r: 3 }) });
/** Eleven more of something that stands there already. */
const many =
  (thing: string): Change =>
  (one) =>
    one.stands.push(...Array(11).fill(one.stands.find((stand: { thing: string }) => stand.thing === thing)));

/** One thing that was brought stands on another one, and lies in the snow as long as that is missing. */
const puts =
  (order: string, on: string, thing = 'coils'): Change =>
  (one) =>
    Object.assign(one.brought.first[order], { on: { order: on, until: { thing, at: [-3, -3] } } });

/** Something else in the room of the sample. */
const den = (change: Change): [string, Change] => ['art/rooms/den.json', change];
/** Something else about how the slide of the sample looks, and about what it is worth. */
const run = (change: Change): [string, Change] => ['art/slides/ropeway.json', change];
const rules = (change: Change): [string, Change] => ['islands/isle.json', (one) => change(one.slides[0])];
/** Something else about one of its laws: what it says and does, and what one sees of it. */
const law = (n: number, change: Change): [string, Change] => ['islands/isle.json', (one) => change(one.laws[n])];
const sees = (change: Change): [string, Change] => ['art/islands/isle.json', change];
/** No laws at all: neither in the rules nor in what is said, and nothing to be seen of them. */
const lawless: [string, Change] = [
  'islands/isle.json',
  (one) => {
    one.laws = [];
    Reflect.deleteProperty(one.texts.de, 'laws');
  },
];
/** Somebody who sits in there as a bench. */
// biome-ignore lint/suspicious/noExplicitAny: whoever breaks something does not stick to the types
const ghost = ({ curios }: any) => ({ ...curios.ropes, thing: 'bench', head: [0, 1, 0], face: [0, 1, 0] });

/** One goes in through the mouth of somebody who is not there from the start. */
const gate = den(({ entry }) => Object.assign(entry, { mouth: 'sample.knot' }));

/** A problem, and what has to be changed in the sample so that it turns up. */
type Case = [string, ...[string, Change | null][]];
const finds = (cases: Case[]) => {
  for (const [problem, ...changes] of cases) expect(about(...changes).join('\n'), problem).toContain(problem);
};

describe('the check of a pack', { timeout: 30_000 }, () => {
  it('finds nothing wrong with the sample', () => {
    expect(about()).toEqual([]);
    expect(about(['art/islands/isle.json', puts('pole', 'floor')])).toEqual([]);
  });

  it('finds what does not fit together', () => {
    finds([
      // names
      ['has to be called "sample.rope"', ['goods.json', (list) => Object.assign(list[0], { id: 'rope' })]],
      ['has to be called "sample.loop"', ['quests/loop.json', (one) => Object.assign(one, { leaves: 'loop' })]],
      // what it does to the game
      [
        'asks for nothing of its own',
        ['kitchen.json', (k) => Object.assign(k.dishes[0], { of: ['nut', 'nut', 'nut'] })],
      ],
      ['gives more than looks', ['shop.json', (list) => Object.assign(list[0], { crates: 2 })]],
      ['sells nothing that a pack could show', ['shop.json', (list) => Reflect.deleteProperty(list[0], 'draws')]],
      ['there is no good "gold"', ['crafts.json', (list) => Object.assign(list[0], { gives: { gold: 1 } })]],
      ['lie too close together', ['islands/isle.json', (one) => Object.assign(one, { place: { x: -400, z: -215 } })]],
      // pictures
      ['there is no picture of "sample.rope"', ['art/goods/rope.json', null]],
      ['there is no picture of "bench"', ['art/things/bench.json', null]],
      ['nobody knows what "sample.swing" is a picture of', ['shop.json', null], ['outdoors.json', null]],
      ['there is no tone "gold"', ['art/goods/rope.json', (one) => Object.assign(one.parts[0], { tone: 'gold' })]],
      ['nothing is painted with "gold"', ['art/tones.json', (t) => Object.assign(t, { gold: t.wood })]],
      ['there is no joint "door"', ['art/things/bell.json', (one) => Object.assign(one.moves[0], { joint: 'door' })]],
      ['joint "bell" is there twice', ['art/things/bell.json', (one) => one.parts.push(one.parts[1])]],
      ['cannot be read yet', ['art/things/loop.json', (one) => one.parts.push({ shape: 'model', file: 'whale' })]],
      ['has 2 pictures and needs 3', ['art/crops/moss.json', (one) => one.stages.pop()]],
      ['what colour the pot gets', ['art/goods/moss.json', (one) => Reflect.deleteProperty(one, 'stain')]],
      ['nobody knows in which tone', ['art/goods/rope.json', (one) => Object.assign(one, { use: 'step' })]],
      [
        'are enough',
        [
          'art/goods/rope.json',
          (one) => Object.assign(one.parts[0], { fine: 64, sides: 64 }) && one.parts.push(one.parts[0]),
        ],
      ],
    ]);
  });

  it('lets nothing hang in the air, whatever it is a picture of', () => {
    /** The whole of it a little higher, or one more part of it far above. */
    const lifted: Change = (one) =>
      Object.assign(one, { parts: [{ shape: 'group', at: [0, 0.4, 0], parts: one.parts }] });
    const torn: Change = (one) => one.parts.push({ shape: 'ball', r: 0.1, tone: 'wood', at: [0, 9, 0] });
    const part = 'of it hangs in the air, around [0, 9, 0]';
    const said = about(
      ['art/goods/rope.json', torn],
      ['art/goods/moss.json', lifted],
      ['art/pieces/mosskin.json', lifted],
      ['art/crafts/ropery.json', torn],
      ['art/sources/coil.json', ({ looks }) => lifted(looks[1])],
      ['art/crops/moss.json', ({ stages }) => lifted(stages[2].looks[0])],
      ['art/crops/moss.json', ({ stages }) => Object.assign(stages[1].looks[0].parts[0], { at: [0, 0.1, 0] })],
      ['art/things/knot.json', torn],
      ['art/cast/mannequin.json', ({ body }) => body.trunk.parts.push({ ...body.trunk.parts[0], at: [0, 0.6, 0.45] })],
      ['art/islands/isle.json', ({ stands }) => Object.assign(stands[1], { above: 0.5 })],
      den(({ stands }) => Object.assign(stands[0], { above: 0.5 })),
    );
    expect(said).toEqual([
      'art/cast sample.mannequin: a part of it hangs in the air, around [0, 0.6, 0.45]',
      `good sample.rope: a part ${part}`,
      'piece sample.mosskin: it hangs in the air',
      `craft sample.ropery: a part ${part}`,
      `thing knot: a part ${part}`,
      'source sample.coil, look 2: it hangs in the air',
      'crop sample.moss, day 1, look 1: it lies below the earth, which is 0.24 m high in its row',
      'crop sample.moss, day 2, look 1: it hangs in the air',
      'island sample.isle: "bell" hangs in the air',
      'room sample.den: "bench" hangs in the air',
    ]);
  });

  it('wants every cue of a bubble to be one that the game knows there', () => {
    const cued =
      (cue: string, talk: (one: Parameters<Change>[0]) => object): Change =>
      (one) =>
        Object.assign(Object.values(talk(one))[0], { cue });
    const isle = (cue: string, talk: string) =>
      ['islands/isle.json', cued(cue, ({ talks }) => talks[talk])] as [string, Change];
    finds([
      ['island sample.isle: nobody knows what "boom" is, the cue of "hello.begin"', isle('boom', 'hello')],
      // Somebody arrives only where people come to stay, and at sea nobody rings.
      ['nobody knows what "arrive" is, the cue of "still.', isle('arrive', 'still')],
      [
        'quest sample.loop: nobody knows what "boom" is',
        ['quests/loop.json', cued('boom', ({ talks }) => talks.letter)],
      ],
      [
        'home of sample.knot: nobody knows what "boom" is, the cue of "hello.',
        ['homes/knot.json', cued('boom', ({ hello }) => hello)],
      ],
      [
        'home of sample.mannequin: nobody knows what "bell" is, the cue of "stroll.',
        ['homes/mannequin.json', cued('bell', ({ talks }) => talks.outside.stroll)],
      ],
    ]);
    expect(about(isle('gift', 'hello'))).toEqual([]);
  });

  it('walks across its island and sails around it', () => {
    finds([
      ['has no place for "mail"', ['art/islands/isle.json', (one) => Reflect.deleteProperty(one.places, 'mail')]],
      [
        'has a quest, and nobody lives there',
        ['islands/isle.json', (one) => ['host', 'talks'].forEach((what) => void Reflect.deleteProperty(one, what))],
      ],
      ['lamps, and 40 are enough', ['art/things/hill.json', lit], ['art/islands/isle.json', many('hill')]],
      ['nobody knows "ghost"', ['art/islands/isle.json', (one) => Object.assign(one.paper.notes[0], { by: 'ghost' })]],
      [
        'its map shows "mast", and there is no such place',
        ['art/islands/isle.json', (one) => Object.assign(one.paper.land.stands[0], { of: 'mast' })],
        ['art/islands/isle.json', (one) => Reflect.deleteProperty(one.places, 'mast')],
      ],
      ['shows 0 plots and has 1', ['art/islands/isle.json', (one) => one.plots.pop()]],
      ['its night ends over its shore', ['art/islands/isle.json', (one) => Object.assign(one, { night: { r: 20 } })]],
      [
        'has 1 places for source "sample.coil" and needs 2',
        ['art/islands/isle.json', (one) => one.spots['sample.coil'].pop()],
      ],
      [
        'has 0 places for haunt "snow" and needs 1',
        ['islands/isle.json', (one) => Object.assign(one, { haunts: { snow: 1 } })],
      ],
      [
        'nobody ordered that',
        ['art/islands/isle.json', (one) => Object.assign(one.brought.first, { roof: one.brought.first.floor })],
      ],
      [
        'list "first": nobody sees what came of "floor"',
        ['art/islands/isle.json', (one) => Reflect.deleteProperty(one.brought.first, 'floor')],
      ],
      ['"floor" stands on "roof", which is not on this list', ['art/islands/isle.json', puts('floor', 'roof')]],
      ['"pole" stands on "pole", which is not on this list', ['art/islands/isle.json', puts('pole', 'pole')]],
      [
        '"pole" stands on something that stands on something else',
        ['art/islands/isle.json', puts('pole', 'floor')],
        ['art/islands/isle.json', puts('floor', 'pole')],
      ],
      ['there is no picture of "heap"', ['art/islands/isle.json', puts('pole', 'floor', 'heap')]],
      ['"swap" lies in the water', ['art/islands/isle.json', (one) => Object.assign(one.places.swap, { at: [30, 0] })]],
      [
        '"bench" shows its front to somebody in the water',
        ['art/islands/isle.json', (one) => Object.assign(one.brought.first.floor.front, { at: [2, 14] })],
      ],
      ['nobody gets to "bell" on foot', ['art/things/bell.json', (one) => Object.assign(one.solid.round[0], { r: 3 })]],
      ['plot 1 hangs over the rim', ['art/islands/isle.json', (one) => Object.assign(one.plots, [[-5, 5, 5.6]])]],
      [
        '"crate" stands on plot 1',
        ['art/islands/isle.json', (one) => one.stands.push({ thing: 'crate', at: [-3, 3] })],
      ],
      ['the boat lies on dry land', ['art/islands/isle.json', (one) => Object.assign(one.sea.berth, { at: [0, 0] })]],
      ['no boat gets to its roads', ['art/islands/isle.json', (one) => one.sea.solid.push([34, 0, 6])]],
    ]);
  });

  it('looks where whoever has come along goes to see something', () => {
    const goes = (change: Change) => sees(({ stops }) => change(stops));
    finds([
      ['nobody knows where one goes to see "stump"', goes((all) => Reflect.deleteProperty(all, 'stump'))],
      ['knows where one goes to see "pool", which nobody does', goes((all) => Object.assign(all, { pool: all.bell }))],
      ['"stop stump" lies in the water', goes(({ stump }) => (stump.at = [30, 0]))],
      ['nobody gets to "stop bell" on foot', goes(({ bell }) => (bell.at = [-5.5, -5.5]))],
      ['"stop bell" sits down where there is nothing to sit on', goes(({ bell }) => (bell.seat = 0.5))],
      [
        '"flora" has gone to see "bench", which is not there',
        ['islands/isle.json', ({ texts }) => Object.assign(texts.de.crew.flora, { at: { bench: 'Eine Bank!' } })],
      ],
      [
        'looks around on other islands, and never gets into a boat',
        ['cast/mannequin.json', (one) => Reflect.deleteProperty(one, 'sails')],
      ],
    ]);
  });

  it('goes into its rooms', () => {
    finds([
      ['has to be called "sample.den"', ['islands/isle.json', (one) => Object.assign(one.rooms[0], { id: 'den' })]],
      ['there is no picture of "sample.den"', ['art/rooms/den.json', null]],
      ['has no place for sight "seat"', den((one) => Reflect.deleteProperty(one.places.windows.sights, 'seat'))],
      ['has no place for curio "ropes"', den((one) => Object.assign(one, { curios: {} }))],
      [
        'has a place for curio "nail", and nobody talks about it',
        den((one) => Object.assign(one.curios, { nail: one.curios.ropes })),
      ],
      ['has a view and no windows', den((one) => Reflect.deleteProperty(one.places, 'windows'))],
      [
        'has a museum and no place for it',
        den(({ places, curios }) =>
          Object.assign(places, { museum: { ...curios.ropes, spots: [[0, 1, 0]], room: [1, 1, 1], turn: 0 } }),
        ),
      ],
      ['"ropes" is behind a wall', den((one) => Object.assign(one.curios.ropes, { at: [5, 0] }))],
      [
        'nobody gets to "windows" on foot',
        den(({ stands }) => stands.push({ thing: 'crate', at: [2.4, 0.8] }, { thing: 'crate', at: [1.4, 0.8] })),
      ],
      ['nothing swings on "coils"', den((one) => Object.assign(one.curios.ropes, { swings: 'coils' }))],
      ['"bell" has to stand there once', den((one) => Object.assign(one.curios.ropes, { swings: 'bell' }))],
      ['nobody knows "ghost", who is in there', den((one) => Object.assign(one, { people: { ghost: ghost(one) } }))],
      ['one is asked at the bell whether', sees((one) => Reflect.deleteProperty(one.places, 'bell'))],
      [
        'nobody is the door',
        ['islands/isle.json', (one) => Object.assign(one.rooms[0].texts.de, { open: 'Bitte die Füße abtreten.' })],
      ],
      ['its door is the mouth of "sample.knot", and nothing on the island is them', gate],
      [
        'its door is the mouth of "sample.knot", and it does not open',
        gate,
        sees((one) => one.stands.push({ thing: 'fellow', at: [-3, 5] })),
        ['art/things/fellow.json', (one) => Object.assign(one, { moves: [] })],
      ],
      [
        '"gull" is in there and has no eyes that could shut',
        den((one) => {
          one.people = { gull: ghost(one) };
          one.places.windows.lids = 'gull';
        }),
      ],
    ]);
  });

  it('rides down its slides', () => {
    finds([
      ['has to be called "sample.ropeway"', rules((one) => Object.assign(one, { id: 'ropeway' }))],
      ['there is no picture of "sample.ropeway"', ['art/slides/ropeway.json', null]],
      ['there is no picture of "sledge"', run((one) => Object.assign(one.seat, { thing: 'sledge' }))],
      ['there is no tone "gold"', run((one) => Object.assign(one.made, { bell: 'gold' }))],
      ['shows 2 bells and has 3', rules((one) => Object.assign(one, { bells: 3 }))],
      ['begins in "cellar", and there is no such room', run((one) => Object.assign(one.start, { room: 'cellar' }))],
      ['has something 80 metres down the way', run((one) => one.posts.push(80))],
      ['is blank from 12 back to 9', run((one) => Object.assign(one.gloss[0], { to: 9 }))],
      ['and the line lies 20 before its end', run((one) => Object.assign(one, { line: 20 }))],
      ['bends too sharply', run((one) => one.path.splice(4, 0, [-4, 2.3, -6]))],
      ['is too steep', run((one) => Object.assign(one.path[0], [-4.2, 9, -4.9]))],
      [
        'leaves no room for a head',
        run(({ path }) => path.splice(7, 10, [-3, 1.8, -7.5], [-3.4, 1.7, -5], [-6, 1.6, -3.6], [-8, 1.5, -4.4])),
      ],
      ['leads across plot 1', ['art/islands/isle.json', (one) => Object.assign(one, { plots: [[-6, -4, 5.6]] })]],
      ['is in the way of every boat', ['art/islands/isle.json', (one) => one.sea.solid.pop()]],
      [
        'and the ground is not on a level with it there',
        run(({ path }) => Object.assign(path.at(-1), [7.6, 1.6, -2.6])),
      ],
      ['is too flat', run((one) => Object.assign(one, { path: one.path.map(([x, , z]: number[]) => [x, 3, z]) }))],
      [
        'nobody rings all of its bells on one ride',
        run((one) => one.bells.push({ at: 9.2, side: -1, tone: 60 })),
        rules((one) => (one.bells = 3)),
      ],
      ['nobody may need less than 4 seconds', rules((one) => Object.assign(one, { least: 4 }))],
      ['nobody beats "gull", who took 3.1 seconds', rules((one) => Object.assign(one.times[0], { seconds: 3.1 }))],
      ['nobody gets to "sample.ropeway, off" on foot', run((one) => Object.assign(one.off, { at: [7.6, -2.6] }))],
      ['"sample.ropeway, start" lies in the water', run((one) => Object.assign(one.start, { at: [-20, 0] }))],
    ]);
  });

  it('reads its laws', () => {
    const box = JSON.parse(files['art/islands/isle.json'] ?? '').places.votes;
    const bare: Change = (one) => {
      one.laws = {};
      for (const role of ['law', 'votes']) Reflect.deleteProperty(one.places, role);
    };
    expect(about(lawless, sees(bare), ['art/things/knot.json', null], ['art/things/poll.json', null])).toEqual([
      expect.stringContaining('there is no picture of "poll"'),
    ]);
    finds([
      // what they say and do
      ['nobody is there who could say anything', ['islands/isle.json', (one) => Reflect.deleteProperty(one, 'host')]],
      ['nobody talks about them', ['islands/isle.json', (one) => Reflect.deleteProperty(one.texts.de, 'laws')]],
      [
        'it is not said which two may come next',
        ['islands/isle.json', (one) => Object.assign(one.texts.de.laws, { next: 'Zur Wahl steht {one}.' })],
      ],
      [
        'it is not said which one holds',
        ['islands/isle.json', (one) => Object.assign(one.texts.de.laws, { first: 'Hier gilt etwas.' })],
      ],
      ['doubles "sample.moss", and there is no such source', law(2, (one) => (one.doubles = 'sample.moss'))],
      ['is about trades, and nobody trades there', ['islands/isle.json', (one) => (one.trades = [])]],
      // where it is
      ['has no place for "law"', sees((one) => Reflect.deleteProperty(one.places, 'law'))],
      ['has a place for "law", and there are none', lawless],
      ['has a place for "list", and there are none', ['islands/isle.json', (one) => Object.assign(one, { lists: [] })]],
      [
        'has a place for "swap", and there are none',
        ['islands/isle.json', (one) => Object.assign(one, { trades: [] })],
      ],
      ['has 1 places where one votes on its laws, and needs 0', lawless],
      ['has 0 places where one votes', sees((one) => Reflect.deleteProperty(one.places, 'votes'))],
      ['has 2 places where one votes', den((one) => Object.assign(one.places, { votes: box }))],
      // what one sees of it
      ['shows what comes of the law "rain", which is none', sees((one) => (one.laws.rain = { snow: 'up' }))],
      [
        'law "knots": has something to say and no place for it',
        sees((one) => Reflect.deleteProperty(one.laws.knots, 'curio')),
      ],
      ['law "pairs": has something to say and no place for it', law(2, (one) => (one.texts.de.curio = ['Zwei.']))],
      ['"law knots" lies in the water', sees((one) => (one.laws.knots.curio.at = [30, 0]))],
      ['nobody gets to "votes" on foot', sees(({ places }) => (places.votes.at = [3.2, 2.6]))],
      ['there is no picture of "knot"', ['art/things/knot.json', null]],
      [
        'triangles, and 250000 are enough',
        ['art/things/knot.json', (one) => one.parts.push(...Array(5).fill({ ...one.parts[0], fine: 64, sides: 64 }))],
      ],
    ]);
  });

  it('lets a pack that ships with the game rely on it, and no other one', () => {
    const file = (data: object) => JSON.stringify(data);
    expect(check(base, packOf(plain, { ships: true }))).toEqual([]);
    const { 'art/things/loop.json': _, ...rest } = lived(plain, '');
    const staged = packOf(
      {
        ...rest,
        'art/cast/crab.json': file({ figure: 'crab', sign: dot }),
        'art/quests/loop.json': file({ stage: 'crab' }),
      },
      { ships: true },
    );
    expect(check(base, staged)).toEqual([]);
    const later = check(base, { ...staged, ships: false }).join('\n');
    expect(later).toContain('"rope" has to be called "sample.rope"');
    expect(later).toContain('can count on a figure of the game');
    expect(later).toContain('can count on its stage');
  });

  it('wants whoever lives on an island to stand there, once', () => {
    const as = (thing: string) =>
      check(
        base,
        packOf({
          ...lived(files, 'sample.'),
          'art/cast/crab.json': JSON.stringify({ thing, head: [0, 2, 0], face: [0, 1, 1], sign: dot }),
        }),
      );
    expect(check(base, packOf(lived(files, 'sample.')))).toEqual(['art/cast: there is no picture of "sample.crab"']);
    expect(as('hill')).toEqual([]);
    expect(as('loop')).toEqual(['art/cast sample.crab: "loop" has to stand on the island where they live, once']);
  });

  it('asks where one talks to whoever lives there', () => {
    const fellow = 'sample.knot';
    /** Something else about where he is. */
    const his = (change: Change) => sees(({ people }) => change(people[fellow]));
    finds([
      [`nobody can talk to "${fellow}"`, sees((one) => (one.people = {}))],
      [`"${fellow}" comes to stay, and nobody knows where`, his((one) => Reflect.deleteProperty(one, 'stand'))],
      ['one can talk to "sample.crab", who does not live there', sees((one) => (one.people['sample.crab'] = seat))],
      [`nobody gets to "${fellow}" on foot`, his((one) => (one.at = [2, 6.8]))],
      [`"${fellow}" lies in the water`, his((one) => (one.at = [2, 16]))],
      [
        `"${fellow}" is on its map, and there is no picture of them there`,
        ['art/cast/knot.json', (one) => Reflect.deleteProperty(one, 'sign')],
      ],
      [
        `"${fellow}" is out of doors and in one of its rooms at the same time`,
        den((one) => Object.assign(one, { people: { [fellow]: { ...ghost(one), thing: 'fellow' } } })),
      ],
      [
        '"fellow" stands there before they have come to stay',
        sees((one) => one.stands.push({ thing: 'fellow', at: [-6, 3] })),
      ],
      ['"sample.isle" has no list "last"', ['cast/knot.json', (one) => Object.assign(one.stays, { list: 'last' })]],
      [
        'triangles, and 250000 are enough',
        [
          'art/things/fellow.json',
          (one) => one.parts.push(...Array(24).fill({ ...one.parts[0].parts[0], fine: 40, rows: 120 })),
        ],
      ],
    ]);
    // Whoever is there from the start stands there as a thing of the island, and nowhere else.
    const crab = changed(
      'art/islands/isle.json',
      ({ people }) => (people['sample.crab'].stand = { at: [2.4, 6] }),
      lived(files, 'sample.'),
    );
    expect(check(base, packOf(crab)).join('\n')).toContain('"sample.crab" is there already and comes to stay');
  });

  it('looks at the houses of whoever lives in one', () => {
    const [isle, home] = ['art/islands/treehouse.json', 'homes/zipp.json'];
    const says = (path: string, change: Change) =>
      check(treeless, packOf(changed(path, change, tree), { ships: true })).join('\n');
    const his = (change: Change) => says(isle, ({ homes }) => change(homes.zipp));
    expect(check(treeless, packOf(tree, { ships: true }))).toEqual([]);
    expect(says(isle, ({ homes }) => Reflect.deleteProperty(homes, 'zipp'))).toContain(
      'there is no place for the house of "zipp"',
    );
    expect(says(home, (one) => Reflect.deleteProperty(one, 'house'))).toContain(
      'has a place for the house of "zipp", who has none there',
    );
    // One step to the side, and a corner of it is where the deck ends.
    expect(his((one) => (one.at[0] += 2))).toContain('the house of "zipp" hangs over the rim');
    // Up at the roots of the tree it goes uphill.
    expect(his((one) => Object.assign(one, { at: [4, 10], turn: 0 }))).toContain(
      'the house of "zipp" stands on a slope',
    );
    expect(his((one) => (one.turn += 180))).toContain('door of zipp');
    const lost = his((one) => {
      const { habits } = one;
      one.flag = 'plaid';
      habits.naps = habits.laps;
      Reflect.deleteProperty(habits, 'laps');
      habits.naps.places[0].at = [18, -0.4];
      habits.naps.places[1].at = [0, 40];
    });
    for (const problem of [
      'there is no tone "plaid"',
      'nobody knows where "zipp" goes for "laps"',
      'knows where "zipp" goes for "naps", which they never do',
      'nobody gets to "zipp, naps 1" on foot',
      '"zipp, naps 2" lies in the water',
    ])
      expect(lost).toContain(problem);
  });

  it('wants a home for whoever has arms and legs, and something to sit on', () => {
    const her = 'sample.mannequin';
    const homeless = `art/cast ${her}: has arms and legs, and no house of their own`;
    const sits = (change: Change) => sees(({ homes }) => change(homes[her].habits.sits.places[0]));
    const crate = (more: object) => sees((one) => one.stands.push({ thing: 'crate', ...more }));
    finds([
      [homeless, ['homes/mannequin.json', (one) => Reflect.deleteProperty(one, 'house')]],
      [`there is no place for the house of "${her}"`, sees((one) => Reflect.deleteProperty(one.homes, her))],
      [`"${her}, sits 1" sits down where there is nothing to sit on`, sits((one) => (one.at = [-9.7, 2.6]))],
      [`"${her}, sits 1" sits down where there is nothing to sit on`, sits((one) => (one.seat = 0.7))],
      [`"${her}, sits 1" sits down in the middle of "crate"`, crate({ at: [-9.7, 0.2], above: 0.4 })],
      // One stops in front of it first, and then turns around.
      [`nobody gets to "${her}, sits 1" on foot`, crate({ at: [-9.5, 0.8] })],
      ['would come along in a boat, and has no legs to get into one', ['cast/knot.json', (one) => (one.sails = true)]],
      [`"${her}" comes to the bell, and nobody knows where to`, ['islands/isle.json', (one) => (one.host = her)]],
      ['moves with every step, and there are no legs', ['art/things/bell.json', (one) => (one.moves[0].does = 'step')]],
    ]);
  });

  it('counts everybody who lives on an island, because all of them are there at once', () => {
    const who = files['cast/mannequin.json'] ?? '';
    const heavy = JSON.parse(files['art/cast/mannequin.json'] ?? '');
    const { parts } = heavy.body.trunk;
    parts.push(...Array(5).fill({ ...parts[0], fine: 64 }));
    const crowd = Object.fromEntries(
      ['one', 'two', 'three', 'four'].flatMap((name) => [
        [`cast/${name}.json`, who.replace('sample.mannequin', `sample.${name}`)],
        [`art/cast/${name}.json`, JSON.stringify(heavy)],
      ]),
    );
    expect(check(base, packOf({ ...files, ...crowd })).join('\n')).toMatch(
      /has 5 people of its own with \d+ triangles, and 150000 are enough/,
    );
  });

  it('knows where everybody stops who comes when they are needed', () => {
    const isle = 'art/islands/treehouse.json';
    const says = (path: string, change: Change | null) =>
      check(treeless, packOf(changed(path, change, tree), { ships: true })).join('\n');
    const lost = says(isle, ({ places: { bell, mast, mail } }) => {
      for (const place of [bell, mast]) Reflect.deleteProperty(place, 'comes');
      mail.comes = { bolle: mail.comes.suri, flora: [0, 40] };
    });
    for (const problem of [
      '"zipp" comes to the bell, and nobody knows where to',
      '"zipp" comes to the mast, and nobody knows where to',
      '"suri" has something to say at the mailbox and no place there',
      '"bolle" comes to the mailbox and has nothing to say there',
      '"flora at the mailbox" lies in the water',
    ])
      expect(lost).toContain(problem);
    expect(says(isle, ({ places }) => Reflect.deleteProperty(places.mail, 'view'))).toContain(
      'quest "address" goes on at the mailbox, and nobody knows what one sees there',
    );
    // What lies there until the quest is over is a thing like any other, and so is the house of whoever comes home then.
    expect(says('art/things/letters.json', null)).toContain('there is no picture of "letters"');
    expect(says(isle, ({ homes }) => Reflect.deleteProperty(homes, 'flora'))).toContain(
      'there is no place for the house of "flora"',
    );
    // Whoever has no legs is where the bell is. If one sees the mailbox from the front, they have to get there all the same.
    finds([
      ['nobody comes to the bell', sees(({ places }) => (places.bell.comes = [0, -2]))],
      [
        '"sample.mannequin" has something to say at the mailbox and no place there',
        sees(({ places }) => (places.mail.view = places.bell.view)),
        ['quests/loop.json', ({ talks }) => (talks.letter.begin.who = 'sample.mannequin')],
      ],
      [
        'quest "sample.loop": "sample.mannequin" has something to say at the bell, and only "gull" is there',
        ['quests/loop.json', ({ talks }) => (talks.thanks.begin.who = 'sample.mannequin')],
      ],
    ]);
    // The gull is far out at sea. One hears it all the same, out of the mailbox.
    expect(about(sees(({ places }) => (places.mail.view = places.bell.view)))).toEqual([]);
  });

  it('looks at one drawing alone, for whoever is still drawing', () => {
    const { tones, things } = packOf().art;
    const bell = things.bell as Drawing;
    expect(checkDrawing(bell, tones, MOST.thing)).toEqual([]);
    expect(checkDrawing(bell, {}, 1)).toEqual([
      expect.stringMatching(/^there is no tone/),
      expect.stringMatching(/^there is no tone/),
      expect.stringMatching(/^has \d+ triangles, and 1 are enough$/),
    ]);
    // A ribbon that goes up and then to the side, and is wide to the side.
    const path = [
      [0, 0, 0],
      [0, 1, 0],
      [2, 1, 0],
    ];
    const ribbon = (across: number[]) =>
      drawingSchema.parse({ parts: [{ shape: 'band', tone: 'rope', path, wide: 0.1, thick: 0.02, across }] });
    expect(checkDrawing(ribbon([0, 0, 1]), tones, MOST.thing)).toEqual([]);
    expect(checkDrawing(ribbon([1, 0, 0]), tones, MOST.thing)).toEqual([
      'a ribbon turns over between [0,0,0] and [2,1,0], where it runs the way it is wide',
    ]);
  });

  it('looks at packs that are offered together, each alone and then all of them', () => {
    expect(checkAll(base, [packOf(), twin('other', -640, 300)])).toEqual([]);
    expect(checkAll(base, [packOf(), twin('other', 640, -200)]).join()).toContain('lie too close together');
    expect(checkAll(base, [packOf(), packOf()])).toEqual(['Pack "sample" is there twice.']);
  });
});

describe('a newer version of a pack', () => {
  const next = (...changes: [string, Change | null][]) =>
    packOf(
      [['pack.json', (one) => Object.assign(one, { version: 2 })] as [string, Change], ...changes].reduce(
        (from, [path, change]) => changed(path, change, from),
        files,
      ),
    );

  it('may add something', () => {
    const more: Change = (list) => list.push({ ...list[0], id: 'sample.yarn' });
    expect(lost(packOf(), next(['goods.json', more]))).toEqual([]);
  });

  it('takes nothing away and moves no island', () => {
    expect(lost(packOf(), packOf())).toEqual(['the version is 1 and has to be higher than 1']);
    expect(lost(packOf(), next(['goods.json', (list) => list.shift()]))).toEqual(['goods: "sample.rope" is gone']);
    expect(
      lost(
        packOf(),
        next(['islands/isle.json', (one) => Object.assign(one, { place: { x: 700, z: -300 }, earned: 0 })]),
      ),
    ).toEqual(['island sample.isle lies somewhere else', 'island sample.isle has fewer plots']);
  });

  it('leaves a slide as it is, because of the times on its board', () => {
    const paint: Change = (one) => Object.assign(one.made, { floor: 'snow' });
    const shorter: Change = (one) => Object.assign(one, { line: 8 });
    expect(lost(packOf(), next(run(paint)))).toEqual([]);
    expect(lost(packOf(), next(run(shorter))).join()).toContain('slide sample.ropeway leads another way');
    const none: Change = (one) => Object.assign(one, { slides: [] });
    expect(lost(packOf(), next(['islands/isle.json', none], ['art/slides/ropeway.json', null]))).toEqual([
      'island sample.isle, slides: "sample.ropeway" is gone',
    ]);
  });
});
