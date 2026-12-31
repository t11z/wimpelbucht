/*
 * An island on paper, as somebody draws it who lives there: the land by its heights, the ways, every tree, and the
 * houses as they stand now, seen from the front. The map on the table (landmap.js) and the small round one (compass.js)
 * both show it. All drawing happens in metres, x to the east and z to the south, which is down. A thing stands with its
 * foot where it stands out there.
 */
import * as rules from '@wimpelbucht/rules/play';
import { TILES, WALLS } from '../house/looks.js';
import { roomKey } from '../house/plan.js';
import { R, spot } from '../house/shape.js';
import { SHEETS } from '../house/sheets.js';
import { fromShore, gardenAt, HOMES, heightAt, ISLAND, PATHS, PLACES, rim } from '../land.js';
import { art } from '../packs/art.js';
import { filled } from '../packs/land.js';
import { GROUNDS } from '../packs/mapped.js';
import { isPlanted } from '../packs/planted.js';
import { toRim } from '../packs/rim.js';
import { sizeOf, sketch } from '../packs/sketch.js';
import { ABROAD, SITES } from '../voyage/chart.js';
import { MOORING } from '../voyage/harbour.js';
import { disc, flagIcon, hash, INK, lighthouse, line, notesAt, PAPER, shape } from '../voyage/paper.js';
import { DECK } from '../voyage/sewing.js';
import { STUDIO } from './gallery.js';
import { placeIn } from './garden.js';
import { FIRE } from './hearth.js';
import { GARDEN, yardOf } from './mine.js';
import { shot } from './shots.js';
import { TONES } from './sites.js';
import { content, store } from './store.js';
import { COLUMNS, KEYS } from './tray.js';
import { nameOf, signsOf, text, whose } from './words.js';

const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ pictures of goods and people */

const load = (name) => Object.assign(new Image(), { src: `img/${name}.webp` });
const [WARES, FACES] = [load('waren'), load('bewohner')];
const WARE = 112;
/** Something out of a pack is on no sheet, but has a picture of its own. */
const taken = (ctx, kind, id, size) => ctx.drawImage(shot(kind, id).canvas, -size / 2, -size / 2, size, size);
/** A good, so wide, with its middle at 0,0. */
export function good(ctx, id, size) {
  const n = KEYS.indexOf(id);
  if (n < 0) {
    if (content.goods[id]) taken(ctx, 'good', id, size);
    return;
  }
  if (!WARES.complete) return;
  ctx.drawImage(
    WARES,
    (n % COLUMNS) * WARE,
    Math.floor(n / COLUMNS) * WARE,
    WARE,
    WARE,
    -size / 2,
    -size / 2,
    size,
    size,
  );
}
/** Somebody's face in a ring of their colour, so wide, with its middle at 0,0. */
export function face(ctx, who, size) {
  const { keys, w, h, cols } = SHEETS.bewohner;
  const n = keys.indexOf(who);
  disc(ctx, 0, 0, size / 2, size / 2, '#FFF8EC');
  // Whoever belongs to the household is known by their pennant.
  const { flag } = store.link?.members[who]?.about ?? {};
  if (flag) {
    ctx.save();
    ctx.translate(-size * 0.2, size * 0.33);
    flagIcon(ctx, flag, size * 0.64);
    ctx.restore();
    disc(ctx, 0, 0, size / 2 - size * 0.04, size / 2 - size * 0.04, null, flag.a, size * 0.08);
    return;
  }
  // Whoever has come with a pack has brought their picture along.
  const { sign } = art.cast[who] ?? {};
  if (sign || (n >= 0 && FACES.complete)) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, size / 2 - size * 0.05, 0, TAU);
    ctx.clip();
    if (sign) {
      ctx.scale(size, size);
      sketch(ctx, sign, { ink: INK });
    } else ctx.drawImage(FACES, (n % cols) * w, Math.floor(n / cols) * h, w, h, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
  disc(ctx, 0, 0, size / 2 - size * 0.04, size / 2 - size * 0.04, null, TONES[who]?.[1] ?? INK, size * 0.08);
}

/** Whoever holds the map, seen from above, about one unit long. It points up. */
export function arrow(ctx) {
  for (const [edge, width] of [
    ['#FFFFFF', 0.22],
    [INK, 0.08],
  ])
    shape(
      ctx,
      [
        [0, -0.66],
        [0.52, 0.52],
        [0, 0.24],
        [-0.52, 0.52],
      ],
      '#E0527B',
      edge,
      width,
    );
}

/* ------------------------------------------------------------------ the land, out of lines of the same height */

/**
 * Closed lines along which a net of values passes this level, higher on the left hand. Along the edge of the net
 * everything counts as low, so that no line stays open.
 */
function contours({ net, wide, deep, at }, level) {
  const high = (i, k) => i > 0 && k > 0 && i < wide - 1 && k < deep - 1 && net[k * wide + i] >= level;
  /** Where the line crosses the upper (0) or the left (1) side of a mesh. */
  const cross = (key) => {
    const [n, side] = [key >> 1, key & 1];
    const [i, k] = [n % wide, Math.floor(n / wide)];
    const [a, b] = [net[n], net[side ? n + wide : n + 1]];
    const t = Math.min(0.98, Math.max(0.02, (level - a) / (b - a || 1)));
    return at(side ? i : i + t, side ? k + t : k);
  };
  const next = new Map();
  for (let k = 0; k < deep - 1; k += 1)
    for (let i = 0; i < wide - 1; i += 1) {
      const corners = [high(i, k), high(i + 1, k), high(i + 1, k + 1), high(i, k + 1)];
      if (corners.every(Boolean) || !corners.some(Boolean)) continue;
      const n = k * wide + i;
      const sides = [n * 2, (n + 1) * 2 + 1, (n + wide) * 2, n * 2 + 1];
      // Around the mesh: where one steps down, a line begins, and it ends where one steps up again.
      for (let s = 0; s < 4; s += 1) {
        if (!corners[s] || corners[(s + 1) % 4]) continue;
        let e = (s + 1) % 4;
        while (corners[e] || !corners[(e + 1) % 4]) e = (e + 1) % 4;
        next.set(sides[s], sides[e]);
      }
    }
  const loops = [];
  while (next.size) {
    const [first] = next.keys();
    const loop = [];
    for (let key = first; next.has(key); ) {
      loop.push(cross(key));
      const to = next.get(key);
      next.delete(key);
      key = to;
    }
    if (loop.length > 5) loops.push(loop);
  }
  return loops;
}
/** The loops as one path, with round corners. */
function smooth(loops) {
  const path = new Path2D();
  for (const loop of loops) {
    const n = loop.length;
    const between = (i) => [(loop[i][0] + loop[(i + 1) % n][0]) / 2, (loop[i][1] + loop[(i + 1) % n][1]) / 2];
    path.moveTo(...between(n - 1));
    for (let i = 0; i < n; i += 1) path.quadraticCurveTo(...loop[i], ...between(i));
    path.closePath();
  }
  return path;
}
/** A net of values over a sheet: value(x, z) at every knot, step metres apart. */
function netOf({ left, right, top, bottom }, step, value) {
  const [wide, deep] = [Math.round((right - left) / step) + 1, Math.round((bottom - top) / step) + 1];
  const net = new Float32Array(wide * deep);
  for (let k = 0; k < deep; k += 1)
    for (let i = 0; i < wide; i += 1) net[k * wide + i] = value(left + i * step, top + k * step);
  return { net, wide, deep, at: (i, k) => [left + i * step, top + k * step] };
}
const fill = (ctx, path, colour, stroke = null, width = 0.3) => {
  ctx.fillStyle = colour;
  ctx.fill(path);
  if (!stroke) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke(path);
};

