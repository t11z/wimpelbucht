/*
 * The chart on paper. It is one large picture, painted tile by tile as soon as somebody looks at it, and both
 * the big chart and the small one on the compass show it. All drawing happens in metres.
 */
import { HOME } from '../game/mine.js';
import { fromShore, HOMES, ISLAND, PATHS, PLACES, PLOTS } from '../land.js';
import { SITES } from './chart.js';
import { EMBLEMS } from './signs.js';

/** Pixels for a metre of the painted picture, and metres on one side of a tile. The world is as many tiles wide as it is. */
const PPM = 3;
const TILE = 240;
/** How much paper there is around the sea, in metres. */
export const MARGIN = 17;
const TAU = Math.PI * 2;
export const INK = '#2F3878';
export const PAPER = '#FBF0D9';
export const hash = (a, b, c = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/* ------------------------------------------------------------------ small drawings, in metres around 0,0 */

export function shape(ctx, points, fill, stroke = null, width = 0.7) {
  ctx.beginPath();
  points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (!stroke) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}
export function disc(ctx, x, y, rx, ry, fill, stroke = null, width = 0.7) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (!stroke) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}
export function line(ctx, points, stroke, width) {
  ctx.beginPath();
  points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}
export function tree(ctx, x, y, s = 1) {
  line(
    ctx,
    [
      [x, y + 1.2 * s],
      [x, y + 2.8 * s],
    ],
    '#8A5633',
    0.9 * s,
  );
  disc(ctx, x, y, 2.3 * s, 2.2 * s, '#5DBB78', '#2F7F5A', 0.45);
  disc(ctx, x - 0.6 * s, y - 0.6 * s, 1.1 * s, 0.9 * s, '#86D69B');
}
export function fir(ctx, x, y, s = 1) {
  line(
    ctx,
    [
      [x, y + 1.6 * s],
      [x, y + 2.8 * s],
    ],
    '#8A5633',
    0.8 * s,
  );
  shape(
    ctx,
    [
      [x - 2.1 * s, y + 1.8 * s],
      [x, y - 3.4 * s],
      [x + 2.1 * s, y + 1.8 * s],
    ],
    '#3D9467',
    '#24674F',
    0.4,
  );
}
export function house(ctx, x, y, wall, roof, s = 1) {
  shape(
    ctx,
    [
      [x - 2.6 * s, y + 2.6 * s],
      [x - 2.6 * s, y - 0.8 * s],
      [x + 2.6 * s, y - 0.8 * s],
      [x + 2.6 * s, y + 2.6 * s],
    ],
    wall,
    INK,
    0.5,
  );
  shape(
    ctx,
    [
      [x - 3.5 * s, y - 0.6 * s],
      [x, y - 4.2 * s],
      [x + 3.5 * s, y - 0.6 * s],
    ],
    roof,
    INK,
    0.5,
  );
  shape(
    ctx,
    [
      [x - 0.7 * s, y + 2.5 * s],
      [x - 0.7 * s, y + 0.4 * s],
      [x + 0.7 * s, y + 0.4 * s],
      [x + 0.7 * s, y + 2.5 * s],
    ],
    INK,
  );
}
export function lighthouse(ctx, x, y, s = 1) {
  const w = (k) => (2.5 - 1.1 * k) * s;
  for (let i = 0; i < 5; i += 1) {
    const [a, b] = [i / 5, (i + 1) / 5];
    shape(
      ctx,
      [
        [x - w(a), y - a * 11 * s],
        [x - w(b), y - b * 11 * s],
        [x + w(b), y - b * 11 * s],
        [x + w(a), y - a * 11 * s],
      ],
      i % 2 ? '#FFF8EC' : '#E0527B',
    );
  }
  ctx.beginPath();
  ctx.moveTo(x - w(0), y);
  ctx.lineTo(x - w(1), y - 11 * s);
  ctx.lineTo(x + w(1), y - 11 * s);
  ctx.lineTo(x + w(0), y);
  ctx.closePath();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.6;
  ctx.stroke();
  shape(
    ctx,
    [
      [x - 1.5 * s, y - 11 * s],
      [x - 1.5 * s, y - 13.2 * s],
      [x + 1.5 * s, y - 13.2 * s],
      [x + 1.5 * s, y - 11 * s],
    ],
    '#FFD24A',
    INK,
    0.5,
  );
  shape(
    ctx,
    [
      [x - 2 * s, y - 13 * s],
      [x, y - 15.6 * s],
      [x + 2 * s, y - 13 * s],
    ],
    '#C63E68',
    INK,
    0.5,
  );
}
function palm(ctx, x, y) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 0.4, y - 4, x + 1.8, y - 6.4);
  ctx.strokeStyle = '#8A5633';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  for (const [dx, dy] of [
    [-3.4, 0.4],
    [-2.2, -2],
    [0.6, -2.6],
    [2.9, -1],
    [3, 1.4],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x + 1.8, y - 6.4);
    ctx.quadraticCurveTo(x + 1.8 + dx * 0.6, y - 7.6 + dy * 0.4, x + 1.8 + dx, y - 6.4 + dy);
    ctx.strokeStyle = '#3D9467';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
}
const ROCK = ['#B9B2CE', '#8F87AE'];
const DRAWN = [
  // The same four as out there: a palm, an arch, a nest, three stones with somebody's pennant.
  (ctx) => {
    disc(ctx, 0, 1.4, 5.4, 2.7, '#F8E6BE', INK, 0.6);
    disc(ctx, -0.4, 0.7, 3.6, 1.6, '#93D98F');
    palm(ctx, -1.4, 0.8);
  },
  (ctx) => {
    ctx.beginPath();
    ctx.moveTo(-5, 3);
    ctx.bezierCurveTo(-5.4, -7.4, 5.4, -7.4, 5, 3);
    ctx.lineTo(2.2, 3);
    ctx.bezierCurveTo(2.4, -3, -2.4, -3, -2.2, 3);
    ctx.closePath();
    ctx.fillStyle = ROCK[0];
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3.3, -3.2);
    ctx.quadraticCurveTo(0, -5.9, 3.3, -3.2);
    ctx.strokeStyle = '#62AE58';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  },
  (ctx) => {
    shape(
      ctx,
      [
        [-3, 3],
        [-2.1, -4.6],
        [1.6, -5],
        [2.8, 3],
      ],
      ROCK[0],
      INK,
      0.6,
    );
    shape(
      ctx,
      [
        [0.4, -4.8],
        [1.6, -5],
        [2.8, 3],
        [0.9, 3],
      ],
      ROCK[1],
    );
    disc(ctx, -0.3, -5.4, 2, 0.8, '#C98A52', INK, 0.5);
    disc(ctx, -0.2, -6.4, 1.3, 1, '#FFFFFF', INK, 0.4);
    shape(
      ctx,
      [
        [1, -6.7],
        [2.1, -6.3],
        [1, -6],
      ],
      '#FFB02E',
    );
  },
  (ctx) => {
    shape(
      ctx,
      [
        [-5.4, 3],
        [-4.4, -1.6],
        [-1.8, -2.2],
        [-0.8, 3],
      ],
      ROCK[0],
      INK,
      0.6,
    );
    line(
      ctx,
      [
        [1.8, -3.6],
        [1.8, -8.8],
      ],
      INK,
      0.6,
    );
    shape(
      ctx,
      [
        [1.9, -8.8],
        [5.4, -7.5],
        [1.9, -6.2],
      ],
      '#E0527B',
    );
    shape(
      ctx,
      [
        [-1.4, 3],
        [0.2, -4],
        [3, -3.8],
        [4.4, 3],
      ],
      ROCK[0],
      INK,
      0.6,
    );
    shape(
      ctx,
      [
        [1.9, -3.9],
        [3, -3.8],
        [4.4, 3],
        [2.6, 3],
      ],
      ROCK[1],
    );
  },
];
/** Norwegen from the front. w: how thick its lines are, floe: with the ice it stands on. */
export function iceberg(ctx, s = 1, { w = 1, floe = true } = {}) {
  ctx.save();
  ctx.scale(s, s);
  if (floe) disc(ctx, 0, 10, 17, 3.6, '#F4FBFF', INK, 0.8 * w);
  shape(
    ctx,
    [
      [-14, 9.4],
      [-10.6, -3.4],
      [-6.8, 0.4],
      [-0.6, -17],
      [5.4, -2.6],
      [8.8, -6],
      [14, 9.4],
    ],
    '#DDF2FC',
    INK,
    0.9 * w,
  );
  shape(
    ctx,
    [
      [-0.6, -16.4],
      [5.2, -2.2],
      [6.6, 9],
      [2.8, 9],
      [1.4, -5],
    ],
    '#A9D5EE',
  );
  shape(
    ctx,
    [
      [8.8, -5.2],
      [13.4, 9],
      [9.8, 9],
    ],
    '#A9D5EE',
  );
  shape(
    ctx,
    [
      [-10.6, -2.6],
      [-7.6, 0.6],
      [-7.4, 9],
      [-9.6, 9],
    ],
    '#BFE2F4',
  );
  shape(
    ctx,
    [
      [-3.1, -9.8],
      [-0.6, -16.6],
      [1.9, -10.4],
      [0.2, -8.6],
      [-1.4, -10],
    ],
    '#FFFFFF',
  );
  for (const x of [-3, 3]) {
    disc(ctx, x, -2.2, 1.7, 1.9, '#FFF1B8', INK, 0.6 * w);
    disc(ctx, x + 0.2, -1.9, 0.75, 0.95, INK);
  }
  ctx.beginPath();
  ctx.moveTo(-2.4, 9.6);
  ctx.lineTo(-2.4, 4.6);
  ctx.arc(0, 4.6, 2.4, Math.PI, 0);
  ctx.lineTo(2.4, 9.6);
  ctx.closePath();
  ctx.fillStyle = '#E2574C';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.7 * w;
  ctx.stroke();
  disc(ctx, 1.3, 6.9, 0.42, 0.42, '#FFD66B');
  ctx.restore();
}
function grandPiano(ctx, s = 1) {
  ctx.save();
  ctx.scale(s, s);
  disc(ctx, 0, 5.6, 8, 2, '#C98A52', INK, 0.6);
  for (const x of [-4.4, 4.6])
    line(
      ctx,
      [
        [x, 1],
        [x, 5],
      ],
      INK,
      1,
    );
  ctx.beginPath();
  ctx.moveTo(-6, 1.6);
  ctx.lineTo(-6, -1.6);
  ctx.lineTo(5.8, -1.6);
  ctx.quadraticCurveTo(6.6, 0, 5.8, 1.6);
  ctx.closePath();
  ctx.fillStyle = '#3B3566';
  ctx.fill();
  shape(
    ctx,
    [
      [-3.4, -1.8],
      [5.4, -8.4],
      [6, -1.8],
    ],
    '#554D8C',
    INK,
    0.5,
  );
  shape(
    ctx,
    [
      [-7.6, 1.2],
      [-7.6, -0.2],
      [-3.2, -0.2],
      [-3.2, 1.2],
    ],
    '#FFFFFF',
    INK,
    0.5,
  );
  for (let i = 1; i < 4; i += 1)
    line(
      ctx,
      [
        [-7.6 + i * 1.1, -0.2],
        [-7.6 + i * 1.1, 1.2],
      ],
      INK,
      0.3,
    );
  // The gull stands on the keys and is busy.
  disc(ctx, -5.6, -3, 2, 1.5, '#FFFFFF', INK, 0.5);
  disc(ctx, -6.9, -4.5, 1.1, 1.05, '#FFFFFF', INK, 0.5);
  shape(
    ctx,
    [
      [-7.8, -4.8],
      [-9.3, -4.2],
      [-7.8, -3.9],
    ],
    '#FFB02E',
  );
  disc(ctx, -7.1, -4.7, 0.25, 0.3, INK);
  ctx.restore();
}

