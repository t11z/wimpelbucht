/*
 * The Night, as she sleeps in her hollow by day: a soft animal as large as a hill, with a fur full of stars and a tail that
 * ends in the dawn. In the evening she gets up and turns to sky. Her stars are the last of her that one sees.
 *
 *   node packs/nightisle/workshop/night.mjs && npx biome check --write packs/nightisle
 */
import { CatmullRomCurve3, Vector3 } from 'three';
import { ball, dice, figure, group, joint, near, out } from './shapes.mjs';

const RAD = Math.PI / 180;
const V = (p) => new Vector3(...p);
const three = ({ x, y, z }) => [near(x), near(y), near(z)];

/* ------------------------------------------------------------------ her shape, as something one can throw stars at */

/** All balls that a hose consists of: { at, r }, from one end to the other. */
function balls({ path, r }) {
  const curve = new CatmullRomCurve3(path.map(V), false, 'centripetal');
  const many = 90;
  return Array.from({ length: many + 1 }, (_, n) => {
    const t = n / many;
    const k = t * (r.length - 1);
    const i = Math.min(r.length - 2, Math.floor(k));
    return { at: curve.getPointAt(t), r: r[i] + (r[i + 1] - r[i]) * (k - i) };
  });
}
/** How far a point is from something made of balls and eggs, below zero on the inside, and which way is out. */
const to = (shapes, p) => {
  let [far, out_] = [Number.POSITIVE_INFINITY, null];
  for (const { at, r } of shapes) {
    const way = p.clone().sub(at);
    if (typeof r === 'number') {
      const d = way.length() - r;
      if (d < far) [far, out_] = [d, way];
      continue;
    }
    // Close enough for an egg.
    const [a, b, c] = r;
    const k = Math.hypot(way.x / a, way.y / b, way.z / c);
    const slope = new Vector3(way.x / a ** 2, way.y / b ** 2, way.z / c ** 2);
    const d = (k * (k - 1)) / Math.max(1e-6, slope.length());
    if (d < far) [far, out_] = [d, slope];
  }
  return { far, out: out_.clone().normalize() };
};
/** Where a throw from one place in the direction of another one hits: { p, out }, or null. */
function hit(shapes, from, at) {
  const p = from.clone();
  const way = at.clone().sub(from).normalize();
  for (let n = 0; n < 200; n += 1) {
    const { far, out: up } = to(shapes, p);
    if (far < 0.002) return { p, out: up };
    p.addScaledVector(way, far * 0.9);
    if (p.distanceTo(from) > 40) return null;
  }
  return null;
}
/** How something flat has to be turned that looks to us, so that it looks along this direction. */
const front = ({ x, y, z }, spin = 0) => [
  near(Math.atan2(-y, z) / RAD, 1),
  near(Math.asin(Math.max(-1, Math.min(1, x))) / RAD, 1),
  spin,
];

/* ------------------------------------------------------------------ what she is made of */

const BACK = {
  path: [
    [3.1, 1.75, 2.0],
    [4.0, 2.1, -0.3],
    [2.3, 2.55, -2.5],
    [-0.7, 2.6, -2.9],
    [-3.3, 2.2, -1.6],
    [-3.7, 1.9, 0.7],
  ],
  r: [1.95, 2.55, 2.9, 2.95, 2.6, 2.05],
};
const BELLY = { at: [0.2, 1.6, -0.9], r: [4.3, 3.35, 3.7] };
const body = [...balls(BACK), { at: V(BELLY.at), r: BELLY.r }];
const HEAD = { at: [-1.75, 1.95, 2.75], r: [2.25, 1.9, 1.95], turn: 10 };

const star = (r, { p, out: up }) =>
  ball(near(r), 'star', three(p.clone().addScaledVector(up, -r * 0.25)), r > 0.05 ? 6 : r > 0.035 ? 5 : 4);