/* ------------------------------------------------------------------ the colours of the year */

/** rise: the land from one metre of height to the next. crowns: fill, line, light. */
const YEAR = {
  spring: {
    meadow: '#A9E094',
    rise: ['#9AD98A', '#8CCF7F', '#7FC576', '#73BB6E'],
    hem: '#5FB26B',
    way: ['#D6BA84', '#F6E3B4'],
    fruit: ['#F9C6D8', '#CF7398', '#FFEAF1'],
    birch: ['#B4E295', '#5DAF6A', '#D3F0BC'],
    bush: ['#8CD08A', '#4FAE6E', '#B5E5A5'],
    fir: ['#3D9467', '#24674F', '#62B98B'],
  },
  summer: {
    meadow: '#9BDD94',
    rise: ['#8CD389', '#7EC97F', '#71BF76', '#65B56E'],
    hem: '#4FAE6E',
    way: ['#D6BA84', '#F6E3B4'],
    fruit: ['#5DBB78', '#2F7F5A', '#8BD9A0'],
    birch: ['#93CF6C', '#57964A', '#BCE69A'],
    bush: ['#6FC47F', '#3D9467', '#9ADDA0'],
    fir: ['#3D9467', '#24674F', '#62B98B'],
  },
  autumn: {
    meadow: '#D3CF80',
    rise: ['#C6C273', '#B9B567', '#ACA85D', '#9F9B54'],
    hem: '#99944A',
    way: ['#CCAF7E', '#F2DCAE'],
    fruit: ['#E98A3A', '#B3571C', '#F9C06B'],
    birch: ['#F0B93A', '#B98417', '#FBDD7E'],
    bush: ['#C9A24A', '#8F6E2A', '#E5CB80'],
    fir: ['#3D8462', '#24574A', '#5DA487'],
  },
  winter: {
    meadow: '#C9DAC0',
    rise: ['#BCCFB6', '#AFC4AC', '#A3B9A3', '#97AE9A'],
    hem: '#8AA98F',
    way: ['#C6B596', '#EADDC4'],
    fruit: ['#D9D3E6', '#8C86A8', '#F3EFFA'],
    birch: ['#E9E4F2', '#9A94B4', '#FFFFFF'],
    bush: ['#C3D3C4', '#83A08C', '#E3EDE2'],
    fir: ['#3B7F66', '#22594A', '#5DA487'],
  },
  /** Winter with snow on it. */
  snow: {
    meadow: '#F3F8FC',
    rise: ['#E6EFF8', '#D9E6F3', '#CDDDEE', '#C1D4E9'],
    hem: '#9DB8D4',
    way: ['#B9CBDF', '#E4DCD0'],
    fruit: ['#EEF4FB', '#8FA5C4', '#FFFFFF'],
    birch: ['#F4F8FD', '#98AECB', '#FFFFFF'],
    bush: ['#E4EDF6', '#93A8C5', '#FFFFFF'],
    fir: ['#3B7F66', '#22594A', '#FFFFFF'],
  },
};

/* ------------------------------------------------------------------ what grows */

function leafy(ctx, s, [body, edge, light], fruit) {
  line(
    ctx,
    [
      [0, 0],
      [0, -1.6 * s],
    ],
    '#8A5633',
    0.62 * s,
  );
  disc(ctx, 0, -3 * s, 2.2 * s, 2 * s, body, edge, 0.34);
  disc(ctx, -0.55 * s, -3.6 * s, 1.15 * s, 0.85 * s, light);
  if (fruit)
    for (const [x, y] of [
      [-1.1, -2.4],
      [0.2, -2],
      [1.2, -2.8],
      [0.7, -4],
      [-0.5, -3.3],
    ])
      disc(ctx, x * s, y * s, 0.26 * s, 0.26 * s, fruit);
}
function birch(ctx, s, [body, edge, light]) {
  line(
    ctx,
    [
      [0, 0],
      [0, -2.4 * s],
    ],
    '#6F7690',
    0.6 * s,
  );
  line(
    ctx,
    [
      [0, -0.05],
      [0, -2.4 * s],
    ],
    '#FFFFFF',
    0.36 * s,
  );
  disc(ctx, 0, -3.5 * s, 1.55 * s, 2.15 * s, body, edge, 0.32);
  disc(ctx, -0.4 * s, -4.2 * s, 0.75 * s, 0.95 * s, light);
}
function fir(ctx, s, [body, edge, light], snow) {
  line(
    ctx,
    [
      [0, 0],
      [0, -1 * s],
    ],
    '#7A4A28',
    0.6 * s,
  );
  shape(
    ctx,
    [
      [-2 * s, -0.8 * s],
      [-1.05 * s, -2.7 * s],
      [-1.5 * s, -2.6 * s],
      [0, -5.6 * s],
      [1.5 * s, -2.6 * s],
      [1.05 * s, -2.7 * s],
      [2 * s, -0.8 * s],
    ],
    body,
    edge,
    0.32,
  );
  if (snow)
    shape(
      ctx,
      [
        [-0.62 * s, -4.3 * s],
        [0, -5.6 * s],
        [0.62 * s, -4.3 * s],
        [0.2 * s, -4.55 * s],
        [-0.2 * s, -4.25 * s],
      ],
      light,
    );
  else
    line(
      ctx,
      [
        [-0.75 * s, -2.5 * s],
        [-0.1 * s, -4.4 * s],
      ],
      light,
      0.34 * s,
    );
}
function bush(ctx, s, [body, edge, light]) {
  disc(ctx, -0.45 * s, -0.55 * s, 0.75 * s, 0.6 * s, body, edge, 0.24);
  disc(ctx, 0.4 * s, -0.6 * s, 0.85 * s, 0.7 * s, body, edge, 0.24);
  disc(ctx, 0.15 * s, -0.8 * s, 0.42 * s, 0.3 * s, light);
}

/* ------------------------------------------------------------------ what people have built */

/** One storey of a house, and the roof on top of it, in metres of the paper. */
const [STOREY, RIDGE] = [2.9, 2.5];
const NIGHT = '#FFD66B';
/**
 * A house from the front: as wide, as high and in the colours that it has out there. Fields of the same height that stand
 * side by side share a roof.
 */