/** The own pennant on a pole. Its foot stands at 0,0, it is about one unit high. */
export function flagIcon(ctx, { a, b, sign }, s = 1) {
  ctx.save();
  ctx.scale(s, s);
  line(
    ctx,
    [
      [0, 0.04],
      [0, -1.04],
    ],
    INK,
    0.075,
  );
  shape(
    ctx,
    [
      [0.03, -1.02],
      [0.86, -0.68],
      [0.03, -0.32],
    ],
    a,
    INK,
    0.05,
  );
  const [, [main, holes]] = EMBLEMS[sign];
  ctx.translate(0.1, -0.86);
  ctx.scale(0.0038, 0.0038);
  ctx.fillStyle = b;
  ctx.fill(new Path2D(main));
  ctx.fillStyle = a;
  if (holes) ctx.fill(new Path2D(holes[0]));
  ctx.restore();
  disc(ctx, 0, 0.03 * s, 0.11 * s, 0.06 * s, INK);
}
/** What stands for a place on the rim of the compass, about one unit wide. */
export const SIGNS = {
  home(ctx) {
    shape(
      ctx,
      [
        [-0.27, 0.34],
        [-0.27, -0.02],
        [0.27, -0.02],
        [0.27, 0.34],
      ],
      '#FFF8EC',
      INK,
      0.07,
    );
    shape(
      ctx,
      [
        [-0.42, 0.02],
        [0, -0.4],
        [0.42, 0.02],
      ],
      '#E0527B',
      INK,
      0.07,
    );
    shape(
      ctx,
      [
        [-0.08, 0.32],
        [-0.08, 0.1],
        [0.08, 0.1],
        [0.08, 0.32],
      ],
      INK,
    );
  },
  norway(ctx) {
    shape(
      ctx,
      [
        [-0.42, 0.32],
        [-0.22, -0.1],
        [-0.1, 0.02],
        [0.06, -0.42],
        [0.42, 0.32],
      ],
      '#DDF2FC',
      INK,
      0.07,
    );
    shape(
      ctx,
      [
        [-0.08, 0.3],
        [-0.08, 0.08],
        [0.1, 0.08],
        [0.1, 0.3],
      ],
      '#E2574C',
    );
  },
  piano(ctx) {
    ctx.save();
    ctx.translate(0.06, 0);
    grandPiano(ctx, 0.056);
    ctx.restore();
  },
};

