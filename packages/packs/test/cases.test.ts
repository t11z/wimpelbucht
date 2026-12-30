import type { CasesContent } from '@wimpelbucht/rules';
import { describe, expect, it } from 'vitest';
import { checkCases, inTheWay, weightOfCase } from '../src/cases.ts';
import type { Footing } from '../src/ground.ts';
import { check } from '../src/index.ts';
import type { IslandArt, Spot } from '../src/island.ts';
import type { SceneArt } from '../src/peep.ts';
import { beforeTrace, besideTrace } from '../src/traces.ts';
import { MOST } from '../src/weigh.ts';
import { type Change, changed, packOf, tree, treeless } from './sample.ts';

const [TREE, SAW] = ['treehouse', 'saw'];
const { art, content } = packOf(tree, { ships: true });
const island = art.islands[TREE] as IslandArt & { cases: NonNullable<IslandArt['cases']> };
const cases = content.islands[TREE]?.cases as CasesContent;
const saw = island.cases.spots[SAW] as { at: Spot; turn?: number };

interface Changed {
  about: CasesContent;
  cases: typeof island.cases;
  peeps: IslandArt['peeps'];
  scenes: Record<string, SceneArt>;
}
/** What is wrong with the cases of the tree as soon as this is changed, or as soon as the ground there is another one. */
function looked(change: (all: Changed) => void = () => {}, ground: Partial<Pick<Footing, 'inside' | 'high'>> = {}) {
  const { scenes, things } = art;
  const all: Changed = structuredClone({ about: cases, cases: island.cases, peeps: island.peeps, scenes });
  change(all);
  return checkCases({ cases: all.about }, all, {
    things,
    scenes: all.scenes,
    ground: { inside: () => 5, high: () => 1, ...ground },
    taken: () => undefined,
  });
}
const far = ([x, z]: Spot, [u, v]: Spot) => Math.hypot(x - u, z - v);

describe('a trace', () => {
  it('lies on the ground, however slanted that is, and its sign stands beside it', () => {
    expect(looked()).toEqual([]);
    expect(looked(undefined, { high: ([x, z]) => 0.2 * x - 0.1 * z })).toEqual([]);
    // A step in the middle of it would lift one half.
    const step = ([x]: Spot) => (x > saw.at[0] ? 1.2 : 1);
    expect(looked(undefined, { high: (at) => (far(at, saw.at) < 0.6 ? step(at) : 1) })).toEqual([
      expect.stringMatching(/^cases, spot "saw": the ground is \d+ cm crooked there$/),
    ]);
  });

  it('does not hang over the rim, and neither does its sign', () => {
    const rim = (there: Spot, left: number) => looked(undefined, { inside: (at) => (far(at, there) < 0.1 ? left : 5) });
    const hangs = ['cases, spot "saw": hangs over the rim'];
    expect(rim(saw.at, 0.6)).toEqual([]);
    expect(rim(saw.at, 0.4)).toEqual(hangs);
    expect(rim(besideTrace(saw), 0.2)).toEqual([]);
    expect(rim(besideTrace(saw), 0.1)).toEqual(hangs);
  });

  it('is not where somebody has to be for something else', () => {
    const goes = (at: Spot) => inTheWay(island, [['the bell', at]]);
    const [x, z] = saw.at;
    expect(goes([x + 0.9, z])).toEqual([]);
    expect(goes([x + 0.8, z])).toEqual(['cases, spot "saw": lies where one has to be for "the bell"']);
    // Whoever reads it is not in the way of it.
    expect(goes(beforeTrace(saw))).toEqual([]);
    expect(inTheWay({}, [['the bell', [0, 0]]])).toEqual([]);
  });

  it('is not right beside somebody wild, unless they are on another floor', () => {
    const [x, z] = saw.at;
    const beside = ['cases, spot "saw": lies right beside "leaves 1", where somebody wild turns up'];
    const sits = (off: number, high?: (at: Spot) => number) =>
      inTheWay(
        { ...island, haunts: { leaves: [{ at: [x + off, 9, z], turn: 0, stand: [x + off, z + 1.1] }] } },
        [],
        high,
      );
    expect(sits(1.5)).toEqual([]);
    expect(sits(1.3)).toEqual(beside);
    expect(sits(1.3, (at) => (at === saw.at ? 0 : 3))).toEqual([]);
    expect(inTheWay({ ...island, haunts: { leaves: [[x, z + 1.3]] } }, [])).toEqual(beside);
  });

  it('is there for everything that somebody may be like', () => {
    expect(looked(({ cases }) => Reflect.deleteProperty(cases.traces, 'song'))).toEqual([
      'cases: nobody sees the trace of "song"',
    ]);
    expect(looked(({ cases }) => Object.assign(cases.traces, { smell: 'trace-song' }))).toEqual([
      'cases: shows the trace of "smell", and there is no such thing',
    ]);
    expect(looked(({ about }) => about.spots.push('roof'))).toEqual(['cases: nobody sees the spot "roof"']);
    expect(looked(({ cases }) => Reflect.deleteProperty(cases.gone, 'hat'))).toEqual([
      'cases: nobody sees what has gone: "hat"',
    ]);
  });
});

