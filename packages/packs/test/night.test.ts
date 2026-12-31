import { describe, expect, it } from 'vitest';
import { check } from '../src/index.ts';
import { type Change, changed, dark, nightless, packOf } from './sample.ts';

const [ISLE, HOME] = ['art/islands/nightisle.json', 'homes/night.json'];
/** What the check says about the night isle with these things changed in it. */
const about = (...changes: [string, Change][]) =>
  check(
    nightless,
    packOf(
      changes.reduce((from, [path, change]) => changed(path, change, from), dark),
      { ships: true },
    ),
  );
const isle = (change: Change): [string, Change] => [ISLE, change];
/** Something else about where the Night lies and what one can do with her. */
const hers = (change: Change): [string, Change] => [ISLE, ({ people }) => change(people.night)];
const home = (change: Change): [string, Change] => [HOME, change];
/** Something else about one thing that stands there. */
const stands = (thing: string, change: Change): [string, Change] => [
  ISLE,
  (one) => change(one.stands.find((stand: { thing: string }) => stand.thing === thing)),
];
/** The Night, and nothing of her can do this. */
const without = (what: string): [string, Change] => [
  'art/things/night.json',
  (one) => (one.moves = one.moves.filter(({ does }: { does: string }) => does !== what)),
];
const finds = (cases: [string, ...[string, Change][]][]) => {
  for (const [problem, ...changes] of cases) expect(about(...changes).join('\n'), problem).toContain(problem);
};

describe('an island where it is always dark', { timeout: 60_000 }, () => {
  it('is as it should be', () => {
    expect(about()).toEqual([]);
  });

  it('is dark as far as one can see from its shore', () => {
    finds([['its night ends over its shore', isle(({ night }) => (night.r = 50))]]);
  });

  it('has a moon that is there for some time of the day and then goes', () => {
    finds([
      [
        '"moon" is the moon, and it does not stand there at some times of the day only',
        stands('moon', (one) => {
          Reflect.deleteProperty(one, 'when');
          Reflect.deleteProperty(one, 'dozes');
        }),
      ],
      ['"cheese" is the moon', isle(({ night }) => (night.moon = 'cheese'))],
      [
        '"moon" sleeps until its time is over, and it is there all the time',
        stands('moon', (one) => Reflect.deleteProperty(one, 'when')),
      ],
      [
        '"rocket" sleeps, and it has no lids',
        stands('rocket', (one) => Object.assign(one, { when: ['day'], dozes: true })),
      ],
    ]);
    // Something that is only there by day needs no eyes for that.
    expect(about(stands('rocket', (one) => Object.assign(one, { when: ['day'] })))).toEqual([]);
  });

  it('shows on its map who is there, and what has been brought', () => {
    const drawn = (what: 'who' | 'brought', change: Change) =>
      isle(({ paper }) => change(paper.land.stands.find((one: object) => what in one)));
    finds([
      ['its map shows "luna", who is not always in the same place', drawn('who', (one) => (one.who = 'luna'))],
      [
        'its map shows what "cheese" of "table" brings, and that is nothing',
        drawn('brought', ({ brought }) => (brought.order = 'cheese')),
      ],
    ]);
  });

  it('knows how somebody leaves who is only there by day', () => {
    finds([
      ['"night" leaves, and nobody knows what one sees then', hers((one) => Reflect.deleteProperty(one, 'parting'))],
      [
        '"luna" has something to say to "night", and nobody knows where',
        hers(({ parting }) => Reflect.deleteProperty(parting.comes, 'luna')),
      ],
      ['"luna beside night" lies in the water', hers(({ parting }) => (parting.comes.luna = [30, -30]))],
      ['"night" leaves, and nothing of them can do that', without('leave')],
      [
        '"night" is somebody, and they say themselves when they are there',
        stands('night', (one) => (one.when = ['day'])),
      ],
      ['leaves without a word', home((one) => Reflect.deleteProperty(one, 'parting'))],
      ['takes leave and never goes', home((one) => Reflect.deleteProperty(one, 'there'))],
      ['leaves without a word (de)', home(({ texts }) => Reflect.deleteProperty(texts.de, 'goes'))],
      ['nobody knows what "drip" is, the cue of "parting.begin"', home(({ parting }) => (parting.begin.cue = 'drip'))],
    ]);
  });

  it('has a name for everything one can do with somebody, and a place for it', () => {
    finds([
      [
        'nobody knows how one can touch "night" for "tickle"',
        hers(({ touches }) => Reflect.deleteProperty(touches, 'tickle')),
      ],
      [
        'one can touch "night" for "tickle", which has no name',
        home(({ texts }) => Reflect.deleteProperty(texts.de.touches, 'tickle')),
      ],
      ['nobody gets to "night, tickle" on foot', hers(({ touches }) => (touches.tickle.place.at = [0, -14.5]))],
      ['"tickle" makes "night" sneeze, and nothing of them can do that', without('sneeze')],
      ['"night" sleeps, and has no eyes that could shut', ['art/cast/night.json', (one) => (one.thing = 'rocket')]],
    ]);
  });

  it('has a morning that somebody pulls up', () => {
    const morning = (change: Change) => isle(({ dawn }) => change(dawn));
    const ISLAND = 'islands/nightisle.json';
    const rule = (change: Change): [string, Change] => [ISLAND, change];
    finds([
      ['nobody knows where its morning goes up', isle((one) => Reflect.deleteProperty(one, 'dawn'))],
      ['has a morning, and no night before that', isle((one) => Reflect.deleteProperty(one, 'night'))],
      ['nothing goes up that comes with "food"', rule(({ dawn }) => (dawn.after = 'food'))],
      ['"night" cannot come to its morning', morning(({ comes }) => (comes.night = { at: [-6, 4], turn: 0 }))],
      [
        '"sputnik" has something to say about its morning, and does not come to it',
        morning(({ comes }) => Reflect.deleteProperty(comes, 'sputnik')),
      ],
      [
        '"luna" falls asleep at',
        morning(({ comes: { luna } }) => {
          Reflect.deleteProperty(luna, 'seat');
          Reflect.deleteProperty(luna, 'from');
        }),
      ],
      ['one sits down for its morning where there is no seat', morning((one) => (one.sits = [6, 6]))],
      ['nobody gets to "its morning" on foot', morning((one) => (one.at = [1.4, 3.5]))],
    ]);
  });

  it('lets somebody sit down at a table who comes from the end of the bench', () => {
    const luna = (change: Change) => isle(({ dawn }) => change(dawn.comes.luna));
    finds([
      // Right in front of the bench there is the table, although it stands on a hill.
      ['nobody gets to "luna at its morning" on foot', luna((one) => Reflect.deleteProperty(one, 'from'))],
      ['"luna at its morning" stops too far away from the seat', luna((one) => (one.from = [-1.4, 4.1]))],
      [
        '"luna at its morning" comes from somewhere, and does not sit down',
        luna((one) => Reflect.deleteProperty(one, 'seat')),
      ],
      ['"luna at its morning" sits down where there is nothing to sit on', luna((one) => (one.seat = 0.7))],
    ]);
  });

  it('keeps its ground above the water', () => {
    finds([['lies below the water', isle(({ ground }) => (ground.hills[0].high = -1.6))]]);
  });
});