/* ------------------------------------------------------------------ the land of the bay */

/** The line where the land is this far from the water, all around the island. */
export function coastline(level) {
  const line = [];
  for (let i = 0; i < 220; i += 1) {
    const a = (i / 220) * TAU;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const land = (r) => fromShore(ISLAND.x + s * r, ISLAND.z + c * r) >= level;
    let r = 118;
    while (r > 0.5 && !land(r)) r -= 0.75;
    let [low, high] = [r, r + 0.75];
    for (let n = 0; n < 6; n += 1) {
      const m = (low + high) / 2;
      if (land(m)) low = m;
      else high = m;
    }
    line.push([ISLAND.x + s * low, ISLAND.z + c * low]);
  }
  return line;
}
/** Not every tree, only as many as somebody has the patience to draw. */
const GREEN = [
  [4, -29, 0.9],
  [18, -17, 0.9],
  [30, -25, 1],
  [52, -24, 0.9],
  [68, -20, 0.9],
  [25, 6, 0.9],
  [47, 1, 1],
  [6, 17, 0.9],
  [24, 24, 1],
  [52, 21, 1],
  [6, 44, 1],
  [23, 54, 0.9],
  [52, 47, 1],
  [-15, 40, 1],
  [-4, 54, 0.9],
  [8, 67, 0.9],
  [36, 66, 0.9],
  [57, 64, 1],
  [72, -6, 0.9],
  [74, 9, 1],
  [75, 24, 0.9],
  [71, 40, 1],
  [63, 3, 0.9],
];
const FIRS = [
  [2, -44, 0.9],
  [9, -61, 1],
  [16, -65, 0.9],
  [35, -56, 1],
  [42, -52, 0.9],
  [44, -61, 1],
  [62, -56, 1],
  [68, -50, 1.1],
  [73, -44, 1],
  [66, -43, 0.9],
  [71, -36, 1],
  [63, -31, 0.9],
];
let coasts = null;
function bay(ctx) {
  coasts ??= [-11, -5, 0, 5.6].map(coastline);
  const [deep, flat, shore, meadow] = coasts;
  shape(ctx, deep, '#B9E5F0');
  shape(ctx, flat, '#CFEFF4');
  shape(ctx, shore, '#F8E6BE', INK, 0.9);
  shape(ctx, meadow, '#9BDD94', '#5DBB78', 0.8);
  // The hill, as somebody would draw it from memory, and the green in front of it.
  for (const [x, y, rx, ry] of [
    [32, -46, 26, 14],
    [58, -34, 13, 15],
    [6, -50, 9, 7],
    [66, 20, 8, 22],
    [27, 42, 15, 9],
  ]) {
    disc(ctx, x, y, rx, ry, '#84D088');
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, Math.PI * 1.08, Math.PI * 1.8);
    ctx.strokeStyle = '#4FAE6E';
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const path of PATHS) line(ctx, path, '#D6BA84', 2.7);
  for (const path of PATHS) line(ctx, path, '#F6E3B4', 1.9);
  const { jetty, tower, oven, gate, lime } = PLACES;
  line(
    ctx,
    [
      [jetty.x + 1.6, jetty.z],
      [jetty.x - jetty.length, jetty.z],
    ],
    INK,
    2.9,
  );
  line(
    ctx,
    [
      [jetty.x + 1.6, jetty.z],
      [jetty.x - jetty.length, jetty.z],
    ],
    '#DDA56A',
    1.8,
  );
  for (const [x, y, s] of GREEN) tree(ctx, x, y, s);
  for (const [x, y, s] of FIRS) fir(ctx, x, y, s);
  tree(ctx, lime.x, lime.z, 1.9);
  const walls = ['#FFF3DC', '#F6D9C2', '#FFE9A8', '#E2DDF8', '#D4ECFB', '#FBD5DF'];
  const roofs = ['#E98A3A', '#C63E68', '#0F857B', '#4F5FCC', '#D9A441', '#8C6BD0'];
  PLOTS.forEach(({ x, z }, n) => house(ctx, x, z, walls[n % 6], roofs[n % 6], 1.05));
  house(ctx, oven.x, oven.z, '#FFE1B8', '#E2574C', 1.1);
  house(ctx, HOME.x, HOME.z, '#DDA56A', '#A56B42', 0.95);
  Object.values(HOMES).forEach(({ x, z }, n) => house(ctx, x, z, walls[(n + 2) % 6], roofs[(n + 1) % 6], 0.95));
  // The big line with its pennants
  const [x0, x1] = [gate.x - gate.width / 2, gate.x + gate.width / 2];
  line(
    ctx,
    [
      [x0, gate.z - 3],
      [x1, gate.z - 3],
    ],
    INK,
    0.5,
  );
  ['#FFD24A', '#E0527B', '#27BFB0', '#8C9BF2'].forEach((c, i) =>
    shape(
      ctx,
      [
        [x0 + 0.3 + i * 1.8, gate.z - 3],
        [x0 + 1.9 + i * 1.8, gate.z - 3],
        [x0 + 1.1 + i * 1.8, gate.z - 0.9],
      ],
      c,
    ),
  );
  lighthouse(ctx, tower.x, tower.z + 2.5, 1.25);
}

