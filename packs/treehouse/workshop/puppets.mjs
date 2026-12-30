/*
 * What the plays behind the knotholes are made of: rooms, faces, furniture, and how somebody goes somewhere. A scene is
 * counted from the middle of its hole, which has the radius 1, so everything has a z below zero.
 */
import { ball, group, joint, limb, near, PLANKS, slab } from './shapes.mjs';

export const RAD = Math.PI / 180;
/** The floor is so far below the middle of the hole. */
export const FLOOR = -1.02;

export const hose = (path, r, tone, more = {}) => ({
  shape: 'sweep',
  path: path.map((p) => p.map((v) => near(v))),
  r,
  fine: 14,
  rows: 18,
  tone,
  ...more,
});
export const turned = (profile, tone, at = [0, 0, 0], more = {}) => ({
  shape: 'turned',
  profile: profile.map(([r, y]) => [near(r), near(y)]),
  fine: 28,
  tone,
  at,
  ...more,
});
export const ring = (r, thick, tone, at, more = {}) => ({
  shape: 'ring',
  r,
  thick,
  fine: 28,
  sides: 8,
  tone,
  at,
  ...more,
});
export const plate = (path, thick, tone, at, more = {}) => ({ shape: 'plate', path, thick, tone, at, ...more });
export const board = (size, tone, at, more = {}) =>
  slab(size, tone, at, { round: 0.02, edge: 0.012, fine: 2, bevel: 2, ...more });
/** Something flat that lies on a surface which looks to the front. */
export const spot = (r, tone, at, fine = 16) => ball(Array.isArray(r) ? r : [r, r, 0.012], tone, at, fine);

/* ------------------------------------------------------------------ rooms in the wood */

/** Boards that run from the front to the back, y: where one stands on them. */
export const boards = (tone, { wide = 2.5, deep = 3.6, y = FLOOR, up = 1 } = {}) => {
  const many = 9;
  const each = (wide * 2) / many;
  return Array.from({ length: many }, (_, n) => {
    const x = near((n + 0.5) * each - wide);
    const long = Math.max(0.8, (deep - 0.35) * Math.sqrt(Math.max(0.1, 1 - (x / (wide * 1.05)) ** 2)));
    const own = Array.isArray(tone) ? tone[(n * 2) % tone.length] : tone;
    return board([near(each - 0.02), 0.12, near(long)], own, [x, near(y - 0.06 * up), near(-0.32 - long / 2)], {
      round: 0.01,
    });
  });
};
/** A hollow in the wood that one looks into from the front. */
export const hollow = (wall, { floor = PLANKS, wide = 2.5, deep = 3.6 } = {}) => [
  turned(
    [
      // Its outside, which nobody ever sees.
      [0, -deep - 0.1],
      [wide * 1.04, -deep - 0.1],
      [wide * 1.04, -0.3],
      [wide * 0.96, -0.3],
      [wide, -deep * 0.35],
      [wide * 0.94, -deep * 0.65],
      [wide * 0.72, -deep * 0.88],
      [wide * 0.36, -deep * 0.98],
      [0, -deep],
    ],
    wall,
    [0, 0.25, 0],
    { turn: [90, 0, 0], fine: 40, scale: [1, 1, 0.92] },
  ),
  ...(floor ? boards(floor, { wide, deep }) : []),
];

/* ------------------------------------------------------------------ faces */

/** An eye that looks at whoever looks in, and blinks. One sees it in the dark as well. */
export const eye = (id, [x, y, z], r, skin, shut = 0.16) => [
  ball([r, r, near(r * 0.5)], 'eye', [x, y, z], 20),
  joint(
    id,
    [x, y, near(z + r * 0.42)],
    [
      ball([near(r * 0.56), near(r * 0.62), near(r * 0.2)], 'ink', [0, 0, 0], 16),
      ball(near(r * 0.17), 'spark', [near(-r * 0.2), near(r * 0.24), near(r * 0.14)], 8),
    ],
  ),
  { shape: 'lid', r: near(r * 1.12), shut, fine: 20, rows: 10, tone: skin, at: [x, y, near(z + r * 0.66)] },
];
/** Two of them, so far apart, and what makes them look around. */
export const eyes = ([x, y, z], apart, r, skin, { shut, name = 'eye' } = {}) => [
  ...eye(`${name}-a`, [near(x - apart / 2), y, z], r, skin, shut),
  ...eye(`${name}-b`, [near(x + apart / 2), y, z], r, skin, shut),
];
export const looks = (r, name = 'eye') =>
  ['a', 'b'].map((one) => ({ joint: `${name}-${one}`, does: 'look', slide: [near(r * 0.34), near(r * 0.24), 0] }));
/**
 * A mouth that smiles: what one sees of it is what the upper lip leaves free, and that goes up when somebody talks.
 * tilt: so many degrees the face leans back there. teeth: how far to the side each of them is.
 */
