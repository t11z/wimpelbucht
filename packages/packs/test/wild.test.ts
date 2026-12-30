import { describe, expect, it } from 'vitest';
import { besideHaunt, isPerch, seatOn } from '../src/haunts.ts';
import { check } from '../src/index.ts';
import { type CreatureArt, checkCreature, checkHaunt, creatureArtSchema, type HauntArt } from '../src/wild.ts';
import { base, type Change, changed, files, packOf } from './sample.ts';

const { art } = packOf();
const [BIRD, PERCH, ISLE] = ['sample.chiffchaff', 'sample.perch', 'island sample.isle'];
const haunt = art.haunts[PERCH] as HauntArt;
const post = art.things.perch as (typeof art.things)[string];

/** What is wrong with the bird as soon as this is changed about it. sings: whether there is a song to be heard. */
function drawn(change: Change = () => {}, sings = true): string[] {
  const bird = structuredClone(art.creatures[BIRD]);
  change(bird);
  return checkCreature(creatureArtSchema.parse(bird) as CreatureArt, sings);
}
const without =
  (what: string): Change =>
  (bird) => {
    bird.moves = bird.moves.filter(({ does }: { does: string }) => does !== what);
  };
const pack = (path: string, change: Change, from = files) => check(base, packOf(changed(path, change, from)));
/** What is wrong with the island as soon as this is changed: its drawing, or what is written about it. */
const isle = (change: Change) => pack('art/islands/isle.json', change);
const told = (change: Change) => pack('islands/isle.json', change);

describe('a place where somebody turns up', () => {
  it('is counted in the frame of what stands there', () => {
    const near = (at: readonly number[]) => at.map((v) => Number(v.toFixed(6)) + 0);
    expect(near(seatOn({ at: [10, 2, 5], turn: 0 }, [0.3, 0.2, 0.6]))).toEqual([10.3, 2.2, 5.6]);
    expect(near(seatOn({ at: [10, 2, 5], turn: 90 }, [0.3, 0.2, 0.6]))).toEqual([10.6, 2.2, 4.7]);
  });

  it('is on the ground, or one stands beside it', () => {
    expect(isPerch([3, 4])).toBe(false);
    expect(besideHaunt([3, 4])).toEqual([3, 4]);
    expect(besideHaunt({ at: [3, 1, 4], turn: 0, stand: [3, 5] })).toEqual([3, 5]);
  });
});

describe('somebody who lives in the wild', () => {
  it('is as large as a loaf of bread and stands on the ground', () => {
    expect(drawn()).toEqual([]);
    expect(drawn((bird) => bird.parts.push({ shape: 'ball', r: 0.5, tone: 'moss', at: [0, 0.5, 0] }))).toEqual([
      'is 1 m long, and everybody is between 0.12 and 0.65 m',
    ]);
    expect(drawn((bird) => bird.parts.push({ shape: 'ball', r: 0.05, tone: 'moss', at: [0, -0.05, 0] }))).toEqual([
      'stands -0.1 m above the ground instead of on it',
    ]);
  });

  it('has wings if it flies, and a mouth if it sings', () => {
    expect(drawn(without('flap'))).toEqual(['flies, and has no wings that beat']);
    expect(drawn((bird) => Object.assign(bird, { goes: 'hop' }))).toEqual(['has wings that beat, and never flies']);
    expect(drawn(without('speak'))).toEqual(['sings, and does not open their mouth for it']);
    expect(drawn(without('speak'), false)).toEqual([]);
  });
});