/* ------------------------------------------------------------------ what people have left on it */

/** A rose of the winds. The letters are written by whoever shows the chart the right way up. */
export function rose(ctx) {
  disc(ctx, 0, 0, 27, 27, 'rgb(255 248 236 / 42%)', '#FFF8EC', 0.8);
  for (const [n, r, w] of [
    [4, 21, 3.6],
    [0, 31, 4.6],
  ])
    for (let i = 0; i < 4; i += 1) {
      ctx.save();
      ctx.rotate((i / 4 + n / 32) * TAU);
      shape(
        ctx,
        [
          [0, -r],
          [w, -w],
          [0, 0],
        ],
        n ? '#6D86C9' : INK,
      );
      shape(
        ctx,
        [
          [0, -r],
          [-w, -w],
          [0, 0],
        ],
        n ? '#DCE5F8' : '#FFF8EC',
        n ? '#6D86C9' : INK,
        0.5,
      );
      ctx.restore();
    }
  disc(ctx, 0, 0, 2.6, 2.6, '#FFD24A', INK, 0.6);
}
/** No island. Butter. */
function butter(ctx) {
  ctx.globalAlpha = 0.5;
  disc(ctx, 0, 0, 13, 10, '#F3DF9A');
  disc(ctx, 9, 5, 6, 5, '#F3DF9A');
  ctx.globalAlpha = 0.65;
  disc(ctx, -1, 0, 9, 6.6, '#FBEFB9');
  ctx.globalAlpha = 1;
}
const MARKS = [
  [rose, -402, 24],
  [butter, -508, 92],
];
/**
 * What is written on it, by whom, and how large the letters are, in metres. The hand decides the colour.
 */
