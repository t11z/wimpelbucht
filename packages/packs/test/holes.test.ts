import { describe, expect, it } from 'vitest';
import { footingOf } from '../src/ground.ts';
import { checkPeeps, checkScene, lookingIn } from '../src/holes.ts';
import { check, open } from '../src/index.ts';
import { type SceneArt, sceneArtSchema } from '../src/peep.ts';
import { beforeHole, dayOf, holeAt, isOn, type Key, longOf, poseAt, REST } from '../src/scene.ts';
import { base, type Change, changed, files, packOf } from './sample.ts';

const { art, content } = packOf();
const [ISLE, MOSS, ASLEEP] = ['sample.isle', 'sample.moss', 'sample.asleep'];
const island = art.islands[ISLE] as (typeof art.islands)[string];
const about = content.islands[ISLE] as (typeof content.islands)[string];
const ground = footingOf(island.ground);

/** What is wrong with a scene of the sample as soon as this is changed in it. */
function played(id: string, change: Change = () => {}): string[] {
  const scene = structuredClone(art.scenes[id]);
  change(scene);
  return checkScene(sceneArtSchema.parse(scene) as SceneArt);
}
/** What is wrong with the hole as soon as this is changed: { peep, said, thing } can be written to. */
function looked(change: Change = () => {}): string[] {
  const all = structuredClone({ island, about, things: art.things });
  change({
    peeps: all.island.peeps,
    peep: all.island.peeps.moss,
    texts: all.about.texts.de.peeps,
    said: all.about.texts.de.peeps.moss,
    hole: all.things.knothole?.hole,
  });
  return checkPeeps(all.about, all.island, { things: all.things, scenes: art.scenes }, ground);
}
const pack = (path: string, change: Change) => check(base, packOf(changed(path, change)));

describe('a scene goes on by the second', () => {
  const key = (one: Partial<Key>): Key => ({ when: [0, 1], how: 'even', ...one });

  it('takes everybody from where they are to where they are sent, and leaves them there', () => {
    const keys = [key({ at: [2, 0, 0], over: 1 }), key({ when: [2, 4], at: [2, 4, 0], turn: [0, 90, 0], size: 3 })];
    expect(poseAt(REST, keys, 0).at).toEqual([0, 0, 0]);
    expect(poseAt(REST, keys, 0.5).at).toEqual([1, 1, 0]);
    expect(poseAt(REST, keys, 1.5)).toEqual({ at: [2, 0, 0], turn: [0, 0, 0], size: 1 });
    expect(poseAt(REST, keys, 3)).toEqual({ at: [2, 2, 0], turn: [0, 45, 0], size: 2 });
    expect(poseAt(REST, keys, 99)).toEqual({ at: [2, 4, 0], turn: [0, 90, 0], size: 3 });
  });

  it('goes on from the middle of a way if somebody is sent somewhere else', () => {
    const keys = [key({ when: [0, 2], at: [4, 0, 0] }), key({ when: [1, 2], at: [2, 6, 0] })];
    expect(poseAt(REST, keys, 1).at).toEqual([2, 0, 0]);
    expect(poseAt(REST, keys, 2).at).toEqual([2, 6, 0]);
  });

  it('lasts until everything has happened that one waits for', () => {
    expect(longOf({ does: [{ keys: [key({ when: [1, 3] })] }, { t: 4 }], sounds: [{ t: 2 }] })).toBe(4);
    // Whatever goes on and on has to happen once.
    expect(longOf({ long: 1, does: [{ keys: [key({ when: [1, 3] })], every: 5 }], sounds: [] })).toBe(5);
    expect(longOf({ long: 1, does: [], sounds: [] })).toBe(1);
  });

  it('is a matter of the time, of the day, and of what one has seen', () => {
    const scenes = [
      { name: 'night', when: { phases: ['night'] as ['night'] } },
      { name: 'late', when: { days: { every: 10, from: 7, to: 8 } } },
      { name: 'end', when: { seen: true as const } },
      { name: 'ever' },
    ];
    const on = (more = {}) => isOn(scenes, { phase: 'day', day: 1, seen: false, ...more }).name;
    expect(on()).toBe('ever');
    expect(on({ phase: 'night', seen: true })).toBe('night');
    expect([7, 8, 9, 10, 18].map((day) => on({ day }))).toEqual(['ever', 'late', 'late', 'ever', 'late']);
    expect(on({ seen: true })).toBe('end');
    expect([1, 10, 11, 12].map((day) => dayOf(day, 10))).toEqual([0, 9, 0, 1]);
  });
});