describe('what somebody sits on', () => {
  const at = (y: number) => ({ ...haunt, at: [0, y, 0] as const }) as HauntArt;

  it('is right below them, and above them there is room', () => {
    expect(checkHaunt(haunt, post, 'sing')).toEqual([]);
    expect(checkHaunt(at(1.6), post, 'sing')).toEqual(['has nothing to sit on where somebody turns up']);
    expect(checkHaunt(at(1.05), post, 'still')).toEqual(['has no room for whoever turns up there']);
  });

  it('opens for whoever knocks from the inside, and for nobody else', () => {
    const lid = { ...post, moves: [{ joint: 'flap', does: 'part', turn: [0, 90, 0] }] } as typeof post;
    expect(checkHaunt(haunt, post, 'knock')).toEqual(['somebody knocks from the inside, and has no lid that opens']);
    expect(checkHaunt(haunt, lid, 'knock')).toEqual([]);
    expect(checkHaunt(haunt, lid, 'sing')).toEqual(['has a lid that opens, and nobody ever knocks there']);
  });

  it('is something one bumps into, and nothing else', () => {
    expect(
      pack('art/things/perch.json', (thing) => Object.assign(thing, { lamps: [{ at: [0, 1, 0], r: 2 }] })),
    ).toEqual(['thing perch: has "lamps", and only an animal ever sits there']);
  });
});

describe('the island where they turn up', () => {
  const place = (change: Change) => isle(({ haunts }) => change(haunts[PERCH][0]));

  it('says where one stands to meet them', () => {
    expect(check(base, packOf())).toEqual([]);
    expect(isle(({ haunts }) => Object.assign(haunts, { [PERCH]: [[8.9, -1]] }))[0]).toBe(
      `${ISLE}: ${PERCH} 1 needs a height, a direction and a place to stand, because something stands there`,
    );
    expect(place((one) => Object.assign(one, { stand: [6.6, 1] }))).toContain(
      `${ISLE}: ${PERCH} 1 is 4.03 m away from whoever stands there, between 0.3 and 2.4 is right`,
    );
    expect(place((one) => Object.assign(one.at, { 1: 1.8 }))).toContain(
      `${ISLE}: ${PERCH} 1 is 2.53 m above whoever stands there, between -1.3 and 2.2 is right`,
    );
  });

  it('has a place for the portrait of everybody who comes with the pack', () => {
    const none = isle((island) => Reflect.deleteProperty(island, 'portraits'));
    expect(none).toEqual([
      `gallery: the portrait of "${BIRD}" has 0 places on the islands of this pack, and needs one`,
      `${ISLE}: has a name for where portraits hang, and none do`,
    ]);
    expect(isle(({ portraits }) => Object.assign(portraits, { owl: portraits[BIRD] }))).toEqual([
      `${ISLE}: the portrait of "owl" hangs there, and nobody of that name comes with this pack`,
      `${ISLE}: the portrait of "owl" covers that of "${BIRD}"`,
    ]);
    expect(told(({ texts }) => Reflect.deleteProperty(texts.de, 'portraits'))).toEqual([
      `${ISLE}: has portraits, and no name for where they hang`,
    ]);
  });

  it('hangs it where one can see it', () => {
    const high = (y: number) => isle(({ portraits }) => Object.assign(portraits[BIRD].at, { 1: y }));
    expect(high(0.8)).toEqual([
      `${ISLE}: the portrait of "${BIRD}" hangs 0.34 m above the ground, between 0.5 and 2.7 is right`,
    ]);
    // It rests on its board as long as they still touch.
    expect(high(3)).toEqual([`${ISLE}: the portrait of "${BIRD}" hangs in the air`]);
  });

  it('lets it lean back against whatever does not stand upright', () => {
    const [s, c] = [Math.sin(-Math.PI / 12) * 0.1, Math.cos(-Math.PI / 12) * 0.1];
    const off = (lean: number) =>
      isle(({ portraits }) => {
        const { at } = portraits[BIRD];
        portraits[BIRD] = { at: [at[0] + s, at[1], at[2] + c], turn: -15, lean };
      });
    expect(off(0)).toEqual([`${ISLE}: the portrait of "${BIRD}" hangs in the air`]);
    expect(off(20)).toEqual([]);
  });
});