export const NOTES = [
  { by: 'flora', x: -196, z: 84, size: 9.5, turn: -0.05, lines: ['Links abbiegen,', 'dann staunen!'] },
  { by: 'pixel', x: -80, z: -118, size: 8, turn: 0, lines: ['Welle 28 = Welle 9.', 'Zweimal geprüft.'] },
  { by: 'bolle', x: -462, z: 88, size: 8.5, turn: 0.06, lines: ['Das ist keine Insel.', 'Das ist Butter.'] },
  { by: 'norway', x: -455, z: -160, size: 7.5, turn: 0, lines: ['(bitte klingeln)'] },
  { by: 'pixel', x: 523, z: -64, size: 8, turn: 0, lines: ['Kartenende = Kartenanfang.', 'Kein Fehler.'] },
  { by: 'bolle', x: 246, z: 88, size: 8.5, turn: 0.05, lines: ['Hinten herum', 'ist auch ein Weg.'] },
  { by: 'flora', x: 66, z: -462, size: 9, turn: -0.06, lines: ['Immer nach oben,', 'dann kommt unten!'] },
  { by: 'whale', x: 372, z: -432, size: 9, turn: 0.03, lines: ['War schon da.', 'Zweimal.'] },
  { by: 'fluffi', x: 128, z: 322, size: 8, turn: 0.03, lines: ['Alles Suppe.'] },
];
export const HANDS = {
  flora: '#B14A0B',
  pixel: '#0B6F67',
  bolle: '#7E4615',
  fluffi: '#A92E6C',
  norway: '#1F6A8C',
  whale: '#3F4E8C',
  hugo: '#7A5230',
  funki: '#2F6FB0',
  okto: '#6A3FA0',
};

