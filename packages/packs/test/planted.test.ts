import type { PieceContent } from '@wimpelbucht/rules';
import { describe, expect, it } from 'vitest';
import { check, open } from '../src/index.ts';
import { checkPiece } from '../src/planted.ts';
import { sweptBy } from '../src/seats.ts';
import { base, type Change, changed, files, packOf } from './sample.ts';

const { pack } = open(files);
const sample = (id: string) => {
  const art = pack?.art.pieces[id];
  const about = pack?.content.outdoors?.pieces.find((piece) => piece.id === id);
  if (!art || !about) throw new Error(id);
  return { art, about };
};
/** What is wrong with a piece of the sample as soon as this is changed in its drawing, and that in its rules. */
function wrong(id: string, drawing: Change | null, more: Partial<PieceContent> = {}): string[] {
  const { art, about } = structuredClone(sample(id));
  drawing?.(art);
  return checkPiece(art, { ...about, ...more });
}
const [SWING, SKIN] = ['sample.swing', 'sample.mosskin'];

describe('something to put up out of doors', () => {
  it('is fine in the sample', () => {
    expect(wrong(SWING, null)).toEqual([]);
    expect(wrong(SKIN, null)).toEqual([]);
  });

  it('says the same in its rules and in its picture', () => {
    expect(wrong(SKIN, (one) => Reflect.deleteProperty(one, 'lamps'))).toEqual(['shines after dark, and has no lamp']);
    expect(wrong(SKIN, null, { lights: undefined })).toEqual([
      'has a lamp, and nobody can put it out without "lights"',
    ]);
    expect(wrong(SWING, (one) => Reflect.deleteProperty(one, 'paint'))).toEqual([
      'can be painted, and nobody knows which "paint" that changes',
    ]);
    expect(wrong(SWING, null, { tones: undefined })).toEqual(['has a "paint" that nobody can change']);
    expect(wrong(SKIN, null, { flower: true })).toEqual(['takes a flower, and so far nobody would see it']);
  });

  it('keeps to its metres, for nobody knows what stands beside it', () => {
    const ball =
      (r: number, at: number[]): Change =>
      ({ parts }) =>
        parts.push({ shape: 'ball', r, at, tone: 'moss' });
    // Leaves may hang over a little, and the crown of a tree a little more.
    expect(wrong(SKIN, ball(0.2, [0.44, 0.3, 0]))).toEqual([]);
    expect(wrong(SKIN, ball(0.2, [0.6, 0.3, 0]))).toEqual(['reaches 0.3 metres beyond its 1 by 1 metres']);
    expect(wrong(SKIN, ball(0.9, [0, 3.2, 0]))).toEqual([]);
    expect(wrong(SKIN, ball(1.6, [0, 3.8, 0]))).toEqual(['reaches 1.1 metres beyond its 1 by 1 metres high up']);
    // Whatever begins below that is as low as its lowest place.
    expect(wrong(SKIN, ball(0.9, [0, 1, 0]))).toEqual(['reaches 0.4 metres beyond its 1 by 1 metres']);
    // Its sides are not the same, and a turned box is wider than it was.
    expect(wrong(SWING, null, { size: [3, 2] })).toEqual([expect.stringContaining('gets ')]);
    const box =
      (turn: number): Change =>
      (one) => {
        one.solid = { boxes: [{ x: 0, z: 0, w: 0.45, d: 0.45, turn }] };
      };
    expect(wrong(SKIN, box(0))).toEqual([]);
    expect(wrong(SKIN, box(45))).toEqual(['one bumps into something beyond its metres']);
  });

  it('lets one sit down, swing, and get up again', () => {
    const seat =
      (change: Change): Change =>
      ({ seats }) =>
        change(seats[0]);
    const far = seat((one) => Object.assign(one.swings, { far: 60 }));
    expect(wrong(SWING, far)).toEqual([]);
    expect(wrong(SWING, far, { size: [2, 2] })).toEqual(['whoever is on seat 1 gets 0.46 metres beyond its metres']);
    const deep = seat((one) => Object.assign(one, { at: [0, 0.12, 0] }));
    expect(wrong(SWING, deep).join()).toContain('one would sit');
    // Nobody gets through a wall all around it.
    const walls: Change = (one) => {
      const [side, front] = [
        { z: 0, w: 0.05, d: 1.4 },
        { x: 0, w: 0.9, d: 0.05 },
      ];
      one.solid = {
        boxes: [
          { x: -0.9, ...side },
          { x: 0.9, ...side },
          { z: -1.4, ...front },
          { z: 1.4, ...front },
        ],
      };
    };
    expect(wrong(SWING, walls)).toContain('nobody gets to "sample.swing", seat 1, on foot');
    // Without the one in front there is a way.
    const three: Change = (one) => {
      walls(one);
      one.solid.boxes.pop();
    };
    expect(wrong(SWING, three).join()).not.toContain('on foot');
  });

  it('knows how far somebody gets who swings there', () => {
    const { art } = sample(SWING);
    const [seat] = art.seats ?? [];
    if (!seat) throw new Error('no seat');
    const [across, along] = sweptBy(art, seat);
    // 1.35 metres of rope and 34 degrees, and whoever sits at its end is no dot.
    expect(along).toBeGreaterThan(1.35 * Math.sin((34 * Math.PI) / 180) + 0.3);
    expect(along).toBeLessThan(1.35 * Math.sin((34 * Math.PI) / 180) + 0.5);
    expect(across).toBeLessThan(0.5);
    const still = sweptBy(art, { at: seat.at });
    expect(still[1]).toBeLessThan(along);
    expect(sweptBy(art, { at: seat.at, turn: 90 }).map((far) => far.toFixed(3))).toEqual(
      [...still].reverse().map((far) => far.toFixed(3)),
    );
  });

  it('is asked all of that in a pack, and for its paint', { timeout: 20_000 }, () => {
    const about = (path: string, change: Change) => check(base, packOf(changed(path, change)));
    expect(about('art/pieces/swing.json', (one) => Object.assign(one, { paint: 'moss' }))).toEqual([
      'piece sample.swing: nothing of it is painted with "moss"',
    ]);
    expect(about('outdoors.json', ({ pieces }) => Reflect.deleteProperty(pieces[1], 'lights'))).toEqual([
      'piece sample.mosskin: has a lamp, and nobody can put it out without "lights"',
    ]);
    const coil = { shape: 'ring', r: 0.2, thick: 0.05, fine: 64, sides: 64, at: [0, 0.2, 0], tone: 'moss' };
    expect(about('art/pieces/mosskin.json', ({ parts }) => parts.push(coil, coil))).toEqual([
      expect.stringMatching(/^piece sample\.mosskin: has \d+ triangles, and 12000 are enough$/),
    ]);
  });
});