/** A star with four points, which lies flat on the fur. */
const spark = (r, { p, out: up }, spin = 0) => {
  const [a, b] = [near(r), near(r * 0.2)];
  return {
    shape: 'plate',
    path: `M0 ${a}L${b} ${b}L${a} 0L${b} ${-b}L0 ${-a}L${-b} ${-b}L${-a} 0L${-b} ${b}Z`,
    thick: near(r * 0.16),
    edge: 0,
    tone: 'star',
    at: three(p.clone().addScaledVector(up, 0.012)),
    turn: front(up, spin),
  };
};
/** A thin line over the fur, from star to star. */
const thread = (shapes, a, b) => {
  const middle = V(BELLY.at);
  const points = [0, 1 / 3, 2 / 3, 1].map((k) => {
    const p = a.p.clone().lerp(b.p, k);
    const from = p.clone().addScaledVector(p.clone().sub(middle).normalize(), 3);
    const on = hit(shapes, from, p) ?? { p, out: a.out };
    return three(on.p.clone().addScaledVector(on.out, 0.012));
  });
  return { shape: 'sweep', path: points, r: 0.013, fine: 4, rows: 3, open: true, tone: 'star-line' };
};

/**
 * What she wears on her back. Luna has names for all of them. at: where one looks to from the path, and so it lies there as
 * one sees it from there. stars: right and up from the middle of it. lines: which of them belong together.
 */
const EYE = V([1, 2.4, 13]);
const FIGURES = [
  // The Great Doughnut, without a hole if one asks Luna.
  {
    at: [1.3, 4.35, -1.6],
    size: 0.66,
    stars: Array.from({ length: 9 }, (_, n) => [
      Math.sin((n / 9) * 6.283) * (n % 3 ? 1 : 1.07),
      Math.cos((n / 9) * 6.283),
    ]),
    lines: Array.from({ length: 9 }, (_, n) => [n, (n + 1) % 9]),
  },
  // The Great Spoon, as on Luna's rug.
  {
    at: [4.1, 2.75, 1.3],
    size: 0.62,
    stars: [
      [-1.1, 0.35],
      [-0.95, -0.4],
      [-0.05, -0.45],
      [0.1, 0.3],
      [0.6, 0.55],
      [1.05, 0.62],
      [1.4, 0.3],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [3, 4],
      [4, 5],
      [5, 6],
    ],
  },
  // The Herring.
  {
    at: [-2.6, 4.35, -1.7],
    size: 0.72,
    stars: [
      [-1.1, -0.05],
      [-0.55, 0.32],
      [0.15, 0.28],
      [0.65, 0],
      [0.1, -0.34],
      [-0.6, -0.36],
      [1.08, 0.34],
      [1.12, -0.3],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 0],
      [3, 6],
      [6, 7],
      [7, 3],
    ],
  },
];
const taken = [];
const figures = FIGURES.flatMap(({ at, size, stars, lines }) => {
  const middle = hit(body, EYE, V(at));
  // Half of it lies on her as if it was drawn there, and half of it as one sees it from the path.
  const way = middle.out.clone().add(EYE.clone().sub(middle.p).normalize()).normalize();
  const right = new Vector3(0, 1, 0).cross(way).normalize();
  const up = way.clone().cross(right);
  const spots = stars.map(([x, y]) => {
    const goal = middle.p
      .clone()
      .addScaledVector(right, x * size)
      .addScaledVector(up, y * size);
    const spot = hit(body, goal.clone().addScaledVector(way, 5), goal);
    taken.push(spot.p);
    return spot;
  });
  return [
    ...spots.map((spot, n) => star(n % 3 ? 0.062 : 0.08, spot)),
    ...lines.map(([a, b]) => thread(body, spots[a], spots[b])),
  ];
});