describe('whoever may have it', () => {
  it('can be asked, wherever they are today', () => {
    expect(looked(({ scenes }) => Reflect.deleteProperty(scenes['bat-out'] ?? {}, 'asked'))).toEqual([
      'hole bat: nobody can be asked anything in "bat-out"',
      'hole bat: nobody ever says "home" when asked',
    ]);
    expect(looked(({ peeps }) => Reflect.deleteProperty(peeps, 'moth'))).toEqual([
      'hole moth: somebody may have it who lives there, and there is no such hole',
    ]);
    // Nobody is ever suspected of anything there.
    expect(looked(({ about }) => Reflect.deleteProperty(about.suspects, 'earwig'))).toEqual([
      'hole earwig: nobody is ever asked anything in there',
      'cases: shows the trace of "song", and there is no such thing',
    ]);
  });

  it('says what belongs to it once, and nothing that nobody has written', () => {
    const says = (line: string | undefined, which: 'yes' | 'no' = 'yes') =>
      looked(({ scenes }) => {
        const beats = scenes.ants?.asked?.[which] ?? [];
        const one = beats.find((beat) => beat.line === (which === 'yes' ? 'why' : 'heard'));
        Object.assign(one ?? {}, { line });
      });
    expect(says(undefined)).toEqual(['hole ants: "why" is not said once if it is a yes']);
    expect(says('sorry')).toEqual([
      'hole ants: "why" is not said once if it is a yes',
      'hole ants: "sorry" is not said once if it is a yes',
    ]);
    expect(says('song', 'no')).toEqual([
      'hole ants: "heard" is not said once if it is a no',
      'hole ants: nobody has written "song"',
    ]);
  });

  it('is not asked if there is no case', () => {
    const around = { ...art, ground: { inside: () => 5, high: () => 1 }, taken: () => undefined };
    expect(checkCases({}, { cases: island.cases, peeps: {} }, around)).toEqual(['shows traces, and there is no case']);
    expect(checkCases({ cases }, { peeps: {} }, around)).toEqual(['nobody sees anything of its cases']);
  });
});

describe('the island on which it happens', { timeout: 30_000 }, () => {
  const isle = (change: Change) =>
    check(treeless, packOf(changed('art/islands/treehouse.json', change, tree), { ships: true }));

  it('has room for every trace', () => {
    const moved = (at: Spot, turn = 0) => isle(({ cases }) => Object.assign(cases.spots.saw, { at, turn }));
    expect(moved([-9.1, 15.8])).toContain(
      'island treehouse: cases, spot "saw": lies where one has to be for "zipp at the end of zipline"',
    );
    expect(moved([-7.2, 10.4]).join('\n')).toContain('cases, spot "saw": lies in the middle of');
  });

  it('gets heavier with them by a share of its own', () => {
    expect(weightOfCase(island, art.things)).toBeLessThanOrEqual(MOST.traces);
    expect(isle(({ cases }) => Object.assign(cases, { signs: ['wanted', 'wanted', 'wanted'] }))).toContainEqual(
      expect.stringMatching(/has \d+ triangles lying about because of a case, and 8000 are enough$/),
    );
  });
});