/* ------------------------------------------------------------------ the picture */

export class Paper {
  #tiles = new Map();
  /** chart: what there is. met(id): has somebody been close enough to a place to have drawn it in? */
  constructor(chart, met) {
    Object.assign(this, { chart, met });
  }

  /** One tile, counted from the upper left corner. It is painted anew only when something on it has been found. */
  #tile(i, k) {
    const { left, top } = this.chart.world;
    const [x0, z0] = [left + i * TILE, top + k * TILE];
    const here = Object.entries(SITES)
      .filter(([id, { x, z }]) => x > x0 && x < x0 + TILE && z > z0 && z < z0 + TILE && this.met(id))
      .map(([id]) => id);
    const key = `${i},${k}`;
    const last = this.#tiles.get(key);
    if (last?.stamp === String(here)) return last.canvas;
    const canvas = last?.canvas ?? document.createElement('canvas');
    canvas.width = canvas.height = TILE * PPM;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(PPM, 0, 0, PPM, -x0 * PPM, -z0 * PPM);
    this.#paint(ctx, x0, z0, here);
    this.#tiles.set(key, { stamp: String(here), canvas });
    return canvas;
  }

  #paint(ctx, x0, z0, here) {
    const { chart } = this;
    const { left, right, top, bottom } = chart.world;
    const [x1, z1] = [x0 + TILE, z0 + TILE];
    ctx.fillStyle = '#A6DBEB';
    ctx.fillRect(x0, z0, TILE, TILE);
    // The wash is not even: lighter and darker blots, which go on from tile to tile.
    const blots = 48;
    for (let a = Math.floor(x0 / blots) - 1; a <= x1 / blots + 1; a += 1)
      for (let b = Math.floor(z0 / blots) - 1; b <= z1 / blots + 1; b += 1) {
        const [px, pz] = [(a + hash(a, b)) * blots, (b + hash(a, b, 1)) * blots];
        ctx.globalAlpha = 0.34;
        disc(
          ctx,
          px,
          pz,
          22 + 18 * hash(a, b, 2),
          15 + 14 * hash(a, b, 3),
          hash(a, b, 4) > 0.5 ? '#95D1E6' : '#B8E4EF',
        );
      }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const cell = 27;
    for (let a = Math.floor(x0 / cell); a <= x1 / cell; a += 1)
      for (let b = Math.floor(z0 / cell); b <= z1 / cell; b += 1) {
        if (hash(a, b, 7) < 0.42) continue;
        const [px, pz] = [(a + 0.2 + 0.6 * hash(a, b, 8)) * cell, (b + 0.2 + 0.6 * hash(a, b, 9)) * cell];
        if (
          Math.min(px - left, right - px, pz - top, bottom - pz) < 13 ||
          chart.clear(px, pz) < 13 ||
          here.some((id) => Math.hypot(SITES[id].x - px, SITES[id].z - pz) < SITES[id].r + 10)
        )
          continue;
        ctx.beginPath();
        ctx.moveTo(px - 4.2, pz);
        ctx.quadraticCurveTo(px - 2.1, pz - 2.4, px, pz);
        ctx.quadraticCurveTo(px + 2.1, pz + 2.4, px + 4.2, pz);
        ctx.strokeStyle = hash(a, b, 10) > 0.35 ? '#FFFFFF' : '#6FB9D6';
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }
    for (const rock of chart.rocks) {
      if (rock.x < x0 - 12 || rock.x > x1 + 12 || rock.z < z0 - 12 || rock.z > z1 + 12) continue;
      disc(ctx, rock.x, rock.z + 1.6, 11.6, 8.2, '#C6EBF3');
      ctx.save();
      ctx.translate(rock.x, rock.z);
      ctx.scale(1.5, 1.5);
      DRAWN[rock.kind](ctx);
      ctx.restore();
    }
    for (const id of here) {
      const { x, z } = SITES[id];
      if (id === 'home') bay(ctx);
      else {
        disc(ctx, x, z + 5, id === 'norway' ? 34 : 17, id === 'norway' ? 25 : 11.5, '#B9E5F0');
        disc(ctx, x, z + 5, id === 'norway' ? 28 : 13.5, id === 'norway' ? 18 : 8.4, '#CFEFF4');
        ctx.save();
        ctx.translate(x, z);
        if (id === 'norway') iceberg(ctx, 1.35);
        else grandPiano(ctx, 1.35);
        ctx.restore();
      }
    }
    for (const [mark, x, z] of MARKS) {
      if (x < x0 - 40 || x > x1 + 40 || z < z0 - 40 || z > z1 + 40) continue;
      ctx.save();
      ctx.translate(x, z);
      mark(ctx);
      ctx.restore();
    }
  }

  /** The folds of a sheet that somebody has carried in a pocket. */
  #creases(ctx, rim = 0) {
    const {
      width,
      depth,
      world: { left, top },
    } = this.chart;
    for (const [n, of] of [
      [1, 4],
      [2, 4],
      [3, 4],
      [1, 2],
    ]) {
      const across = of === 2;
      const [x, z, w, h] = across
        ? [left - rim, top + (depth * n) / of, width + 2 * rim, 0.6]
        : [left + (width * n) / of, top - rim, 0.6, depth + 2 * rim];
      ctx.fillStyle = 'rgb(47 56 120 / 10%)';
      ctx.fillRect(x, z, w, h);
      ctx.fillStyle = 'rgb(255 255 255 / 36%)';
      ctx.fillRect(x + (across ? 0 : 0.6), z + (across ? 0.6 : 0), w, h);
    }
  }

  /** The whole sheet as it lies on a table: the sea, and a margin around it. */
  spread(ctx, { left, right, top, bottom }) {
    const { width, depth, world } = this.chart;
    const box = (rim, dy = 0) => ctx.fillRect(world.left - rim, world.top - rim + dy, width + 2 * rim, depth + 2 * rim);
    for (const [rim, dy, alpha] of [
      [MARGIN + 1, 7, 0.12],
      [MARGIN + 0.5, 3.4, 0.2],
    ]) {
      ctx.fillStyle = `rgb(60 28 10 / ${alpha * 100}%)`;
      box(rim, dy);
    }
    ctx.fillStyle = PAPER;
    box(MARGIN);
    ctx.save();
    ctx.beginPath();
    ctx.rect(world.left, world.top, width, depth);
    ctx.clip();
    this.#lay(
      ctx,
      Math.max(left, world.left),
      Math.min(right, world.right),
      Math.max(top, world.top),
      Math.min(bottom, world.bottom),
    );
    ctx.restore();
    ctx.strokeStyle = '#78C1DA';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(world.left, world.top, width, depth);
    this.#creases(ctx, MARGIN);
  }
  /** What lies around a place, for the compass. Beyond an edge it goes on with the opposite side. */
  around(ctx, { x, z }, reach) {
    this.#lay(ctx, x - reach, x + reach, z - reach, z + reach);
  }
  #lay(ctx, x0, x1, z0, z1) {
    const {
      width,
      depth,
      world: { left, top },
    } = this.chart;
    const [many, deep] = [Math.round(width / TILE), Math.round(depth / TILE)];
    const round = (n, of) => ((n % of) + of) % of;
    for (let k = Math.floor((z0 - top) / TILE); k < (z1 - top) / TILE; k += 1)
      // A hair wider than it is, so that no line of light shows between two tiles.
      for (let i = Math.floor((x0 - left) / TILE); i < (x1 - left) / TILE; i += 1)
        ctx.drawImage(
          this.#tile(round(i, many), round(k, deep)),
          left + i * TILE - 0.12,
          top + k * TILE - 0.12,
          TILE + 0.24,
          TILE + 0.24,
        );
  }
}

/** A small boat from above, bow up, about one unit long. */
export function boatIcon(ctx, colour = '#E0527B') {
  ctx.beginPath();
  ctx.moveTo(0, -0.56);
  ctx.quadraticCurveTo(0.36, -0.12, 0.26, 0.44);
  ctx.lineTo(-0.26, 0.44);
  ctx.quadraticCurveTo(-0.36, -0.12, 0, -0.56);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 0.2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.075;
  ctx.stroke();
  ctx.fill();
  shape(
    ctx,
    [
      [-0.2, 0.04],
      [0.2, 0.04],
      [0, -0.3],
    ],
    '#FFF8EC',
    INK,
    0.05,
  );
}