describe('a hole that one can look into', () => {
  it('is fine in the sample, and one stands in front of it', () => {
    expect(looked()).toEqual([]);
    expect(played(MOSS)).toEqual([]);
    expect(played(ASLEEP)).toEqual([]);
    const turned = { at: [1, 2, 3] as [number, number, number], turn: 90 };
    const hole = { at: [0, 0.1, 0.5] as [number, number, number], r: 0.2 };
    expect(holeAt(turned, hole).map((v) => Number(v.toFixed(6)))).toEqual([1.5, 2.1, 3]);
    const [x, z] = beforeHole(turned, hole);
    expect([x, z].map((v) => Number(v.toFixed(2)))).toEqual([2.12, 3]);
    expect(lookingIn(island, art.things)).toEqual([['hole moss', [0.4, expect.closeTo(-5.81)]]]);
  });

  it('is as high as whoever looks in', () => {
    const at =
      (n: number, by: number): Change =>
      ({ peep }) => {
        peep.at[n] += by;
      };
    expect(looked(at(1, 0.6))).toEqual([
      'hole moss: is 1.59 m above the ground, and one looks in between 0.7 and 1.3 m',
    ]);
    expect(looked(at(1, -0.6))).toEqual([
      'hole moss: is 0.39 m above the ground, and one looks in between 0.7 and 1.3 m',
    ]);
    expect(looked(at(2, -8))).toEqual(['hole moss: there is no ground to stand on in front of it']);
  });

  it('has a name, and everything is written that is said in there', () => {
    expect(looked(({ said }) => Reflect.deleteProperty(said.lines, 'grows'))).toEqual([
      'hole moss: nobody has written "grows"',
    ]);
    expect(looked(({ said }) => Object.assign(said.lines, { more: 'Mehr Moos.', most: 'Noch mehr.' }))).toEqual([
      'hole moss: nobody ever says "more", "most"',
    ]);
    expect(looked(({ texts }) => Reflect.deleteProperty(texts, 'moss'))).toEqual([
      'hole moss: nobody knows who lives in there',
    ]);
    expect(looked(({ peeps }) => Reflect.deleteProperty(peeps, 'moss'))).toEqual([
      'says what is in "moss", and one cannot look in there',
    ]);
    expect(looked(({ hole }) => Reflect.deleteProperty(hole, 'name'))).toEqual([
      'hole moss: its sheet hangs crooked, and "knothole" has none',
    ]);
  });

  it('says so when there is something new in it', () => {
    const last: Change = ({ peep }) => Object.assign(peep.scenes[0], { when: { seen: true } });
    const news: Change = ({ said }) => Object.assign(said, { news: 'Da ist jetzt jemand.' });
    const own: Change = ({ peep }) => Object.assign(peep.scenes[0], { own: true });
    expect(looked(last)).toEqual([expect.stringContaining('no "news" say so')]);
    expect(looked(news)).toEqual([expect.stringContaining('nothing in there waits')]);
    expect(looked((all) => [last, news, own].map((change) => change(all)))).toEqual([]);
    expect(looked(own)).toEqual([expect.stringContaining('has to wait until all others have been seen')]);
  });

  it('is on something that is there, and one gets there', { timeout: 30_000 }, () => {
    const far = pack('art/islands/isle.json', ({ peeps }) => Object.assign(peeps.moss, { at: [0.4, 1.45, -6.6] }));
    expect(far).toEqual(['island sample.isle: "knothole" hangs in the air']);
    const behind = pack('art/islands/isle.json', ({ peeps }) => Object.assign(peeps.moss, { at: [-5.5, 1.45, -7.4] }));
    expect(behind).toContain('island sample.isle: nobody gets to "hole moss" on foot');
    const gone = pack('art/islands/isle.json', ({ peeps }) => Object.assign(peeps.moss, { thing: 'coils' }));
    expect(gone).toContain('island sample.isle: hole moss: there is no hole in "coils"');
    expect(gone).toContain('art/things: nobody knows what "knothole" is a picture of');
    // What only stands around is not looked into, however good the hole is.
    expect(pack('art/things/chair.json', (one) => Object.assign(one, { hole: { at: [0, 1, 0], r: 0.2 } }))).toEqual([
      'thing chair: has a hole, and nobody can look into it there',
    ]);
  });
});

