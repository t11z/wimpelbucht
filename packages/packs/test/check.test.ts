import { describe, expect, it } from 'vitest';
import { check, checkAll, checkDrawing, type Drawing, lost, MOST } from '../src/index.ts';
import { base, type Change, changed, files, packOf, twin } from './sample.ts';

/** What the check says about the sample with these things changed in it. */
const about = (...changes: [string, Change | null][]) =>
  check(base, packOf(changes.reduce((from, [path, change]) => changed(path, change, from), files)));

describe('the check of a pack', () => {
  it('finds nothing wrong with the sample', () => {
    expect(about()).toEqual([]);
  });

  it('finds what does not fit together', () => {
    const cases: [string, ...[string, Change | null][]][] = [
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
      [
        'are enough',
        [
          'art/goods/rope.json',
          (one) => Object.assign(one.parts[0], { fine: 64, sides: 64 }) && one.parts.push(one.parts[0]),
        ],
      ],
      // the island
      ['has no place for "mail"', ['art/islands/isle.json', (one) => Reflect.deleteProperty(one.places, 'mail')]],
      ['shows 0 plots and has 1', ['art/islands/isle.json', (one) => one.plots.pop()]],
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
        ['art/islands/isle.json', (one) => Object.assign(one.brought, { roof: one.brought.floor })],
      ],
      ['"swap" lies in the water', ['art/islands/isle.json', (one) => Object.assign(one.places.swap, { at: [30, 0] })]],
      ['nobody gets to "bell" on foot', ['art/things/bell.json', (one) => Object.assign(one.solid.round[0], { r: 3 })]],
      ['plot 1 hangs over the rim', ['art/islands/isle.json', (one) => Object.assign(one.plots, [[-5, 5, 5.6]])]],
      [
        'something stands on plot 1',
        ['art/islands/isle.json', (one) => one.stands.push({ thing: 'crate', at: [-3, 3] })],
      ],
      ['the boat lies on dry land', ['art/islands/isle.json', (one) => Object.assign(one.sea.berth, { at: [0, 0] })]],
      ['no boat gets to its roads', ['art/islands/isle.json', (one) => one.sea.solid.push([34, 0, 6])]],
    ];
    for (const [problem, ...changes] of cases) expect(about(...changes).join('\n'), problem).toContain(problem);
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
});