export const mouth = (at, [wide, high], skin, { tilt = 0, teeth = [], long = 0.55 } = {}) =>
  group(
    at,
    [
      ball([wide, high, 0.03], 'gape', [0, 0, 0], 22),
      ball([near(wide * 0.5), near(high * 0.4), 0.02], 'blush', [0, near(-high * 0.55), 0.018], 14),
      ...teeth.map((x) =>
        slab([near(wide * 0.3), near(high * long), 0.02], 'white', [x, near(high * 0.24), 0.026], {
          round: 0.006,
          edge: 0.004,
        }),
      ),
      joint(
        'lip',
        [0, near(high * 0.78), 0.016],
        [ball([near(wide * 1.2), near(high * 1.02), 0.034], skin, [0, 0, 0], 22)],
      ),
    ],
    { turn: [-tilt, 0, 0] },
  );
export const speaks = (high) => ({ joint: 'lip', does: 'speak', slide: [0, near(high * 0.75), 0] });
/** Both cheeks. */
export const cheeks = ([x, y, z], apart, r, tone = 'blush') =>
  [-1, 1].map((s) => ball([r, near(r * 0.66), near(r * 0.5)], tone, [near(x + (s * apart) / 2), y, z], 12));

/* ------------------------------------------------------------------ how somebody gets somewhere */

/** One stretch of a way: from one second to another, where to, and how. */
export const key = (from, to, more) => ({ when: [near(from, 2), near(to, 2)], ...more });
/** To and back again, for ever. */
export const beats = (seconds, more, back = { at: [0, 0, 0], turn: [0, 0, 0] }) => {
  const own = Object.fromEntries(Object.keys(more).flatMap((name) => (name in back ? [[name, back[name]]] : [])));
  return { every: seconds, keys: [key(0, seconds / 2, more), key(seconds / 2, seconds, own)] };
};
/** Not there, from the beginning of a beat on. who: null is whatever stands there. */
export const gone = (who, ...joints) =>
  joints.map((joint) => ({ ...(who ? { who } : {}), joint, keys: [{ when: [0, 0], size: 0.01 }] }));
/** What has gone from the island turns up, so many seconds after somebody has been asked for it. */
export const shows = (t) => ({ who: 'gone', keys: [key(t, t + 0.35, { size: 1, how: 'pop' })] });
/** And it trembles, as if it were being talked about. */
export const trembles = (seconds = 1.2, turn = 5) => ({
  who: 'gone',
  ...beats(seconds, { turn: [0, 0, turn] }, { turn: [0, 0, -turn] }),
});
/** Somebody shakes their head, whatever they call it: a joint, or all of them. */
export const shakes = (who, joint, turn = 16) => ({
  who,
  ...(joint ? { joint } : {}),
  keys: [turn, -turn, turn * 0.7, 0].map((y, n) => key(0.1 + n * 0.22, 0.32 + n * 0.22, { turn: [0, near(y), 0] })),
});
export const sound = (make, ...times) => (times.length ? times : [0]).map((t) => ({ t, make }));

/* ------------------------------------------------------------------ furniture */

export const chair = (tone = 'cut') => [
  board([0.44, 0.05, 0.42], tone, [0, 0.42, 0]),
  ...[-0.18, 0.18].flatMap((x) => [
    limb([x, 0.02, 0.17], [x, 0.4, 0.17], [0.03, 0.03], tone, 8),
    limb([x, 0.02, -0.17], [x, 0.96, -0.2], [0.03, 0.03], tone, 8),
  ]),
  board([0.42, 0.14, 0.04], tone, [0, 0.87, -0.192]),
  board([0.4, 0.09, 0.04], tone, [0, 0.65, -0.185]),
];
export const table = (tone = 'plank-warm', r = 0.54) => [
  turned(
    [
      [0, 0.6],
      [r - 0.02, 0.6],
      [r, 0.64],
      [r - 0.02, 0.68],
      [0, 0.68],
    ],
    tone,
  ),
  turned(
    [
      [r * 0.48, 0],
      [r * 0.42, 0.05],
      [0.06, 0.1],
      [0.06, 0.6],
    ],
    tone,
    [0, 0, 0],
    { fine: 18 },
  ),
];
/** A picture on the wall. */
export const picture = (at, [wide, high], frame, inside, parts = [], more = {}) =>
  group(
    at,
    [
      board([wide, high, 0.05], frame, [0, 0, 0]),
      board([near(wide - 0.1), near(high - 0.1), 0.02], inside, [0, 0, 0.022]),
      ...parts,
    ],
    more,
  );
/** An oval rug. */
export const rug = ([x, y, z], [wide, deep], tone, inner) => [
  { shape: 'patch', r: [wide, deep], tone, at: [x, near(y + 0.012), z] },
  { shape: 'patch', r: [near(wide * 0.8), near(deep * 0.76)], tone: inner, at: [x, near(y + 0.02), z] },
];
export { ball, group, joint, limb, near, PLANKS, slab };