const { roll, between } = dice(77);
const free = (p, room) => taken.every((one) => one.distanceTo(p) > room);
const MIDDLE = new Vector3(0, 1.4, -0.4);
/** Where one gets to her from this direction, seen from her middle. */
const from = (way) => hit(body, MIDDLE.clone().addScaledVector(way, 14), MIDDLE);
/** The Milky Way runs through these three, and all the way across her back. */
const [A, B, C] = [
  [5.6, 1.7, 1.2],
  [3.3, 4.2, -0.1],
  [0.1, 5.4, -2.3],
].map((p) => V(p).sub(MIDDLE));
const across = B.clone().sub(A).cross(C.clone().sub(A)).normalize();
const off = A.dot(across);
/** Somewhere on her. close: at most so far from the Milky Way, and rather closer than that. */
function strew(many, r, { close = 0, room = 0.2, sparks = false }) {
  const found = [];
  for (let tries = 0; found.length < many && tries < 20000; tries += 1) {
    const [turn, high] = [roll() * Math.PI * 2, Math.asin(-0.05 + 1.05 * roll())];
    const spot = from(new Vector3(Math.sin(turn) * Math.cos(high), Math.sin(high), Math.cos(turn) * Math.cos(high)));
    if (!spot || spot.p.y < 0.9) continue;
    if (close && Math.abs(spot.p.clone().sub(MIDDLE).dot(across) - off) > close * (0.3 + 0.7 * roll())) continue;
    if (!free(spot.p, room)) continue;
    taken.push(spot.p);
    found.push(sparks ? spark(between(...r), spot, Math.round(roll() * 40 - 20)) : star(between(...r), spot));
  }
  return found;
}
const sky = [
  ...strew(9, [0.17, 0.26], { room: 0.7, sparks: true }),
  ...strew(170, [0.02, 0.045], { close: 0.62, room: 0.1 }),
  ...strew(80, [0.032, 0.062], { room: 0.34 }),
];

/* ------------------------------------------------------------------ her face */

/** A place on her head: so many degrees to the right and up, and so far above the fur. */
const skin = (yaw, pitch, above = 0) => {
  const [a, b, c] = HEAD.r;
  const [u, v] = [yaw * RAD, pitch * RAD];
  const p = new Vector3(a * Math.sin(u) * Math.cos(v), b * Math.sin(v), c * Math.cos(u) * Math.cos(v));
  const up = new Vector3(p.x / a ** 2, p.y / b ** 2, p.z / c ** 2).normalize();
  return { p: p.addScaledVector(up, above), out: up };
};
const EYES = 0.45;
/** So much larger is a lid than one that is still smooth. */
const LID = 2.7;
const arc = (r, first, last, many = 7) =>
  Array.from({ length: many }, (_, n) => {
    const a = (first + ((last - first) * n) / (many - 1)) * RAD;
    return [near(r * Math.cos(a)), near(r * Math.sin(a)), 0];
  });
const eye = (side) => {
  const { p, out: up } = skin(side * 33, 8, -0.05);
  return group(
    three(p),
    [
      // Her fur is a little thicker around them.
      { shape: 'ring', r: EYES + 0.055, thick: 0.062, fine: 28, sides: 8, tone: 'night', at: [0, 0, 0.032] },
      // All of it moves when she looks somewhere, so there is nothing behind her lids while she sleeps.
      joint(
        side < 0 ? 'eye-left' : 'eye-right',
        [0, 0, 0.056],
        [
          ball([EYES + 0.06, EYES + 0.06, 0.055], 'moon-eye', [0, 0, -0.046], 26),
          ball([0.29, 0.32, 0.014], 'night-pupil', [0, 0, 0], 20),
          ball([0.085, 0.095, 0.008], 'spot', [0.1, 0.12, 0.013], 8),
          ball([0.045, 0.05, 0.006], 'spot', [-0.1, -0.11, 0.013], 6),
        ],
      ),
      group(
        [0, 0, 0.088],
        [{ shape: 'lid', r: near((EYES + 0.04) / LID), shut: 0.2, fine: 22, rows: 10, tone: 'night-lid' }],
        { scale: LID },
      ),
      {
        shape: 'sweep',
        path: arc(EYES + 0.035, 196, 344),
        r: [0.028, 0.05, 0.028],
        fine: 7,
        rows: 14,
        tone: 'star-line',
        at: [0, 0, 0.085],
      },
      // Three lashes on the outside.
      ...[0, 1, 2].map((n) => {
        const a = (side < 0 ? 206 + n * 19 : 334 - n * 19) * RAD;
        const [x, y] = [Math.cos(a), Math.sin(a)];
        return {
          shape: 'sweep',
          path: [
            [near(x * (EYES + 0.035)), near(y * (EYES + 0.035)), 0.085],
            [near(x * EYES * 1.42), near(y * EYES * 1.42), 0.03],
          ],
          r: [0.032, 0.016],
          fine: 6,
          rows: 2,
          tone: 'star-line',
        };
      }),
    ],
    { turn: front(up) },
  );
};
const ear = (side) =>
  joint(
    side < 0 ? 'ear-left' : 'ear-right',
    [near(side * 1.42), 1.3, -0.25],
    [
      ball([0.86, 0.92, 0.42], 'night', [near(side * 0.24), 0.52, 0], 26),
      ball([0.56, 0.6, 0.2], 'night-soft', [near(side * 0.24), 0.5, 0.29], 20),
    ],
    { turn: [-8, side * 16, side * -14] },
  );