describe('what goes on in there', () => {
  const beat =
    (n: number, more: object): Change =>
    ({ beats }) =>
      Object.assign(beats[n], more);
  const does =
    (...all: object[]): Change =>
    ({ beats }) =>
      beats[0].does.push(...all);

  it('is done by somebody who is there and can do that', () => {
    expect(played(MOSS, does({ who: 'nobody', feels: 'happy' }))).toEqual(['beat 1: there is no "nobody"']);
    expect(played(MOSS, does({ who: 'moss', joint: 'tail', keys: [{ when: [0, 1], size: 2 }] }))).toEqual([
      'beat 1: "moss" has no joint "tail"',
    ]);
    expect(played(MOSS, does({ who: 'moss', act: 'wave' }))).toEqual([
      'beat 1: "moss" cannot "wave", only whoever looks in can do that',
    ]);
    expect(played(MOSS, does({ who: 'moss', shines: true }))).toEqual(['beat 1: "moss" has no lamp']);
    expect(played(MOSS, does({ asleep: true }, { looks: [0, 0, 0] }, { feels: 'happy' }))).toEqual([
      'beat 1: what stands there has no lids to shut',
      'beat 1: what stands there has no eyes that could look somewhere',
      'beat 1: what stands there is happy, and nothing of it shows that',
    ]);
    // Whoever looks in is a figure of the game, and has all that.
    const you: Change = ({ cast, beats }) => {
      cast.you = { you: true, at: [0, -0.9, -1], size: 0.3 };
      beats[0].does.push({ who: 'you', act: 'wave' }, { who: 'you', feels: 'happy' });
    };
    expect(played(MOSS, you)).toEqual([]);
  });

  it('has only one goal at a time for everybody', () => {
    const away = { who: 'moss', keys: [{ when: [0, 1], at: [1, 0, 0] }] };
    expect(played(MOSS, does(away))).toEqual([
      'beat 1: "moss" is sent somewhere twice, and only goes there the last time',
    ]);
    // One of its joints is something else.
    expect(played(MOSS, does({ ...away, joint: 'left' }))).toEqual([]);
    expect(played(ASLEEP, ({ beats }) => Object.assign(beats[0].does[0], { every: 2 }))).toEqual([
      'beat 1: "moss" begins anew after 2 seconds, and needs 3',
    ]);
  });

  it('shows whoever speaks', () => {
    const gone = (more: object): Change => beat(0, { does: [{ who: 'moss', keys: [{ when: [0, 1], ...more }] }] });
    // It comes back before it speaks.
    expect(played(MOSS, gone({ at: [3, 0, 0] }))).toEqual([]);
    // What has become of somebody in one beat is still so in the next.
    expect(
      played(MOSS, (scene) => {
        gone({ at: [3, 0, 0] })(scene);
        beat(1, { does: [] })(scene);
      }),
    ).toEqual(['beat 2: "moss" speaks, and is not to be seen at [3, -0.42, -1.7]']);
    expect(
      played(MOSS, (scene) => {
        gone({ size: 0.02 })(scene);
        beat(1, { does: [] })(scene);
      }),
    ).toEqual([expect.stringContaining('is not to be seen')]);
  });

  it('gives a voice to whoever speaks, and to nobody else', () => {
    expect(played(MOSS, ({ cast }) => Reflect.deleteProperty(cast.moss, 'voice'))).toEqual([
      'beat 2: "moss" has no voice',
      '"moss" opens a mouth, and has no voice',
    ]);
    expect(played(MOSS, ({ beats }) => Reflect.deleteProperty(beats[1], 'by'))).toEqual([
      '"moss" has a voice, and never says a word',
    ]);
    expect(played(MOSS, ({ beats }) => Reflect.deleteProperty(beats[1], 'line'))).toEqual([
      'beat 2: "moss" speaks, and says nothing',
    ]);
    expect(played(MOSS, beat(1, { by: 'nobody' }))).toContain('beat 2: there is no "nobody"');
  });

  it('has a tune if somebody sings', () => {
    const tune = [
      [67, 1],
      [64, 2],
    ];
    const sings: Change = ({ beats }) => beats[0].sounds.push({ make: 'tune' });
    expect(played(MOSS, sings)).toEqual(['somebody sings, and there is no tune']);
    expect(played(MOSS, (scene) => Object.assign(scene, { tune }))).toEqual(['has a tune that nobody sings']);
    expect(
      played(MOSS, (scene) => {
        sings(scene);
        Object.assign(scene, { tune, catching: true });
      }),
    ).toEqual([]);
  });

  it('is drawn with what the game knows in there, and not with too much', { timeout: 30_000 }, () => {
    expect(
      pack('art/scenes/moss.json', ({ cast, set }) => {
        cast.moss.moves.push({ joint: 'lip', does: 'swing', turn: [9, 0, 0] });
        cast.moss.parts[0].matter = 'leaf';
        set.walls.push({ shape: 'joint', id: 'door', parts: [{ shape: 'ball', r: 1, tone: 'wood' }] });
      }),
    ).toEqual([
      'scene sample.moss, walls: has a joint, and nothing of it ever moves there',
      'scene sample.moss, "moss": is made of "leaf", and neither the wind nor the year gets there',
      'scene sample.moss, "moss": "lip" waits for "swing", and that never happens there',
    ]);
    expect(
      pack('art/scenes/moss.json', ({ set }) => {
        for (let n = 0; n < 8; n += 1)
          set.parts.push({ shape: 'ball', r: 0.2, fine: 64, at: [0, 0, -n], tone: 'moss' });
      }),
    ).toEqual([expect.stringMatching(/^scene sample\.moss: has \d+ triangles, and 40000 are enough$/)]);
  });

  it('has its name, and somebody can look at it', { timeout: 30_000 }, () => {
    const { problems } = open(changed('art/scenes/more.json', () => {}));
    expect(problems).not.toEqual([]);
    const twice = { ...files, 'art/scenes/more.json': files['art/scenes/moss.json'] as string };
    expect(check(base, packOf(twice))).toEqual(['art/scenes: nobody knows what "sample.more" is a picture of']);
    const lost = pack('art/islands/isle.json', ({ peeps }) => peeps.moss.scenes.shift());
    expect(lost).toEqual([
      'art/scenes: nobody knows what "sample.asleep" is a picture of',
      'island sample.isle: hole moss: nobody ever says "snores", "asleep"',
    ]);
  });
});