function front(ctx, home, dark) {
  const { plan, at, rooms } = home;
  const [mu, mv] = home.whole ? [0, 0] : middleOf(rooms);
  const columns = [0, 1, 2].flatMap((i) => {
    const own = [2, 1, 0].filter((k) => plan.high[k * 3 + i]);
    if (!own.length) return [];
    const high = Math.max(...own.map((k) => plan.high[k * 3 + i]));
    const [k] = own;
    const [u, v] = spot(i, k);
    const top = own.find((row) => plan.high[row * 3 + i] === high);
    return [
      {
        u: u - mu,
        v: v - mv,
        i,
        k,
        high,
        top,
        open: own.every((row) => plan.isYard(i, row, plan.high[row * 3 + i] - 1)),
      },
    ];
  });
  const parts = [];
  for (const c of columns) {
    const last = parts.at(-1);
    if (
      last &&
      last.high === c.high &&
      last.open === c.open &&
      Math.abs(last.v - c.v) < 0.1 &&
      Math.abs(last.right - (c.u - R / 2)) < 0.1
    )
      Object.assign(last, { right: c.u + R / 2, cells: [...last.cells, c] });
    else parts.push({ ...c, left: c.u - R / 2, right: c.u + R / 2, cells: [c] });
  }
  const own = (what, { i, k, high }, all, plain) => (all[plan.wish(what, roomKey(i, k, high - 1))] ?? all[plain])[1];
  ctx.save();
  ctx.translate(at.x, at.z + R / 2);
  for (const part of parts.sort((a, b) => a.v - b.v)) {
    const [wall, shade] = own('wand', part, WALLS, 'creme');
    const [tile, dim] = own('ziegel', { ...part, k: part.top }, TILES, 'beere');
    const { left, right, v, high, cells, open } = part;
    const top = v - high * STOREY;
    shape(
      ctx,
      [
        [left, v],
        [left, top],
        [right, top],
        [right, v],
      ],
      wall,
      INK,
      0.3,
    );
    shape(
      ctx,
      [
        [right - 0.55, v - 0.15],
        [right - 0.55, top + 0.15],
        [right - 0.15, top + 0.15],
        [right - 0.15, v - 0.15],
      ],
      shade,
    );
    for (const { u } of cells)
      for (let n = 0; n < high; n += 1) {
        const y = v - n * STOREY - 1.55;
        shape(
          ctx,
          [
            [u - 0.6, y + 0.6],
            [u - 0.6, y - 0.6],
            [u + 0.6, y - 0.6],
            [u + 0.6, y + 0.6],
          ],
          dark && home.awake !== false ? NIGHT : '#A9D8F0',
          INK,
          0.22,
        );
      }
    if (open) {
      // Without a roof one sees the edge of the walls from above.
      shape(
        ctx,
        [
          [left, top],
          [left + 0.7, top - 1.3],
          [right - 0.7, top - 1.3],
          [right, top],
        ],
        shade,
        INK,
        0.3,
      );
      continue;
    }
    const kind = plan.wish('dach', roomKey(part.i, part.top, high - 1));
    const round = kind === 'kuppel' && cells.length === 1;
    const peak = cells.length === 1 ? (left + right) / 2 : null;
    const tall = kind === 'zipfel' || kind === 'zelt' ? RIDGE * 1.45 : RIDGE;
    if (round) {
      ctx.beginPath();
      ctx.ellipse(peak, top, R / 2 + 0.35, RIDGE, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = tile;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.3;
      ctx.stroke();
    } else {
      const ridge =
        kind === 'pult'
          ? [[right + 0.45, top - tall]]
          : peak === null
            ? [
                [left + 1.5, top - tall],
                [right - 1.5, top - tall],
              ]
            : [[peak, top - tall]];
      shape(ctx, [[left - 0.45, top], ...ridge, [right + 0.45, top]], tile, INK, 0.3);
      line(
        ctx,
        [
          [left + 0.2, top - 0.35],
          [right - 0.2, top - 0.35],
        ],
        dim,
        0.3,
      );
    }
  }
  if (home.door) {
    const x = Math.max(
      ...[
        Math.min(home.door.at.x - at.x, Math.max(...parts.map((p) => p.right)) - 0.9),
        Math.min(...parts.map((p) => p.left)) + 0.9,
      ],
    );
    const below = parts.filter((p) => x >= p.left - 0.1 && x <= p.right + 0.1).at(-1) ?? parts[0];
    shape(
      ctx,
      [
        [x - 0.62, below.v],
        [x - 0.62, below.v - 1.95],
        [x + 0.62, below.v - 1.95],
        [x + 0.62, below.v],
      ],
      '#8A5633',
      INK,
      0.26,
    );
    disc(ctx, x + 0.3, below.v - 0.95, 0.14, 0.14, '#FFD66B');
  }
  ctx.restore();
}
/** How far the lowest edge of its picture lies below the middle of a house. */
const footOf = ({ plan, rooms, whole }) => {
  const mv = whole ? 0 : middleOf(rooms)[1];
  return (
    R / 2 +
    Math.max(...[...plan.high.keys()].filter((n) => plan.high[n]).map((n) => spot(n % 3, Math.floor(n / 3))[1])) -
    mv
  );
};
const middleOf = (rooms) =>
  [0, 1].map((n) => (Math.min(...rooms.map((r) => r[n])) + Math.max(...rooms.map((r) => r[n]))) / 2);

const CRAFTS = { saw: '#E2574C', loom: '#9B6BD6' };
const RIPE = { flax: '#8FA9F5' };
/** What stands on one of the plots, around 0,0. */
function plot(ctx, use) {
  if (!use) {
    ctx.save();
    ctx.setLineDash([1.1, 0.9]);
    line(
      ctx,
      [
        [-4.4, -4.4],
        [4.4, -4.4],
        [4.4, 4.4],
        [-4.4, 4.4],
        [-4.4, -4.4],
      ],
      '#8A5633',
      0.36,
    );
    ctx.restore();
    for (const [x, y] of [
      [-4.4, -4.4],
      [4.4, -4.4],
      [4.4, 4.4],
      [-4.4, 4.4],
    ])
      shape(
        ctx,
        [
          [x - 0.3, y + 0.3],
          [x - 0.3, y - 0.9],
          [x + 0.3, y - 0.9],
          [x + 0.3, y + 0.3],
        ],
        '#DDA56A',
        INK,
        0.2,
      );
    return;
  }
  if (use.kind === 'workshop') {
    shape(
      ctx,
      [
        [-2.9, 1.8],
        [-2.9, -1.6],
        [2.9, -1.6],
        [2.9, 1.8],
      ],
      '#C98A52',
      INK,
      0.3,
    );
    shape(
      ctx,
      [
        [-2.3, 1.8],
        [-2.3, -0.7],
        [0.6, -0.7],
        [0.6, 1.8],
      ],
      '#7A4A28',
    );
    shape(
      ctx,
      [
        [-3.6, -1.3],
        [-2.4, -4.1],
        [2.4, -4.1],
        [3.6, -1.3],
      ],
      CRAFTS[use.craft] ?? art.crafts[use.craft].map,
      INK,
      0.3,
    );
    line(
      ctx,
      [
        [-2.9, -2.2],
        [2.9, -2.2],
      ],
      'rgb(255 255 255 / 45%)',
      0.4,
    );
    ctx.save();
    ctx.translate(1.75, 0.5);
    if (KEYS.includes(use.craft)) good(ctx, use.craft, 2.3);
    else taken(ctx, 'craft', use.craft, 2.3);
    ctx.restore();
    return;
  }
  shape(
    ctx,
    [
      [-3.6, 2.6],
      [-3.6, -2.6],
      [3.6, -2.6],
      [3.6, 2.6],
    ],
    use.wet.length ? '#8E5D3A' : '#B98455',
    INK,
    0.3,
  );
  const crop = use.crop && content.crops[use.crop];
  const far = crop ? Math.min(1, use.grown / crop.days) : 0;
  for (let n = 0; n < 5; n += 1) {
    const y = -2 + n;
    line(
      ctx,
      [
        [-3, y],
        [3, y],
      ],
      use.wet.includes(n) ? '#74492E' : '#A2703F',
      0.5,
    );
    if (crop)
      for (let i = 0; i < 9; i += 1)
        disc(
          ctx,
          -2.9 + i * 0.72,
          y - 0.18,
          0.17 + 0.14 * far,
          0.2 + 0.2 * far,
          far === 1 ? (RIPE[use.crop] ?? art.crops[use.crop].map) : '#5DBB78',
        );
  }
}
/** The colours of the flowers, as beds show them. */
const HUES = {
  white: '#FFFFFF',
  yellow: '#FFD24A',
  red: '#E5483F',
  orange: '#F08A3C',
  pink: '#F59BBE',
  purple: '#9B6BD6',
  green: '#A9D86A',
  blue: '#5C8DF0',
  black: '#4A3F63',
};
/** The garden of a player, bed by bed. */
function beds(ctx, player) {
  const { garden } = player;
  const yard = gardenAt(yardOf(player));
  const { x, z, wide, deep } = yard;
  ctx.save();
  ctx.translate(x, z);
  shape(
    ctx,
    [
      [-wide, deep],
      [-wide, -deep],
      [wide, -deep],
      [wide, deep],
    ],
    'rgb(255 248 236 / 50%)',
    '#A56B42',
    0.3,
  );
  ctx.restore();
  for (let n = 0; n < rules.bedsOf(content, player); n += 1) {
    const at = placeIn(yard, n);
    const bed = garden.beds[n];
    disc(ctx, at.x, at.z, 0.52, 0.46, garden.wet || bed?.wet ? '#8E5D3A' : '#B98455');
    if (!bed) continue;
    // Nobody can tell the colour of a flower before it has opened.
    const hue = bed.colour && rules.colourKnown(content, bed) ? HUES[bed.colour] : null;
    disc(ctx, at.x, at.z - 0.14, 0.32, 0.3, '#5DBB78', '#2F7F5A', 0.1);
    if (hue) disc(ctx, at.x, at.z - 0.24, 0.24, 0.24, hue, INK, 0.07);
  }
}
const post = (ctx, high, colour = '#8A5633') =>
  line(
    ctx,
    [
      [0, 0],
      [0, -high],
    ],
    colour,
    0.2,
  );
const wood = (w, h) => (ctx) =>
  shape(
    ctx,
    [
      [-w, 0],
      [-w, -h],
      [w, -h],
      [w, 0],
    ],
    '#DDA56A',
    INK,
    0.13,
  );
const bowl = (colour) => (ctx) => {
  disc(ctx, 0, -0.25, 0.55, 0.36, '#C9CBE2', INK, 0.13);
  disc(ctx, 0, -0.32, 0.36, 0.2, colour);
};
const light = (ctx) => {
  post(ctx, 0.9, INK);
  disc(ctx, 0, -1.05, 0.32, 0.36, '#FFD66B', INK, 0.13);
};
const flag = (ctx) => {
  post(ctx, 2.1);
  shape(
    ctx,
    [
      [0.08, -2.05],
      [1.05, -1.7],
      [0.08, -1.35],
    ],
    '#E0527B',
    INK,
    0.11,
  );
};
/** The twenty pieces that somebody may put up, as small as they are. */
const PIECES = {
  stump: wood(0.36, 0.5),
  chair: wood(0.32, 0.62),
  bench: wood(0.62, 0.5),
  table: wood(0.62, 0.62),
  lantern: light,
  lampion: light,
  mast: flag,
  fountain: bowl('#5DB2D8'),
  birdbath: bowl('#86D2EC'),
  firebowl: bowl('#F5792B'),
  fence(ctx) {
    for (const x of [-0.36, 0.36])
      line(
        ctx,
        [
          [x, 0],
          [x, -0.75],
        ],
        '#FFF8EC',
        0.2,
      );
    line(
      ctx,
      [
        [-0.5, -0.45],
        [0.5, -0.45],
      ],
      '#FFF8EC',
      0.16,
    );
    line(
      ctx,
      [
        [-0.5, 0.02],
        [0.5, 0.02],
      ],
      INK,
      0.09,
    );
  },
  rope(ctx) {
    post(ctx, 0.7);
    line(
      ctx,
      [
        [-0.5, -0.5],
        [0, -0.36],
        [0.5, -0.5],
      ],
      '#C9A67E',
      0.13,
    );
  },
  hedge(ctx) {
    bush(ctx, 0.62, ['#6FC47F', '#3D9467', '#9ADDA0']);
  },
  tub(ctx) {
    wood(0.36, 0.42)(ctx);
    disc(ctx, 0, -0.68, 0.34, 0.3, '#5DBB78', INK, 0.1);
    disc(ctx, 0, -0.78, 0.16, 0.16, '#F59BBE');
  },
  pinwheel(ctx) {
    post(ctx, 1.2);
    for (const [a, b] of [
      [-0.45, 0],
      [0, -0.45],
    ])
      line(
        ctx,
        [
          [a, -1.2 + b],
          [-a, -1.2 - b],
        ],
        '#27BFB0',
        0.26,
      );
  },
  maypole(ctx) {
    post(ctx, 3);
    disc(ctx, 0, -2.5, 0.6, 0.24, null, '#5DBB78', 0.24);
    line(
      ctx,
      [
        [-0.5, -2.5],
        [-0.8, -1.2],
      ],
      '#E0527B',
      0.13,
    );
    line(
      ctx,
      [
        [0.5, -2.5],
        [0.8, -1.2],
      ],
      '#4F9FDC',
      0.13,
    );
  },
  kite(ctx) {
    shape(
      ctx,
      [
        [0, -0.3],
        [-0.5, -1.2],
        [0, -1.8],
        [0.5, -1.2],
      ],
      '#E0527B',
      INK,
      0.12,
    );
    line(
      ctx,
      [
        [0, -0.3],
        [0.2, 0],
      ],
      INK,
      0.09,
    );
  },
  startree(ctx) {
    fir(ctx, 0.42, ['#3D9467', '#24674F', '#62B98B']);
    disc(ctx, 0, -2.45, 0.26, 0.26, '#FFD24A', INK, 0.09);
  },
  castle(ctx) {
    shape(
      ctx,
      [
        [-0.6, 0],
        [-0.6, -0.8],
        [-0.2, -0.8],
        [-0.2, -0.45],
        [0.2, -0.45],
        [0.2, -0.8],
        [0.6, -0.8],
        [0.6, 0],
      ],
      '#F0D79C',
      INK,
      0.12,
    );
  },
  snowman(ctx) {
    disc(ctx, 0, -0.4, 0.44, 0.4, '#FFFFFF', INK, 0.11);
    disc(ctx, 0, -1, 0.3, 0.28, '#FFFFFF', INK, 0.11);
    disc(ctx, 0.12, -0.98, 0.09, 0.07, '#F08A3C');
  },
};
const PAVED = { stepping: '#C9CBE2', boards: '#DDA56A', bricks: '#E08A6A' };
/** What somebody has laid and put up out of doors. */
function designed(ctx, { pieces = {}, paving = {} }) {
  for (const [key, what] of Object.entries(paving)) {
    const [x, z] = key.split(',').map(Number);
    ctx.fillStyle = PAVED[what] ?? '#C9CBE2';
    ctx.fillRect(x + 0.04, z + 0.04, 0.92, 0.92);
  }
  for (const [key, { what, turn }] of Object.entries(pieces)) {
    const [x, z] = key.split(',').map(Number);
    ctx.save();
    if (PIECES[what] || !isPlanted(what)) {
      ctx.translate(x + 0.5, z + 0.8);
      (PIECES[what] ?? PIECES.stump)(ctx);
    } else {
      const { size } = rules.pieceOf(content, what);
      const [w, d] = turn % 2 ? [size[1], size[0]] : size;
      const { canvas, wide, foot } = shot('piece', what);
      ctx.translate(x + w / 2, z + d / 2 + 0.3);
      ctx.drawImage(canvas, -foot[0] * wide, -foot[1] * wide, wide, wide);
    }
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ the bay */

const FLAGS = ['#FFD24A', '#E0527B', '#27BFB0', '#8C9BF2'];
/** What always stands in the bay: where its foot is, and how it is drawn around it. */
const STANDING = [
  [
    PLACES.oven.x + 0.6,
    PLACES.oven.z + 1.6,
    (ctx) => {
      shape(
        ctx,
        [
          [1.5, -3.2],
          [1.5, -5.6],
          [2.6, -5.6],
          [2.6, -3.2],
        ],
        '#C25F3C',
        INK,
        0.28,
      );
      ctx.beginPath();
      ctx.arc(0, -1.6, 2.9, Math.PI, 0);
      ctx.lineTo(2.9, 0);
      ctx.lineTo(-2.9, 0);
      ctx.closePath();
      ctx.fillStyle = '#F0B48A';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -0.9, 1.25, Math.PI, 0);
      ctx.lineTo(1.25, -0.1);
      ctx.lineTo(-1.25, -0.1);
      ctx.closePath();
      ctx.fillStyle = '#5C3519';
      ctx.fill();
      disc(ctx, 0, -0.55, 0.75, 0.45, '#FFB02E');
    },
  ],
  [
    PLACES.stall.x,
    PLACES.stall.z + 0.9,
    (ctx) => {
      for (const x of [-1.7, 1.7])
        line(
          ctx,
          [
            [x, 0],
            [x, -2.8],
          ],
          '#8A5633',
          0.32,
        );
      shape(
        ctx,
        [
          [-1.9, 0],
          [-1.9, -1.2],
          [1.9, -1.2],
          [1.9, 0],
        ],
        '#DDA56A',
        INK,
        0.26,
      );
      for (let n = 0; n < 6; n += 1)
        shape(
          ctx,
          [
            [-2.3 + n * 0.77, -2.4],
            [-1.9 + n * 0.63, -3.8],
            [-1.27 + n * 0.63, -3.8],
            [-1.53 + n * 0.77, -2.4],
          ],
          ['#FFD24A', '#FFF8EC'][n % 2],
          INK,
          0.16,
        );
      for (const [x, c] of [
        [-1.2, '#E0527B'],
        [-0.2, '#9B6BD6'],
        [0.9, '#FFD24A'],
      ])
        disc(ctx, x, -1.4, 0.34, 0.34, c, INK, 0.12);
    },
  ],
  [
    PLACES.board.x,
    PLACES.board.z + 0.4,
    (ctx) => {
      for (const x of [-1, 1])
        line(
          ctx,
          [
            [x, 0],
            [x, -2.6],
          ],
          '#8A5633',
          0.34,
        );
      shape(
        ctx,
        [
          [-1.5, -0.9],
          [-1.5, -2.9],
          [1.5, -2.9],
          [1.5, -0.9],
        ],
        '#3A4390',
        INK,
        0.28,
      );
      for (const [x, y, c] of [
        [-0.8, -2.1, '#FFF8EC'],
        [0.15, -1.8, '#FFE9A8'],
        [0.9, -2.2, '#FBD5DF'],
      ])
        shape(
          ctx,
          [
            [x - 0.34, y + 0.4],
            [x - 0.34, y - 0.4],
            [x + 0.34, y - 0.4],
            [x + 0.34, y + 0.4],
          ],
          c,
        );
    },
  ],
  [
    PLACES.gate.x,
    PLACES.gate.z + 0.4,
    (ctx) => {
      const half = PLACES.gate.width / 2;
      for (const x of [-half, half])
        line(
          ctx,
          [
            [x, 0],
            [x, -4.4],
          ],
          '#8A5633',
          0.42,
        );
      line(
        ctx,
        [
          [-half, -4.1],
          [half, -4.1],
        ],
        INK,
        0.2,
      );
      FLAGS.forEach((c, i) =>
        shape(
          ctx,
          [
            [-half + 0.35 + i * 1.75, -4.05],
            [-half + 1.75 + i * 1.75, -4.05],
            [-half + 1.05 + i * 1.75, -2.3],
          ],
          c,
          INK,
          0.14,
        ),
      );
    },
  ],
  [
    PLACES.tent.x,
    PLACES.tent.z + 1.2,
    (ctx) => {
      shape(
        ctx,
        [
          [-2.4, 0],
          [0, -3.4],
          [2.4, 0],
        ],
        '#F0A24E',
        INK,
        0.3,
      );
      shape(
        ctx,
        [
          [-0.7, 0],
          [0, -2.1],
          [0.7, 0],
        ],
        '#8F4E1C',
      );
    },
  ],
  [
    PLACES.tower.x,
    PLACES.tower.z + 1.8,
    (ctx) => {
      disc(ctx, 0, 0, 3.6, 1.2, '#B9B2CE', INK, 0.28);
      lighthouse(ctx, 0, -0.3, 0.92);
    },
  ],
  [
    STUDIO.x,
    STUDIO.z + 0.2,
    (ctx) => {
      for (const x of [-5.6, -1.7, 1.7, 5.8])
        line(
          ctx,
          [
            [x, 0],
            [x, -3],
          ],
          '#9C7A58',
          0.36,
        );
      line(
        ctx,
        [
          [-5.6, -2.7],
          [5.8, -2.7],
        ],
        INK,
        0.14,
      );
      [-4.7, -3.6, -2.6, 2.7, 3.8, 4.8].forEach((x, n) =>
        shape(
          ctx,
          [
            [x - 0.4, -1.5],
            [x - 0.4, -2.6],
            [x + 0.4, -2.6],
            [x + 0.4, -1.5],
          ],
          ['#FFF8EC', '#D4ECFB', '#FFE9A8'][n % 3],
          INK,
          0.14,
        ),
      );
      shape(
        ctx,
        [
          [-2, -2.9],
          [0, -3.9],
          [2, -2.9],
        ],
        '#8C9BF2',
        INK,
        0.24,
      );
    },
  ],
  [
    PLACES.sign.x,
    PLACES.sign.z,
    (ctx) => {
      line(
        ctx,
        [
          [0, 0],
          [0, -2.6],
        ],
        '#8A5633',
        0.34,
      );
      shape(
        ctx,
        [
          [-1.1, -1.6],
          [-1.1, -2.2],
          [0.9, -2.2],
          [1.3, -1.9],
          [0.9, -1.6],
        ],
        '#DDA56A',
        INK,
        0.18,
      );
    },
  ],
  [
    FIRE.x,
    FIRE.z,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(0, 0, 2.1, 0, TAU);
      ctx.setLineDash([1.2, 0.8]);
      ctx.strokeStyle = '#A56B42';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.setLineDash([]);
      shape(
        ctx,
        [
          [-0.75, 0.4],
          [-0.5, -0.7],
          [0, -1.7],
          [0.55, -0.7],
          [0.75, 0.4],
        ],
        '#F5792B',
        INK,
        0.2,
      );
      shape(
        ctx,
        [
          [-0.32, 0.3],
          [0, -0.8],
          [0.32, 0.3],
        ],
        '#FFD24A',
      );
    },
  ],
];
/** Flat things, below all that stands. */
function shoreline(ctx, boat) {
  const { jetty } = PLACES;
  const planks = [
    [jetty.x + 1.8, jetty.z],
    [jetty.x - jetty.length, jetty.z],
  ];
  line(ctx, planks, INK, 2.5);
  line(ctx, planks, '#DDA56A', 1.9);
  for (let x = jetty.x + 1; x > jetty.x - jetty.length; x -= 1.4)
    line(
      ctx,
      [
        [x, jetty.z - 0.9],
        [x, jetty.z + 0.9],
      ],
      '#B97D48',
      0.16,
    );
  disc(ctx, DECK.x, DECK.z, DECK.r, DECK.r * 0.92, '#DDA56A', INK, 0.34);
  disc(ctx, DECK.x, DECK.z, DECK.r * 0.62, DECK.r * 0.56, '#E9B882', '#B97D48', 0.2);
  // The spool of thread that gave the sewing room its place, and a needle in it.
  shape(
    ctx,
    [
      [DECK.x - 1.05, DECK.z + 0.6],
      [DECK.x - 1.05, DECK.z - 1.5],
      [DECK.x + 1.05, DECK.z - 1.5],
      [DECK.x + 1.05, DECK.z + 0.6],
    ],
    '#E0527B',
    INK,
    0.24,
  );
  for (const y of [-1.7, 0.6])
    line(
      ctx,
      [
        [DECK.x - 1.4, DECK.z + y],
        [DECK.x + 1.4, DECK.z + y],
      ],
      '#FFF8EC',
      0.55,
    );
  if (boat) boatAt(ctx, MOORING, boat);
}
function boatAt(ctx, { x, z, turn }, colour) {
  ctx.save();
  ctx.translate(x, z);
  ctx.rotate(Math.PI - turn);
  ctx.beginPath();
  ctx.moveTo(0, -3);
  ctx.quadraticCurveTo(1.7, -1, 1.35, 2.2);
  ctx.lineTo(-1.35, 2.2);
  ctx.quadraticCurveTo(-1.7, -1, 0, -3);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.3;
  ctx.stroke();
  for (const y of [-0.6, 1])
    line(
      ctx,
      [
        [-0.95, y],
        [0.95, y],
      ],
      '#FFF8EC',
      0.5,
    );
  ctx.restore();
}

const BAY = {
  sheet: { left: -46, right: 102, top: -94, bottom: 98 },
  /** Written on it, by whom, how large in metres. */
  notes: [
    { by: 'fluffi', x: -31, z: 14, size: 3, turn: -0.08, lines: ['Bester Teil', 'der Karte.'] },
    { by: 'hugo', x: 78, z: -72, size: 2.7, turn: 0.06, lines: ['Erstens: Wald.', 'Zweitens: Nüsse.'] },
    { by: 'pixel', x: 88, z: 4, size: 2.7, turn: 0, lines: ['1 Insel.', 'Nachgezählt.'] },
    { by: 'bolle', x: -26, z: -72, size: 2.9, turn: 0.05, lines: ['Riecht hier', 'nach Keks.'] },
    { by: 'funki', x: 88, z: 74, size: 2.7, turn: -0.07, lines: ['HIER ÜBE ICH', 'FLIEGEN!'] },
    { by: 'okto', x: 14, z: 89, size: 2.7, turn: 0.03, lines: ['Bitte stillhalten.'] },
  ],
  lines() {
    const { sheet } = this;
    const shore = netOf(sheet, 1.5, fromShore);
    const meadow = {
      ...shore,
      net: shore.net.map((v, n) => {
        const [x, z] = shore.at(n % shore.wide, Math.floor(n / shore.wide));
        return v - rim(x, z);
      }),
    };
    const height = {
      ...shore,
      net: shore.net.map((_, n) =>
        meadow.net[n] > 1 ? heightAt(...shore.at(n % shore.wide, Math.floor(n / shore.wide))) : 0,
      ),
    };
    const big = (loops) => loops.filter((loop) => loop.length > 16);
    return {
      sea: [-11, -5].map((level) => smooth(contours(shore, level))),
      shore: smooth(contours(shore, 0)),
      meadow: smooth(contours(meadow, 0)),
      rise: [1.2, 2.1, 3, 3.9].map((level) => smooth(big(contours(height, level)))),
    };
  },
  ground(ctx, { sea, shore, meadow, rise }, year) {
    fill(ctx, sea[0], '#B9E5F0');
    fill(ctx, sea[1], '#CFEFF4');
    fill(ctx, shore, '#F8E6BE', INK, 0.42);
    ctx.save();
    ctx.translate(0, 0.5);
    fill(ctx, meadow, year.hem);
    ctx.restore();
    fill(ctx, meadow, year.meadow, year.hem, 0.24);
    // Every metre of height is another sheet of paper, with a little shadow below it.
    rise.forEach((path, n) => {
      ctx.save();
      ctx.translate(0, 0.55);
      fill(ctx, path, year.hem);
      ctx.restore();
      fill(ctx, path, year.rise[n]);
    });
    for (const way of PATHS) line(ctx, way, year.way[0], 2.7);
    for (const way of PATHS) line(ctx, way, year.way[1], 2.15);
    for (let n = 0; n < 90; n += 1) {
      const [x, z] = [-20 + 104 * hash(n, 1), -76 + 158 * hash(n, 2)];
      const far = fromShore(x, z);
      if (far > 1 && far < 4) disc(ctx, x, z, 0.16 + 0.12 * hash(n, 3), 0.14, '#DBC08A');
    }
  },
  /** What stands there: [x, z, paint]. */
  standing(game, year, snow) {
    const { trees, bushes, lime } = game.shore.plants;
    const fruit = { spring: null, summer: null, autumn: '#E5483F', winter: null }[year.season];
    return [
      ...STANDING,
      ...trees.map(({ x, z, s, kind }) => [
        x,
        z,
        (ctx) =>
          kind === 'fir'
            ? fir(ctx, s * 0.86, year.fir, snow)
            : kind === 'birch'
              ? birch(ctx, s * 0.9, year.birch)
              : leafy(ctx, s * 0.86, year.fruit, fruit),
      ]),
      ...bushes.map(({ x, z, s }) => [x, z, (ctx) => bush(ctx, s * 1.05, year.bush)]),
      [lime?.x ?? PLACES.lime.x, (lime?.z ?? PLACES.lime.z) + 0.6, (ctx) => leafy(ctx, 2.15, year.birch, null)],
    ];
  },
  flat: (ctx) => {
    for (const player of Object.values(store.world.players)) beds(ctx, player);
    shoreline(ctx, store.self.boat ? '#E0527B' : null);
  },
  /** Places with a name: thing is what onfoot.js calls them, up is how high their picture is. */
  places: () => [
    { id: 'oven', name: 'Bolles Ofen', ...PLACES.oven, up: 5.6 },
    { id: 'stall', name: 'Gigis Stand', ...PLACES.stall, up: 4 },
    { id: 'board', name: 'Schwarzes Brett', ...PLACES.board, up: 3 },
    { id: 'deck', name: 'Nähstube', x: DECK.x, z: DECK.z, up: 3, low: 4 },
    { id: 'jetty', name: 'Boot', x: MOORING.x, z: MOORING.z + 1.6, up: 3, low: 2 },
    { id: 'person okto', name: 'Oktos Galerie', x: STUDIO.x, z: STUDIO.z, up: 4 },
    { id: 'garden', name: 'Dein Garten', x: GARDEN.x, z: GARDEN.z, up: 2, low: GARDEN.deep + 0.8, minor: true },
    { id: 'tower', name: 'Leuchtturm', ...PLACES.tower, up: 15, minor: true },
    { id: 'supper', name: 'Feuerstelle', ...FIRE, up: 2, low: 2.6, minor: true },
    { id: 'person flora', name: 'Floras Zelt', ...PLACES.tent, up: 3.4, minor: true },
    { id: 'lime', name: 'Alte Linde', ...PLACES.lime, up: 10, minor: true },
  ],
};

/* ------------------------------------------------------------------ an island that comes with a pack */

/** So much paper there is around the rim, in metres. There is more at the back, where things stand upright on it. */
const ROOM = { left: 15, right: 17.6, top: 23, bottom: 16.6 };
/** At least so much there is around whatever is drawn on the water, such as a slide that goes all the way around. */
const EDGE = 4;

/** The sea on a sheet: far out, towards the shore, and its waves. Where it is always night, the stars lie in it as well. */
const WATER = {
  day: { open: '#A6DBEB', shoals: ['#B9E5F0', '#CFEFF4'], waves: ['#FFFFFF', '#6FB9D6'] },
  night: { open: '#48549F', shoals: ['#5865B4', '#7280CA'], waves: ['#8F9ADC', '#37428A'], star: '#FFF3C4' },
};

/** What a pack says about an island, as a sheet. It counts from the middle of the island. */
function charted(id) {
  const {
    ground,
    night,
    places,
    tones,
    paper: { land },
  } = art.islands[id];
  const water = night ? WATER.night : WATER.day;
  const { x: X, z: Z, berth } = SITES[id];
  const about = content.islands[id];
  const inside = toRim(ground.rim);
  const drawn = GROUNDS[ground.kind];
  const corners = [...ground.rim, ...drawn.reach(ground)];
  const [xs, zs] = [corners.map(([x]) => x), corners.map(([, z]) => z)];
  const far = sizeOf(land.ground ?? []);
  /** The pennant has the colour of whoever put it up there. */
  const pens = () => ({ ink: INK, pennant: store.me.pennants.includes(id) ? store.self.flag.a : '#E2574C' });
  /** Is it to be seen today? Somebody may be out, and something may not have been brought yet. */
  const isThere = ({ who, brought }) => {
    if (who) {
      const { island, place } = rules.whereabouts(content, store.world, who) ?? {};
      return island === id && place !== 'away';
    }
    const list = brought && about.lists.find((one) => one.id === brought.list);
    const order = list?.orders.find((one) => one.id === brought.order);
    return !list || filled(store.world.islands[id], about, list, order);
  };
  const shown = () => land.stands.filter(isThere);
  const NAMES = {
    bell: { name: signsOf(id).called ?? nameOf(about.host) },
    swap: { name: signsOf(id).swap },
    list: { name: 'Liste' },
    mail: { name: 'Briefkasten', minor: true },
    mast: { name: 'Mast', minor: true },
    law: { name: 'Gesetz', minor: true },
  };
  return {
    sheet: {
      left: X + Math.min(Math.min(...xs) - ROOM.left, far.left - EDGE),
      right: X + Math.max(Math.max(...xs) + ROOM.right, far.right + EDGE),
      top: Z + Math.min(Math.min(...zs) - ROOM.top, far.top - EDGE),
      bottom: Z + Math.max(Math.max(...zs) + ROOM.bottom, far.bottom + EDGE),
    },
    water,
    notes: notesAt({ x: X, z: Z }, land.notes ?? []),
    lines() {
      const own = new DOMMatrix([1, 0, 0, 1, -X, -Z]);
      const paths = (net, levels) =>
        levels.map((level) => {
          const path = new Path2D();
          path.addPath(smooth(contours(net, level)), own);
          return path;
        });
      const net = netOf(this.sheet, 0.75, (x, z) => inside(x - X, z - Z));
      const lines = { sea: paths(net, drawn.sea), land: paths(net, drawn.land), up: [], down: [] };
      const hills = drawn.hills?.(ground);
      if (!hills) return lines;
      const high = netOf(this.sheet, 0.75, (x, z) => hills.at([x - X, z - Z]));
      const deep = { ...high, net: high.net.map((v) => -v) };
      return {
        ...lines,
        up: paths(high, hills.up),
        down: paths(
          deep,
          hills.down.map((v) => -v),
        ),
      };
    },
    ground(ctx, { sea, land: shore, up, down }, year) {
      ctx.save();
      ctx.translate(X, Z);
      sea.forEach((line, n) => fill(ctx, line, water.shoals[n]));
      drawn.paint(ctx, shore, { ground, year, up, down, tone: (name) => tones[name].light });
      if (land.ground) sketch(ctx, land.ground, pens());
      ctx.restore();
    },
    /** In one word, for whoever keeps a picture of it. */
    there: () => land.stands.map((one) => Number(isThere(one))).join(''),
    standing: () =>
      shown().map(({ at, sketch: shapes }) => [X + at[0], Z + at[1], (ctx) => sketch(ctx, shapes, pens())]),
    /** Whose picture is on it, so that nobody has to look for their sign. */
    drawn: () => new Set(shown().flatMap(({ who }) => who ?? [])),
    flat: (ctx) => boatAt(ctx, berth, '#E0527B'),
    places: () => [
      ...shown()
        .filter(({ of, who }, n, all) => NAMES[of] || (who && all.findIndex((one) => one.who === who) === n))
        .map(({ of, who, at, sketch: shapes }) => {
          const { top, bottom } = sizeOf(shapes);
          const up = 0.2 - top;
          if (who)
            return {
              id: `person ${who}`,
              name: nameOf(who),
              x: X + at[0],
              z: Z + at[1],
              up,
              low: bottom + 1.3,
              half: 5,
            };
          // Whatever is as tall as a mountain has its name well below its foot.
          return { id: of, ...NAMES[of], x: X + at[0], z: Z + places[of].body.at[1], up, low: up > 9 ? 2.9 : 0.6 };
        }),
      { id: 'quay', name: 'Boot', x: berth.x, z: berth.z, up: 3, low: 2.4 },
    ],
  };
}

/* ------------------------------------------------------------------ one island on its sheet */

/** Pixels for a metre of the picture that the small round map shows. */
const PPM = { bay: 6 };
const SMALL = 12;
const LANDS = { bay: BAY, ...Object.fromEntries(ABROAD.map((id) => [id, charted(id)])) };

export class Plat {
  #lines = null;
  #things = [];
  #stamp = '';
  #small = null;
  #drawn = '';

  /** isle: the island as it stands out there, see isle.js. */
  constructor(game, isle) {
    Object.assign(this, { game, isle, land: LANDS[isle.id] });
  }
  get sheet() {
    return this.land.sheet;
  }
  get notes() {
    return this.land.notes;
  }
  get water() {
    return this.land.water ?? WATER.day;
  }
  /** Is it dark out there, so that there is light in the windows? */
  get dark() {
    return this.game.shore.dusk > 0.7;
  }

  /** Looks at the island again. All that can change without a day going by has to be in the stamp. */
  look() {
    const { game, isle } = this;
    const { season } = rules.skyOver(content, store.world, isle.id);
    const snow = isle.id === 'bay' && season === 'winter' && game.weather.lying(isle.id) > 0.25;
    const { me } = store;
    const mine = isle.home
      ? Object.values(store.world.players).map(({ house, garden, owned }) => [house, garden, owned.length])
      : me.pennants;
    const stamp = JSON.stringify([
      season,
      snow,
      this.dark,
      isle.state.plots,
      isle.state.outdoors,
      this.land.there?.(),
      mine,
      [...isle.doors].map(([who, { home, awake }]) => [who, home, awake]),
    ]);
    if (stamp === this.#stamp) return;
    this.#stamp = stamp;
    this.year = { ...(snow ? YEAR.snow : YEAR[season]), season };
    this.snow = snow;
    const { dark } = this;
    this.#things = [
      ...this.land.standing(game, this.year, snow),
      // A house stands with its front on the ground, and its picture brings its own place along.
      ...isle.houses.map((home) => [0, home.at.z + R / 2 + 0.2, (ctx) => front(ctx, home, dark), true]),
      ...isle.plots
        .filter(({ sign, kind }) => sign !== 'none' && kind !== 'home')
        .map(({ lot, n, kind }) => [
          lot.x,
          lot.z + (kind === 'workshop' ? 0.6 : -4),
          (ctx) => {
            ctx.translate(0, kind === 'workshop' ? -0.6 : 4);
            plot(ctx, isle.state.plots[n].use);
          },
        ]),
    ].sort((a, b) => a[1] - b[1]);
  }

  /** The sheet with all that is on it, but without a word. view: what of it can be seen. */
  paint(ctx, view = this.sheet) {
    this.look();
    const { left, right, top, bottom } = this.sheet;
    this.#lines ??= this.land.lines();
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.fillStyle = this.water.open;
    ctx.fillRect(left, top, right - left, bottom - top);
    this.#waves(ctx);
    this.land.ground(ctx, this.#lines, this.year);
    if (this.isle.state.outdoors) designed(ctx, this.isle.state.outdoors);
    this.land.flat(ctx);
    for (const [x, z, paint, placed] of this.#things) {
      // Nothing is wider than a house or higher than the lighthouse.
      if (!placed && (x < view.left - 8 || x > view.right + 8 || z < view.top - 2 || z > view.bottom + 18)) continue;
      ctx.save();
      if (!placed) ctx.translate(x, z);
      paint(ctx);
      ctx.restore();
    }
    ctx.restore();
  }
  /** Water, as one draws it who has no more time for it. */
  #waves(ctx) {
    const {
      sheet: { left, right, top, bottom },
      water: { star, waves },
    } = this;
    const s = this.isle.id === 'bay' ? 1 : 0.5;
    const cell = 13 * s;
    ctx.lineWidth = 0.34 * s;
    for (let a = 0; left + a * cell < right; a += 1)
      for (let b = 0; top + b * cell < bottom; b += 1) {
        if (hash(a, b, 7) < 0.45) continue;
        const [x, z] = [left + (a + 0.2 + 0.6 * hash(a, b, 8)) * cell, top + (b + 0.2 + 0.6 * hash(a, b, 9)) * cell];
        if (star && hash(a, b, 11) > 0.6) {
          const r = 0.12 + 0.16 * hash(a, b, 12);
          disc(ctx, x, z, r, r, star);
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(x - 1.9 * s, z);
        ctx.quadraticCurveTo(x - 0.95 * s, z - 1.1 * s, x, z);
        ctx.quadraticCurveTo(x + 0.95 * s, z + 1.1 * s, x + 1.9 * s, z);
        ctx.strokeStyle = waves[hash(a, b, 10) > 0.35 ? 0 : 1];
        ctx.stroke();
      }
  }

  /** All that can change, in one word. Whoever keeps a picture knows by it when that is out of date. */
  get stamp() {
    this.look();
    return this.#stamp;
  }
  /** The same in one picture, as large as the round map needs it. It is painted again only when something has changed. */
  get small() {
    this.look();
    const { left, right, top, bottom } = this.sheet;
    const ppm = PPM[this.isle.id] ?? SMALL;
    if (this.#drawn !== this.#stamp) {
      this.#drawn = this.#stamp;
      this.#small ??= Object.assign(document.createElement('canvas'), {
        width: (right - left) * ppm,
        height: (bottom - top) * ppm,
      });
      const small = this.#small.getContext('2d');
      small.setTransform(ppm, 0, 0, ppm, -left * ppm, -top * ppm);
      this.paint(small);
    }
    return this.#small;
  }
  /** What the round map shows, with more water around it than there is on the sheet. */
  around(ctx) {
    const { left, right, top, bottom } = this.sheet;
    ctx.fillStyle = this.water.open;
    ctx.fillRect(left - 90, top - 90, right - left + 180, bottom - top + 180);
    ctx.drawImage(this.small, left, top, right - left, bottom - top);
  }

  /** Whose picture is on it. */
  get drawn() {
    return this.land.drawn?.() ?? new Set();
  }
  /** All that has a name: { id, name, x, z, up, low?, half?, minor?, who? }. half: half as wide as its picture. */
  get places() {
    const { isle } = this;
    const all = [...this.land.places()];
    if (isle.home)
      all.push({
        id: 'home',
        name: this.isle.home.plan.rooms().length > 1 || !isRoofless(isle.home.plan) ? 'Dein Haus' : 'Deine Kiste',
        x: isle.home.at.x,
        z: isle.home.at.z + footOf(isle.home),
        up: 7,
        own: true,
      });
    for (const [who, home] of isle.doors)
      all.push({
        id: `door ${who ?? 'nobody'}`,
        name: who ? nameOf(who) : 'Noch frei',
        who,
        x: home.at.x,
        z: home.at.z + footOf(home),
        up: 7,
      });
    for (const [who, home] of isle.friends)
      all.push({
        id: `door ${who}`,
        name: `${whose(who)} Haus`,
        x: home.at.x,
        z: home.at.z + footOf(home),
        up: 7,
      });
    for (const { lot, n, kind, craft } of isle.plots) {
      const use = isle.state.plots[n]?.use;
      if (!isle.state.plots[n] || kind === 'home') continue;
      const crop = use?.crop && text(content.crops[use.crop]).name;
      const name = !use
        ? 'Bauplatz'
        : kind === 'workshop'
          ? text(content.crafts[craft]).name
          : crop
            ? `Feld: ${crop}`
            : 'Feld';
      all.push({
        id: `plot ${n}`,
        name,
        x: lot.x,
        z: lot.z,
        up: 5,
        low: kind === 'workshop' ? 2.4 : kind === 'field' ? 3.4 : 5.2,
        minor: !use,
      });
    }
    return all;
  }
}
const isRoofless = (plan) => plan.rooms().every(([i, k, j]) => plan.isYard(i, k, j));
/** The island is never larger than this, for whoever wants to see all of it. */
export const WHOLE = { bay: ISLAND, homes: HOMES };
export { PAPER };