const cheek = (side) => {
  const { p, out: up } = skin(side * 57, -17, -0.02);
  return { ...ball([0.36, 0.23, 0.05], 'night-blush', three(p), 16), turn: front(up) };
};
const freckles = [
  [-14, 47, 0.05],
  [6, 56, 0.035],
  [22, 44, 0.045],
  [-34, 40, 0.032],
  [40, 38, 0.034],
  [-68, 12, 0.045],
  [70, 18, 0.04],
  [-62, 32, 0.03],
  [62, 2, 0.028],
  [-3, 34, 0.03],
];
const face = [
  ball(HEAD.r, 'night', [0, 0, 0], 40),
  ear(-1),
  ear(1),
  eye(-1),
  eye(1),
  cheek(-1),
  cheek(1),
  // The evening star.
  spark(0.24, skin(2, 41), 0),
  ...freckles.map(([yaw, pitch, r]) => star(r, skin(yaw, pitch))),
  ball([1.02, 0.68, 0.72], 'night-soft', [0, -0.62, 1.42], 28),
  ball([0.3, 0.21, 0.2], 'night-nose', [0, -0.26, 2.06], 18),
  ball([0.09, 0.05, 0.04], 'spot', [-0.09, -0.16, 2.22], 6),
  joint(
    'mouth',
    [0, -0.72, 2.02],
    [
      ball([0.56, 0.42, 0.16], 'night-mouth', [0, 0, 0], 20),
      joint('tongue', [0, -0.2, -0.06], [ball([0.32, 0.17, 0.1], 'night-tongue', [0, 0, 0], 14)]),
    ],
    { turn: [12, 0, 0], scale: [0.62, 0.11, 1] },
  ),
];
const paw = ([x, z], turn) =>
  group(
    [x, 0.34, z],
    [
      ball([0.78, 0.52, 0.98], 'night', [0, 0, 0], 22),
      ...[-0.27, 0.27].map((u) => ({
        shape: 'sweep',
        path: [
          [u, 0.34, 0.74],
          [near(u * 1.08), 0.1, 0.95],
          [near(u * 1.04), -0.1, 0.97],
        ],
        r: 0.022,
        fine: 5,
        rows: 6,
        open: true,
        tone: 'night-line',
      })),
    ],
    { turn },
  );

/* ------------------------------------------------------------------ and her tail, which ends in the dawn */

const TAIL = {
  path: [
    [4.3, 1.25, 1.5],
    [5.0, 1.05, 3.2],
    [4.0, 0.95, 4.75],
    [2.6, 0.9, 5.45],
    [1.5, 0.96, 5.5],
    [0.75, 1.12, 5.2],
  ],
  r: [0.8, 0.95, 1.04, 1.04, 0.92, 0.42],
};
const root = TAIL.path[0];
const tail = {
  shape: 'sweep',
  path: TAIL.path.map((p) => p.map((v, n) => near(v - root[n]))),
  r: TAIL.r,
  fine: 32,
  rows: 34,
  tone: {
    along: 'x',
    tones: ['dawn', 'dawn-peach', 'dawn-rose', 'dawn-violet', 'night'],
    at: [1.05, 1.65, 2.3, 3.0].map((x) => near(x - root[0])),
  },
};

/* ------------------------------------------------------------------ all of her */

/** An eye that is shut, and a star with four points, on paper: there y runs down. */
const arched = (x, y) =>
  [-0.085, -0.045, 0, 0.045, 0.085].map((u) => [near(x + u), near(y + 0.05 * (1 - (u / 0.085) ** 2))]);
const four = (x, y, r) =>
  Array.from({ length: 8 }, (_, n) => {
    const far = n % 2 ? r * 0.3 : r;
    return [near(x + far * Math.sin((n * Math.PI) / 4)), near(y - far * Math.cos((n * Math.PI) / 4))];
  });