describe('somebody who is asked', () => {
  const shows = (more: object) => [
    { line: 'yes', by: 'moss', does: [{ who: 'gone', keys: [{ when: [0, 1], ...more }] }] },
  ];
  const asked = (more: object = {}) => ({
    gone: { at: [1.1, -0.9, -1.6], size: 0.6 },
    yes: [{ line: 'asks' }, ...shows({ size: 1 }), { line: 'why', by: 'moss' }, { line: 'sorry' }],
    no: [{ line: 'asks' }, { line: 'no', by: 'moss' }, { line: 'heard' }],
    ...more,
  });
  const asks = (more?: object) => played(MOSS, (scene) => Object.assign(scene, { asked: asked(more) }));

  it('answers in the same room, and may show what they have', () => {
    expect(asks()).toEqual([]);
    expect(asks({ yes: shows({ size: 1.1 }) })).toEqual([]);
    expect(asks({ yes: shows({ over: 0.2 }) })).toEqual(['nobody ever shows what has gone']);
    // Whoever has not got it has nothing to show.
    expect(asks({ no: shows({ over: 0.2 }) })).toEqual(['when asked, no 1: there is no "gone"']);
    expect(asks({ does: [{ who: 'gone', keys: [{ when: [0, 0], size: 0.1 }] }] })).toEqual([
      'when asked: there is no "gone"',
    ]);
  });

  it('is there to answer, and what has gone is there to be seen', () => {
    expect(asks({ does: [{ who: 'moss', keys: [{ when: [0, 0], at: [4, 0, 0] }] }] })).toEqual([
      'when asked, no 2: "moss" speaks, and is not to be seen at [4, -0.42, -1.7]',
      'when asked, yes 2: "moss" speaks, and is not to be seen at [4, -0.42, -1.7]',
      'when asked, yes 3: "moss" speaks, and is not to be seen at [4, -0.42, -1.7]',
    ]);
    expect(asks({ gone: { at: [2.2, -0.9, -1.6], size: 0.6 } })).toEqual([
      'what has gone is not to be seen at [2.2, -0.9, -1.6]',
    ]);
  });

  it('may have it with them, wherever they are today', () => {
    const [on, size] = ['moss', 0.6];
    expect(asks({ gone: { on, at: [0.8, -0.4, 0], size } })).toEqual([]);
    expect(asks({ gone: { on: 'nobody', at: [0.8, -0.4, 0], size } })).toEqual([
      'what has gone is with "nobody", who is not there',
    ]);
    const walks = (far: number) =>
      played(MOSS, (scene) => {
        const days = { every: 9, keys: [{ when: [0, 8], at: [far, 0, 0], how: 'even' }] };
        Object.assign(scene.cast.moss as object, { days });
        Object.assign(scene, { asked: asked({ gone: { on, at: [0.8, -0.4, 0], size } }) });
      });
    expect(walks(1)).toEqual([]);
    expect(walks(2)).toEqual(['what has gone is not to be seen at [2.8, -0.82, -1.7]']);
  });

  it('is not called like what has gone', () => {
    const scene = structuredClone(art.scenes[MOSS]) as SceneArt;
    const twice = { ...scene, cast: { ...scene.cast, gone: scene.cast.moss } };
    expect(sceneArtSchema.safeParse(twice).error?.issues.map(({ message }) => message)).toEqual([
      'cannot have anybody in it who is called "gone"',
    ]);
  });
});

describe('a light in the hand', () => {
  it('has a flame', { timeout: 30_000 }, () => {
    const use = (more: object) => pack('art/goods/rope.json', (one) => Object.assign(one, more));
    expect(use({ use: 'shine' })).toEqual(['good sample.rope: can be lit, and has no lamp']);
    expect(use({ lamps: [{ at: [0, 0.1, 0], r: 4 }] })).toEqual([
      'good sample.rope: has a lamp, and nobody can light it',
    ]);
  });
});
