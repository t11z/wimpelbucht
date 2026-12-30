import { describe, expect, it } from 'vitest';
import { check, drawingSchema, open } from '../src/index.ts';
import { LIVELY, passedOver, type RoleName } from '../src/roles.ts';
import { base, type Change, changed, files, packOf } from './sample.ts';

const knob = { shape: 'ball', r: 0.2, at: [0, 0.2, 0], tone: 'wood' };
const flap = { shape: 'joint', id: 'flap', parts: [knob] };
const lid = { shape: 'lid', r: 0.1, tone: 'wood' };
const sign = { shape: 'words', size: [0.4, 0.2], text: { de: 'Moos' }, high: 0.1, tone: 'wood' };
const twig = { ...knob, matter: 'leaf' };
const moves = (does: string) => [{ joint: 'flap', does, turn: [9, 0, 0] }];

describe('what the game passes over', () => {
  it('is nothing at all of something that stands around', () => {
    const all = drawingSchema.parse({
      parts: [knob, flap, lid, sign, twig],
      moves: ['speak', 'look', 'swing', 'raise', 'sway', 'wag', 'hop', 'drip', 'flick'].flatMap(moves),
    });
    const never = (does: string) => `"flap" waits for "${does}", and that never happens there`;
    expect(passedOver('thing', all, LIVELY)).toEqual([]);
    expect(passedOver('thing', all)).toEqual(['speak', 'hop'].map(never));
    expect(passedOver('piece', all)).toEqual([never('raise')]);
    // In a room no wind blows, nobody rings, and no letter comes.
    const dry = 'is made of "leaf", and neither the wind nor the year gets there';
    expect(passedOver('inside', all)).toEqual([dry, ...['speak', 'swing', 'raise', 'hop'].map(never)]);
    expect(passedOver('inside', all, [...LIVELY, 'swing'])).toEqual([dry, never('raise')]);
  });

  it.each<[RoleName, object[], string[]]>([
    ['good', [knob], []],
    ['good', [flap], ['has a joint, and nothing of it ever moves there']],
    // However deep it hides.
    ['good', [{ shape: 'group', parts: [{ shape: 'group', parts: [lid] }] }], ['has a cloth before a window']],
    ['crop', [sign], ['has letters on it']],
    ['source', [twig, twig, { ...knob, matter: 'grass' }], ['is made of "leaf"', 'is made of "grass"']],
    ['craft', [flap, sign, twig], []],
    ['craft', [lid], ['has a cloth before a window']],
    ['ridden', [sign, twig, flap], []],
    ['ridden', [lid], ['has a cloth before a window']],
    ['worn', [flap, sign, twig], ['has a joint', 'has letters on it', 'is made of "leaf"']],
  ])('of a %s, case %#', (role, parts, said) => {
    const found = passedOver(role, drawingSchema.parse({ parts }));
    expect(found).toHaveLength(said.length);
    for (const [n, one] of said.entries()) expect(found[n]).toContain(one);
  });

  it('is every move that waits for something else', () => {
    const waits = (role: RoleName, does: string) =>
      passedOver(role, drawingSchema.parse({ parts: [flap], moves: moves(does) }));
    expect(waits('craft', 'work')).toEqual([]);
    expect(waits('craft', 'hop')).toEqual(['"flap" waits for "hop", and that never happens there']);
    expect(waits('thing', 'work')).toEqual(['"flap" waits for "work", and that never happens there']);
    expect(waits('piece', 'work')).toHaveLength(1);
    expect(waits('ridden', 'sway')).toHaveLength(1);
  });

  it('is found in every picture of a pack', { timeout: 30_000 }, () => {
    const push =
      (...some: object[]): Change =>
      ({ parts }) =>
        parts.push(...some);
    const changes: [string, Change][] = [
      ['art/goods/rope.json', push(flap)],
      ['art/crops/moss.json', ({ stages }) => push({ ...twig, at: [0, 0.4, 0] })(stages[2].looks[0])],
      ['art/sources/coil.json', ({ looks }) => push(sign)(looks[1])],
      ['art/crafts/ropery.json', (one) => Object.assign(one.moves[0], { does: 'hop' })],
      ['art/pieces/mosskin.json', (one) => Object.assign(one.moves[0], { does: 'raise' })],
      ['art/things/bell.json', (one) => Object.assign(one.moves[0], { does: 'work' })],
      // On the island a bench may grow leaves. This one stands in the den as well.
      ['art/things/bench.json', push({ ...twig, at: [0, 0.4, 0] })],
      ['art/things/coils.json', push({ ...lid, at: [0.3, 0.04, 0] })],
      ['art/things/knot.json', push(flap)],
      // It only ever lies on somebody's head.
      ['art/things/knot.json', (one) => Object.assign(one, { solid: { round: [{ x: 0, z: 0, r: 0.2 }] } })],
    ];
    const said = check(base, packOf(changes.reduce((from, [path, change]) => changed(path, change, from), files)));
    expect(said).toEqual([
      'good sample.rope: has a joint, and nothing of it ever moves there',
      'piece sample.mosskin: "body" waits for "raise", and that never happens there',
      'craft sample.ropery: "wheel" waits for "hop", and that never happens there',
      'thing bell: "bell" waits for "work", and that never happens there',
      'thing bench: is made of "leaf", and neither the wind nor the year gets there',
      'thing coils: has a cloth before a window, and nobody ever blinks there',
      'thing knot: has a joint, and nothing of it ever moves there',
      'thing knot: has "solid", and it never stands anywhere',
      'source sample.coil, look 2: has letters on it, and nobody would see them there',
      'crop sample.moss, day 2, look 1: is made of "leaf", and neither the wind nor the year gets there',
    ]);
  });

  it('knows who can speak, what one touches, and where letters come', { timeout: 30_000 }, () => {
    const said = (...changes: [string, Change][]) =>
      check(base, packOf(changes.reduce((from, [path, change]) => changed(path, change, from), files)));
    /** A knob on the bench, which stands in the den and is brought to the island as well. */
    const bench = (does: string): [string, Change] => [
      'art/things/bench.json',
      (one) => {
        one.parts.push({ shape: 'joint', id: 'top', parts: [{ ...knob, at: [0, 0.6, 0] }] });
        one.moves = [{ joint: 'top', does, turn: [9, 0, 0] }];
      },
    ];
    const never = (does: string) => `thing bench: "top" waits for "${does}", and that never happens there`;
    // Nobody is a bench.
    expect(said(bench('hop'))).toEqual([never('hop')]);
    // Nobody rings in the den. But whoever looks at the ropes may see it swing.
    expect(said(bench('swing'))).toEqual([never('swing')]);
    const seen: Change = ({ curios }) => Object.assign(curios.ropes, { swings: 'bench' });
    expect(said(bench('swing'), ['art/rooms/den.json', seen])).toEqual([]);
    // Letters only come where there is a mailbox.
    const flag: [string, Change] = ['art/things/bell.json', (one) => Object.assign(one.moves[0], { does: 'raise' })];
    const gone: [string, Change] = ['art/islands/isle.json', ({ places }) => Reflect.deleteProperty(places, 'mail')];
    const lost = 'island sample.isle: "bell" waits for a letter, and there is no mailbox';
    expect(said(flag)).toEqual([]);
    expect(said(flag, gone)).toContain(lost);
    expect(said(gone)).not.toContain(lost);
  });

  it('cannot even be written for what is only made of shapes', () => {
    const lit: Change = (one) => Object.assign(one, { lamps: [{ at: [0, 0.2, 0], r: 2 }] });
    const smokes: Change = (one) => Object.assign(one, { smoke: [{ at: [0, 2, 0] }] });
    const cases: [string, Change][] = [
      ['art/goods/rope.json', smokes],
      ['art/crops/moss.json', ({ stages }) => lit(stages[0].looks[0])],
      ['art/sources/coil.json', ({ looks }) => lit(looks[0])],
      ['art/crafts/ropery.json', lit],
      ['art/pieces/swing.json', smokes],
      ['art/things/bell.json', (one) => Object.assign(one, { lamps: [] })],
    ];
    for (const [path, change] of cases) {
      const { pack, problems } = open(changed(path, change));
      expect(pack, path).toBeNull();
      expect(problems.join('\n'), path).toMatch(/lamps|smoke/);
    }
  });
});