const around = balls(BACK).filter((_, n) => n % 9 === 0);
out('night', {
  parts: [
    joint(
      'all',
      [0, 0, 0],
      [
        joint(
          'back',
          [0, 0, 0],
          [
            { shape: 'sweep', path: BACK.path, r: BACK.r, fine: 54, rows: 42, tone: 'night' },
            ball(BELLY.r, 'night', BELLY.at, 44),
            ...figures,
            ...sky,
          ],
        ),
        joint('head', HEAD.at, face, { turn: [0, HEAD.turn, 0] }),
        // Far enough apart for somebody small who wants to get to her nose.
        paw([-3.35, 4.15], -16),
        paw([-0.2, 4.7], 14),
        joint('tail', root, [tail]),
      ],
    ),
  ],
  moves: [
    // Between the mushrooms, out over the sea, and there she is as wide as the sky.
    { joint: 'all', does: 'leave', slide: [0, 17, -42], swell: [2.9, 2.9, 2.9] },
    { joint: 'back', does: 'breathe', swell: [0.012, 0.04, 0.02] },
    { joint: 'head', does: 'breathe', slide: [0, 0.07, 0] },
    { joint: 'head', does: 'sneeze', turn: [-15, 0, 0] },
    { joint: 'mouth', does: 'speak', swell: [0.35, 3, 0] },
    { joint: 'tongue', does: 'speak', slide: [0, 0, 0.1] },
    { joint: 'ear-left', does: 'flick', turn: [0, 0, 16] },
    { joint: 'ear-right', does: 'flick', turn: [0, 0, -16] },
    { joint: 'eye-left', does: 'look', slide: [0.09, 0.08, 0] },
    { joint: 'eye-right', does: 'look', slide: [0.09, 0.08, 0] },
    { joint: 'tail', does: 'sway', turn: [0, 1.4, 0] },
  ],
  solid: {
    round: [
      ...around.map(({ at, r }) => ({
        x: near(at.x, 2),
        z: near(at.z, 2),
        r: near(r - 0.12, 2),
        high: near(at.y + r - 0.4, 2),
      })),
      { x: BELLY.at[0], z: BELLY.at[2], r: 2.7, high: 3.6 },
      { x: HEAD.at[0], z: HEAD.at[2], r: 2.1, high: 3.6 },
      ...[
        [-3.35, 4.15, 0.82],
        [-0.2, 4.7, 0.82],
        [4.7, 2.6, 1],
        [4.5, 4.1, 1.1],
        [3.1, 5.4, 1.15],
        [1.5, 5.7, 1.1],
      ].map(([x, z, r]) => ({ x, z, r, high: 1.6 })),
    ],
  },
});
console.log('stars', figures.length + sky.length);

/* ------------------------------------------------------------------ and how she looks on a map */

figure('night', {
  thing: 'night',
  head: [-1.7, 4.7, 3.2],
  face: [-1.4, 2.0, 4.6],
  pen: '#4348B8',
  sign: [
    { oval: [-0.29, -0.27, 0.15, 0.15], fill: '#4F55C4', line: '#2B2147', wide: 0.022 },
    { oval: [0.29, -0.27, 0.15, 0.15], fill: '#4F55C4', line: '#2B2147', wide: 0.022 },
    { oval: [-0.285, -0.255, 0.08, 0.08], fill: '#8286EA' },
    { oval: [0.285, -0.255, 0.08, 0.08], fill: '#8286EA' },
    { oval: [0, 0.04, 0.44, 0.36], fill: '#4F55C4', line: '#2B2147', wide: 0.022 },
    { oval: [0, 0.22, 0.2, 0.12], fill: '#8286EA' },
    { stroke: arched(-0.2, 0.03), line: '#E6E9FF', wide: 0.035 },
    { stroke: arched(0.2, 0.03), line: '#E6E9FF', wide: 0.035 },
    { oval: [0, 0.15, 0.06, 0.042], fill: '#FFA6CB' },
    {
      stroke: [
        [-0.05, 0.25],
        [0, 0.265],
        [0.05, 0.25],
      ],
      line: '#241E66',
      wide: 0.02,
    },
    { area: four(0, -0.15, 0.085), fill: '#FFF7CE' },
    { oval: [-0.17, -0.17, 0.018, 0.018], fill: '#FFF7CE' },
    { oval: [0.19, -0.13, 0.022, 0.022], fill: '#FFF7CE' },
  ],
});
