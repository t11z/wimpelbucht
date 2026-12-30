import { describe, expect, it } from 'vitest';
import { check, checkAll, type Pack } from '../src/index.ts';
import { base, type Change, changed, packOf, ships, story, tree } from './sample.ts';

type Changes = [string, Change][];
const told = (...changes: Changes) =>
  packOf(changes.reduce((from, [path, change]) => changed(path, change, from), story));
/** What the check says about the story of the wind office with these things changed in it. */
const about = (...changes: Changes) => check(base, told(...changes), ships);

const tale = (change: Change): [string, Change] => ['quests/wind.json', change];
/** What it leaves behind, somewhere else. */
const leaves = (stand: object): [string, Change] => ['art/quests/wind.json', (one) => Object.assign(one.leaves, stand)];
/** Another pack with the same story, and what that one leaves at another place. */
const other = (at: [number, number], id = 'other', ...changes: Changes): Pack => {
  const renamed = Object.entries(story).map(([path, text]) => [path, text.replaceAll('"story', `"${id}`)]);
  const all: Changes = [...changes, leaves({ at })];
  return packOf(all.reduce((from, [path, change]) => changed(path, change, from), Object.fromEntries(renamed)));
};

// A check looks at the whole island again every time, and there are many of them here.
describe('a story on the island of another pack', { timeout: 120_000 }, () => {
  it('fits as it is', () => {
    expect(about()).toEqual([]);
  });

  it('needs to know that island', () => {
    expect(check(base, told())).toEqual(['quest story.wind: happens on "norway", and nobody has said what is there']);
  });

  it('leaves something where there is a place for it, and says one thing if there is none', () => {
    const cases: [string, object][] = [
      ['stands in the water', { at: [30, 0] }],
      ['reaches over the rim', { at: [-4, 0] }],
      ['has no room next to "iceberg"', { at: [0, 2] }],
      ['stands on plot 1', { at: [-14, 14] }],
      ['is in the way of whoever wants to get to "mast"', { at: [5, 4] }],
      ['stands where somebody may have put something up, around [2.5, 12.5]', { at: [2.6, 12.4] }],
      ['hangs in the air', { above: 0.6 }],
      ['lies below the ground', { above: -2 }],
    ];
    for (const [problem, stand] of cases)
      expect(about(leaves(stand)), problem).toEqual([`island norway: "story.cairn" ${problem}`]);
  });

  it('leaves something small', () => {
    const fine: Change = (one) => Object.assign(one.parts[0], { fine: 64 });
    expect(about(['art/things/cairn.json', fine])).toEqual([
      expect.stringMatching(/"story.cairn" has \d+ triangles, and a story leaves no more than 5000 on this island$/),
    ]);
  });

  it('does not weigh on the island, which is full already, and shares what stories may have there with all others', () => {
    const large: [string, Change] = ['art/things/cairn.json', (one) => Object.assign(one.parts[0], { fine: 54 })];
    const spots: [number, number][] = [
      [0, 12.5],
      [8.8, 8.8],
      [12.1, 3.2],
      [-12.1, -3.2],
      [-8.8, 8.8],
    ];
    const tales = spots.map((at, n) =>
      other(
        at,
        `tale${n}`,
        tale((one) => (one.island = 'treehouse')),
        large,
      ),
    );
    const nth = (n: number) => check(base, tales[n] as Pack, [...ships, ...tales.slice(0, n)]);
    expect(nth(3)).toEqual([]);
    expect(nth(4)).toEqual([
      'island treehouse: has 24820 triangles that stories have left there, and 20000 are enough',
    ]);
  });

  it('keeps out of the way of what other packs have left there', () => {
    expect(check(base, other([4.6, 8.8]), [...ships, told()])).toEqual([
      'island norway: "other.cairn" has no room next to "story.cairn"',
    ]);
    expect(checkAll(base, [told(), other([2.6, 10.4])], ships)).toEqual([]);
    expect(checkAll(base, [told(), other([4.6, 8.8])], ships)).toEqual([
      'story, island norway: "story.cairn" has no room next to "other.cairn"',
      'other, island norway: "other.cairn" has no room next to "story.cairn"',
    ]);
  });

  it('is told by whoever is there, and by everybody who can write', () => {
    const says = (talk: string, who: string) => tale((one) => (one.talks[talk].begin.who = who));
    // The whale is out at sea, and Suri lives on another island.
    expect(about(says('letter', 'whale'), says('wait', 'suri'))).toEqual([]);

    // At the tree they have legs, and somebody has to know where they stop.
    const homeless = ships.map((pack) =>
      pack.about.id === 'treehouse'
        ? packOf(
            changed(
              'art/islands/treehouse.json',
              ({ places }) => Reflect.deleteProperty(places.mail.comes, 'zipp'),
              tree,
            ),
            { ships: true },
          )
        : pack,
    );
    const there = (...changes: Changes) =>
      check(
        base,
        told(
          tale((one) => (one.island = 'treehouse')),
          leaves({ at: [2, 12] }),
          ...changes,
        ),
        homeless,
      );
    expect(there(says('letter', 'suri'), says('wait', 'zipp'))).toEqual([]);
    expect(there(says('letter', 'zipp'))).toEqual([
      'island treehouse: "zipp" has something to say at the mailbox and no place there',
    ]);
    expect(there(says('wait', 'suri'))).toEqual([
      'island treehouse: quest "story.wind": "suri" has something to say at the bell, and only "zipp" is there',
    ]);
    // There are hills as well, and narrow stairs.
    expect(there(leaves({ at: [0, 9] })).join()).toContain('"story.cairn" stands on a slope');
    expect(there(leaves({ at: [-3, 7] })).join()).toMatch(/and nobody gets to \d+ more places on foot$/);
  });

  it('goes on where it has begun, and nobody of its own moves in there', () => {
    const lives: Change = (one) => Object.assign(one, { lives: 'norway' });
    expect(about(['cast/office.json', lives]).join('\n')).toContain(
      'cast story.office: is at home on "norway", which is not in the pack',
    );
    expect(about(['cast/office.json', lives]).join('\n')).toContain(
      'art/cast story.office: is at home somewhere, and nobody knows what they look like',
    );
    expect(about(tale((one) => Object.assign(one.steps[1], { at: 'bay' }))).join('\n')).toContain(
      '"stones" happens on "bay", and so far a story goes on where it has begun',
    );
  });
});
