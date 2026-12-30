/*
 * Okto's gallery on the southern beach: pictures on two lines between posts of driftwood, and in between the
 * place where Okto paints, with an easel, a tub for models that need water and a stump for all others.
 * Every creature has its sheet from the beginning. Until it has sat for Okto, there is only an outline on it.
 */
import * as THREE from 'three';
import { dice, FLAGS, picture, sheet, write } from '../bay.js';
import { content, text } from '../content.js';
import { ball, grid, Kit, limb, paint, plate, ring, slab, sweep, toon, turned, VEIL } from '../kit.js';
import { heightAt } from '../land.js';
import { art as drawn } from '../packs/art.js';
import { toneOf } from '../packs/draw.js';
import { isDrawn } from '../packs/wild.js';
import { COLUMNS, KEYS } from './portraits.js';
import { shot } from './shots.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

const [DRIFT, DRIFT_DARK, ROPE, PLANK, PEG] = [
  ['#C9A67E', '#9C7A58'],
  ['#B08C66', '#876646'],
  ['#EBDCB6', '#BFA97E'],
  ['#DDA56A', '#B97D48', 0.1],
  ['#E8C08C', '#BC8F5B'],
];
const [PAPER, CREAM, SHADE] = [
  ['#FFF8E9', '#D3C8D8'],
  ['#FFF8EC', '#E2D5BC'],
  ['#8C9BF2', '#6877CE', 0.1],
];
const [TIN, WATER, BERRY, SUN, STONE, GLASS] = [
  ['#CBD5E2', '#93A1BC', 0.6],
  ['#86D2EC', '#5DB2D8', 0.8],
  ['#E0527B', '#BC3A60', 0.2],
  ['#FFD24A', '#E5AE28', 0.2],
  ['#B9BDDB', '#9095C0'],
  ['#FFE9A0', '#FFD66B', 0, -1],
];

/** The posts from west to east, and what hangs between each of them and the next. */
const POSTS = [
  [32.5, 74.84],
  [36.66, 74.93],
  [39.76, 74.8],
  [43.9, 74.39],
  [46.66, 74.08],
  [47.78, 73.95],
];
/** How wide and high a sheet is, how far its upper edge is above the sand, and how high the posts are. */
const [WIDE, TALL, TOPS, HIGH] = [0.555, 0.67, [2.47, 1.56], 2.72];

/** The part of the line between two posts. at(s, y, out): s metres along, y above the sand, out towards the visitor. */
function span(n) {
  const [a, b] = [POSTS[n], POSTS[n + 1]].map(([x, z]) => V(x, heightAt(x, z), z));
  const long = Math.hypot(b.x - a.x, b.z - a.z);
  const along = V((b.x - a.x) / long, 0, (b.z - a.z) / long);
  const south = V(-along.z, 0, along.x);
  return {
    long,
    along,
    south,
    at: (s, y, out = 0) =>
      V(a.x + along.x * s + south.x * out, a.y + ((b.y - a.y) * s) / long + y, a.z + along.z * s + south.z * out),
    sag: (s, y) => y - 0.13 * (s / long) * (1 - s / long),
  };
}

const HOMES = { jetty: 'water', icehole: 'water', beach: 'beach' };
/** Which part of the gallery somebody hangs in. */
export const wingOf = (id) => HOMES[content.gallery.creatures.find((one) => one.id === id).at[0]] ?? 'meadow';
export const WINGS = [
  { id: 'water', post: 0 },
  { id: 'meadow', post: 2 },
  { id: 'beach', post: 3 },
].map((wing) => ({ ...wing, ids: KEYS.filter((id) => wingOf(id) === wing.id) }));

/** Okto's place under the awning, between the second and the third post. Its frame: x to the east, z towards the visitor. */
const middle = span(1);
const centre = middle.at(middle.long / 2, 0);
export const STUDIO = { x: centre.x, z: centre.z, turn: Math.atan2(-middle.along.z, middle.along.x) };
const inside = (u, v) => ({
  x: STUDIO.x + u * Math.cos(STUDIO.turn) + v * Math.sin(STUDIO.turn),
  z: STUDIO.z - u * Math.sin(STUDIO.turn) + v * Math.cos(STUDIO.turn),
});
const EASEL = { u: -1, v: 0.66, turn: 0.62 };
const TUB = { u: 1.03, v: 0.52 };
const STUMP = { u: 0.8, v: 1.27, high: 0.5 };
/** Where Okto sits, and where one stands to talk or to look. */
export const PAINTER = { ...inside(0.02, 0.62), face: STUDIO.turn };
export const VISITOR = inside(-0.1, 2.05);
/** Where one meets whoever comes for the light, and the side one sees both from. */
export const LANTERN = { stand: inside(2.6, 2.25), from: STUDIO.turn - 0.7 };

/* ------------------------------------------------------------------ what is on a sheet */

/** The frame that a sheet is drawn in. */
export const [CW, CH] = [192, 232];
/** Two washes for each haunt, as a brush would lay them. */
const WASH = {
  jetty: ['#BDE3F5', '#9ACDEB'],
  icehole: ['#D3E4F8', '#B4CFF0'],
  meadow: ['#D9EEB6', '#F7E7A2'],
  garden: ['#FBD2DF', '#DBEFC0'],
  lamp: ['#C9C4F2', '#F8E2A2'],
  snow: ['#DCE8FB', '#C3D6F4'],
  beach: ['#FADDB8', '#F7CDC2'],
};
/** Whoever lives where only a pack knows its way has the colours that it says. */
const washOf = (haunt) => WASH[haunt] ?? drawn.haunts[haunt].wash.map((name) => toneOf(drawn.haunts[haunt], name)[0]);
/** Everybody has a number, so that no two sheets are done with the same strokes. */
const numberOf = (id) => (isDrawn(id) ? KEYS.length + Object.keys(drawn.creatures).indexOf(id) : KEYS.indexOf(id));
const art = new Image();
art.src = 'img/tiere.webp';
const loaded = art.decode().then(
  () => true,
  () => false,
);
const cells = new Map();
/** The picture of somebody. outline: only as it was sketched, with a pencil. */
function cell(id, outline) {
  const key = `${id}${outline ? ' -' : ''}`;
  if (cells.has(key)) return cells.get(key);
  const own = isDrawn(id) ? shot('wild', id).canvas : null;
  const px = own?.width ?? art.naturalWidth / COLUMNS;
  const make = () => Object.assign(document.createElement('canvas'), { width: px, height: px });
  const plain = own ?? make();
  if (!own) {
    const n = KEYS.indexOf(id);
    plain.getContext('2d').drawImage(art, (n % COLUMNS) * px, Math.floor(n / COLUMNS) * px, px, px, 0, 0, px, px);
  }
  let out = plain;
  if (outline) {
    const tinted = (colour) => {
      const c = make();
      const ctx = c.getContext('2d');
      ctx.drawImage(plain, 0, 0);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = colour;
      ctx.fillRect(0, 0, px, px);
      return c;
    };
    out = make();
    const ctx = out.getContext('2d');
    const line = tinted('#AFA28E');
    for (let i = 0; i < 12; i += 1) ctx.drawImage(line, Math.cos((i / 12) * TAU) * 1.7, Math.sin((i / 12) * TAU) * 1.7);
    ctx.drawImage(tinted('#F0E5CF'), 0, 0);
  }
  cells.set(key, out);
  return out;
}
/** A sheet in the frame of 192 by 232. k: how far Okto has got with it, 0 only sketched, 1 done. */
export function leaf(ctx, id, k) {
  const creature = content.gallery.creatures.find((one) => one.id === id);
  const roll = dice(400 + numberOf(id) * 17);
  ctx.fillStyle = k > 0 ? '#FFFBF2' : '#FBF2DE';
  ctx.fillRect(0, 0, CW, CH);
  if (k > 0) {
    // A wash in slanted strokes, wet in wet.
    const tones = washOf(creature.at[0]);
    const strokes = 15;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < Math.min(1, k / 0.45) * strokes; i += 1) {
      const y = 24 + (i / (strokes - 1)) * 142;
      ctx.globalAlpha = 0.5 + 0.2 * roll();
      ctx.strokeStyle = tones[roll() < 0.62 ? 0 : 1];
      ctx.lineWidth = 17 + 8 * roll();
      ctx.beginPath();
      ctx.moveTo(24 + 14 * roll(), y + 8 * roll());
      ctx.quadraticCurveTo(96, y - 10 - 8 * roll(), 168 - 14 * roll(), y - 6 * roll());
      ctx.stroke();
    }
    ctx.restore();
  }
  const [x, y, size] = [13, 9, 166];
  if (!isDrawn(id) && !art.naturalWidth) return;
  if (k < 1) ctx.drawImage(cell(id, true), x, y, size, size);
  if (k > 0.35) {
    ctx.save();
    if (k < 1) {
      // The colour comes in bands, one stroke of the brush after the other.
      const bands = 7;
      const far = ((k - 0.35) / 0.65) * bands;
      ctx.beginPath();
      for (let i = 0; i < far; i += 1) {
        const [top, high, wide] = [
          y - 14 + (i * (size + 30)) / bands,
          (size + 34) / bands,
          Math.min(1, far - i) * (size + 24),
        ];
        ctx.moveTo(x - 10, top + 14);
        ctx.lineTo(x - 10 + wide, top);
        ctx.lineTo(x - 2 + wide, top + high * 0.6);
        ctx.lineTo(x - 10 + wide * 0.98, top + high + 2);
        ctx.lineTo(x - 10, top + high + 16);
        ctx.closePath();
      }
      ctx.clip();
    }
    ctx.drawImage(cell(id, false), x, y, size, size);
    ctx.restore();
  }
  if (k >= 1) {
    const { name } = text(creature);
    ctx.fillStyle = '#4A4F86';
    ctx.textAlign = 'center';
    ctx.font = '800 27px "Shantell Sans"';
    const wide = ctx.measureText(name).width;
    if (wide > CW - 20) ctx.font = `800 ${Math.floor((27 * (CW - 20)) / wide)}px "Shantell Sans"`;
    ctx.fillText(name, CW / 2, 212);
  }
}
/** Room for somebody who does not know it yet. */
function blank(ctx) {
  ctx.fillStyle = '#FBF2DE';
  ctx.fillRect(0, 0, CW, CH);
  ctx.strokeStyle = '#B9AC97';
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.arc(CW / 2, 92, 46, 0, TAU);
  ctx.moveTo(34, 214);
  ctx.quadraticCurveTo(38, 154, CW / 2, 152);
  ctx.quadraticCurveTo(CW - 38, 154, CW - 34, 214);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#B9AC97';
  ctx.textAlign = 'center';
  ctx.font = '800 54px "Shantell Sans"';
  ctx.fillText('?', CW / 2, 111);
}

/* ------------------------------------------------------------------ the sheets on the line */

/** Eels do not fit on a sheet: three narrow ones side by side, and a third of the eel on each. */
const STRIPS = {
  eel: [
    [0, 0.315],
    [0.343, 0.657],
    [0.685, 1],
  ],
};
/** All sheets of a list of places as two meshes, one with the pictures and one with the plain backs. */
function hung(places, texture) {
  const [columns, rows] = [2, 4];
  const [spots, uv, index, normal] = [[], [], [], []];
  for (const {
    strip: [u0, u1],
    cell: [cx, cy, cw, ch],
    part,
    s,
    y,
    lean,
    wide,
    tall,
    phase,
  } of places) {
    const first = spots.length;
    for (let j = 0; j <= rows; j += 1)
      for (let i = 0; i <= columns; i += 1) {
        const [u, v] = [u0 + ((u1 - u0) * i) / columns, j / rows];
        const [across, down] = [(u - (u0 + u1) / 2) * wide, v * tall];
        const off = ((u0 + u1) / 2 - 0.5) * wide + across * Math.cos(lean) - down * Math.sin(lean);
        spots.push({
          p: part.at(
            s + off,
            y - down * Math.cos(lean) - across * Math.sin(lean),
            0.012 + 0.014 * Math.cos((i / columns - 0.5) * Math.PI),
          ),
          south: part.south,
          v,
          phase: phase + i * 0.35,
        });
        uv.push(cx + cw * u, cy - ch * v);
        normal.push(
          part.south.x + part.along.x * (i / columns - 0.5) * 0.3,
          0.02,
          part.south.z + part.along.z * (i / columns - 0.5) * 0.3,
        );
        if (i < columns && j < rows) {
          const a = first + j * (columns + 1) + i;
          index.push(a, a + columns + 1, a + 1, a + 1, a + columns + 1, a + columns + 2);
        }
      }
  }
  const make = (sign) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(spots.length * 3), 3));
    geometry.setAttribute(
      'normal',
      new THREE.BufferAttribute(
        Float32Array.from(normal, (value) => value * sign),
        3,
      ),
    );
    geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    geometry.setIndex(sign > 0 ? index : index.map((_, n) => index[n - (n % 3) + [0, 2, 1][n % 3]]));
    paint(geometry, sign > 0 ? ['#FFFFFF', '#CBC4E2'] : PAPER);
    return geometry;
  };
  const front = new THREE.Mesh(make(1), toon({ map: texture, veil: true }));
  const back = new THREE.Mesh(make(-1), VEIL);
  front.castShadow = true;
  front.receiveShadow = true;
  back.receiveShadow = true;
  const [a, b] = [front, back].map(({ geometry }) => geometry.attributes.position);
  /** The wind takes them at the lower edge. */
  const move = (t, wind) => {
    spots.forEach(({ p, south, v, phase }, n) => {
      const out =
        v * v * (0.035 + 0.07 * wind) * Math.sin(t * (1.5 + wind * 0.5) + phase) +
        v * 0.012 * wind * Math.sin(t * 4.1 + phase * 2.3) +
        v * 0.03 * wind;
      a.setXYZ(n, p.x + south.x * out, p.y + out * out * 0.6, p.z + south.z * out);
      b.setXYZ(n, p.x + south.x * (out - 0.005), p.y + out * out * 0.6, p.z + south.z * (out - 0.005));
    });
    a.needsUpdate = true;
    b.needsUpdate = true;
  };
  move(0, 1);
  for (const { geometry } of [front, back]) {
    geometry.computeBoundingSphere();
    geometry.boundingSphere.radius += 0.4;
  }
  return { meshes: [front, back], move };
}

/* ------------------------------------------------------------------ what it is built of */

function posts(kit) {
  POSTS.forEach(([x, z], n) => {
    const y = heightAt(x, z);
    const roll = dice(60 + n);
    const bend = () => (roll() - 0.5) * 0.1;
    const top = HIGH + (n % 2 ? 0.06 : -0.04);
    kit.add(
      sweep(
        [
          [x + bend(), y - 0.35, z + bend()],
          [x + bend() * 0.5, y + 0.8, z + bend() * 0.5],
          [x + bend() * 0.6, y + 1.8, z],
          [x, y + top, z],
        ],
        [0.09, 0.075, 0.066, 0.056],
        { seg: 9, rows: 9, caps: true },
      ),
      n % 2 ? DRIFT : DRIFT_DARK,
    );
    // The stub of a branch, and stones around the foot.
    kit.add(
      limb(
        [x, y + 1.3 + roll(), z],
        [x + (roll() < 0.5 ? -0.13 : 0.13), y + 1.45 + roll() * 0.9, z + 0.05],
        0.03,
        0.018,
        7,
      ),
      n % 2 ? DRIFT : DRIFT_DARK,
    );
    for (let i = 0; i < 4; i += 1) {
      const a = i * 1.7 + n;
      const r = 0.07 + 0.05 * roll();
      kit.add(ball(r * 1.2, r * 0.8, r, 8), STONE, {
        p: [
          x + Math.sin(a) * 0.17,
          heightAt(x + Math.sin(a) * 0.17, z + Math.cos(a) * 0.17) + r * 0.3,
          z + Math.cos(a) * 0.17,
        ],
        r: [0, a * 60, 0],
      });
    }
    kit.add(plate('M0,-0.13 L0.36,0 L0,0.13 Z', 0.018, 0.005, 3), FLAGS[n % FLAGS.length], {
      p: [x + 0.05, y + top - 0.16, z],
      r: [0, 14 + n * 9, -4],
    });
  });
}
const rope = (kit, part, y, from = 0, to = part.long) =>
  kit.add(
    sweep(
      Array.from({ length: 7 }, (_, i) =>
        part.at(from + ((to - from) * i) / 6, part.sag(from + ((to - from) * i) / 6, y)),
      ),
      0.0105,
      { rows: 14, seg: 6 },
    ),
    ROPE,
  );
const peg = (kit, part, s, y) =>
  kit.add(slab(0.024, 0.082, 0.034, 0.008, 0.005, 1), PEG, {
    p: part.at(s, y - 0.012, 0.012).toArray(),
    r: [0, (Math.atan2(-part.along.z, part.along.x) * 180) / Math.PI, 0],
  });

/** The awning of an old sail, in the frame of the studio. floor(u, v): the sand there. */
const cloth = (u, v) =>
  2.56 - 0.15 * v - 0.07 * Math.sin(Math.min(1, v / 1.6) * Math.PI) - 0.05 * Math.cos((u / 1.5) * (Math.PI / 2));
function studio(kit, floor) {
  const stripes = 9;
  const [wide, deep] = [1.5, 1.62];
  for (let n = 0; n < stripes; n += 1) {
    const [x0, x1] = [-wide + (2 * wide * n) / stripes, -wide + (2 * wide * (n + 1)) / stripes];
    const tone = n % 2 ? CREAM : SHADE;
    const lay = (u, v) => V(x0 + (x1 - x0) * v, cloth(x0 + (x1 - x0) * v, 0.02 + deep * u), 0.02 + deep * u);
    kit.add(grid(lay, 9, 1, { exact: true }), tone).add(
      grid((u, v) => lay(u, v).add(V(0, -0.012, 0)), 9, 1, { exact: true, inside: true }),
      tone,
    );
    const w = x1 - x0 - 0.008;
    kit.add(plate(`M${-w / 2},0 L${w / 2},0 L${w / 2},0.09 Q0,0.2 ${-w / 2},0.09 Z`, 0.014, 0.004, 5), tone, {
      p: [(x0 + x1) / 2, cloth((x0 + x1) / 2, deep) + 0.004, deep + 0.024],
      r: [-5, 0, 0],
    });
  }
  for (const s of [-1, 1]) {
    const [u, v] = [s * 1.47, deep - 0.02];
    kit
      .add(limb([u, floor(u, v) - 0.3, v], [u - s * 0.015, cloth(u, v) + 0.03, v], 0.042, 0.034, 9), DRIFT)
      .add(ball(0.05, 0.05, 0.05, 10), SUN, { p: [u - s * 0.015, cloth(u, v) + 0.06, v] });
    kit
      .add(limb([u, cloth(u, v) + 0.01, v], [s * 1.95, floor(s * 1.95, 2.2), 2.2], 0.008, 0.008, 5), ROPE)
      .add(
        limb(
          [s * 1.98, floor(s * 1.95, 2.2) - 0.1, 2.24],
          [s * 1.93, floor(s * 1.95, 2.2) + 0.12, 2.18],
          0.022,
          0.016,
          6,
        ),
        DRIFT_DARK,
      );
  }
  /* a lantern at the eastern pole */
  const lamp = [1.27, 1.86, deep - 0.05];
  kit
    .add(limb([1.45, 2.24, deep - 0.04], [lamp[0], 2.22, lamp[2]], 0.012, 0.012, 6), DRIFT_DARK)
    .add(limb([lamp[0], 2.22, lamp[2]], [lamp[0], 2.1, lamp[2]], 0.006, 0.006, 5), ROPE);
  kit
    .add(
      turned(
        [
          [0, 0],
          [0.075, 0],
          [0.075, 0.03],
          [0, 0.03],
        ],
        12,
      ),
      SHADE,
      { p: lamp },
    )
    .add(
      turned(
        [
          [0, 0.03],
          [0.058, 0.03],
          [0.062, 0.1],
          [0.058, 0.175],
          [0, 0.175],
        ],
        12,
      ),
      GLASS,
      { p: lamp },
    )
    .add(
      turned(
        [
          [0.085, 0.17],
          [0.075, 0.195],
          [0.03, 0.24],
          [0, 0.245],
        ],
        12,
      ),
      SHADE,
      { p: lamp },
    );

  /* the easel */
  const easel = new Kit();
  const y0 = floor(EASEL.u, EASEL.v);
  for (const s of [-1, 1]) easel.add(limb([s * 0.36, y0 - 0.06, 0.2], [s * 0.05, 1.72, -0.1], 0.028, 0.022, 8), PLANK);
  easel
    .add(limb([0, y0 - 0.06, -0.52], [0, 1.66, -0.12], 0.026, 0.022, 8), PLANK)
    .add(limb([-0.25, 0.52, 0.12], [0.25, 0.52, 0.12], 0.018, 0.018, 7), PLANK);
  easel
    .add(slab(0.68, 0.035, 0.085, 0.012, 0.008, 1), PLANK, { p: [0, 0.745, 0.115] })
    .add(slab(0.1, 0.05, 0.05, 0.012, 0.008, 1), DRIFT_DARK, { p: [0, 1.5, 0] });
  easel.add(slab(0.61, 0.74, 0.03, 0.01, 0.008, 1), CREAM, { p: [0, 1.13, 0.05], r: [-9, 0, 0] });
  for (const part of easel.parts)
    kit.add(
      part,
      (() => {
        const { tone, shade, fx } = part.attributes;
        let i = 0;
        return () => {
          const out = [
            new THREE.Color().fromBufferAttribute(tone, i),
            new THREE.Color().fromBufferAttribute(shade, i),
            fx.getX(i),
            fx.getY(i),
          ];
          i += 1;
          return out;
        };
      })(),
      { p: [EASEL.u, 0, EASEL.v], r: [0, (EASEL.turn * 180) / Math.PI, 0] },
    );

  /* a tin tub with two handles, for models that need water */
  const wet = { p: [TUB.u, floor(TUB.u, TUB.v), TUB.v], s: [1, 1, 0.72] };
  kit.add(
    turned(
      [
        [0.001, 0.02],
        [0.39, 0.02],
        [0.4, 0.05],
        [0.47, 0.37],
        [0.492, 0.385],
        [0.49, 0.41],
        [0.462, 0.41],
        [0.45, 0.37],
        [0.41, 0.18],
        [0.001, 0.18],
      ],
      34,
    ),
    TIN,
    wet,
  );
  kit.add(
    turned(
      [
        [0.445, 0.24],
        [0.47, 0.235],
        [0.474, 0.255],
        [0.449, 0.26],
      ],
      34,
    ),
    TIN,
    wet,
  );
  kit.add(
    turned(
      [
        [0.001, 0.32],
        [0.449, 0.325],
        [0.449, 0.338],
        [0.43, 0.333],
        [0.001, 0.335],
      ],
      30,
    ),
    WATER,
    wet,
  );
  for (const s of [-1, 1])
    kit.add(ring(0.075, 0.014, 14, 7, Math.PI), TIN, {
      p: [TUB.u + s * 0.49, floor(TUB.u, TUB.v) + 0.34, TUB.v],
      r: [0, 90, 0],
    });

  /* a stump with a cushion, for all others */
  const y1 = floor(STUMP.u, STUMP.v);
  const top = y1 + STUMP.high - 0.075;
  kit.add(
    turned(
      [
        [0.001, -0.1],
        [0.25, -0.1],
        [0.21, 0.05],
        [0.18, 0.2],
        [0.185, STUMP.high - 0.1],
        [0.17, STUMP.high - 0.075],
        [0.001, STUMP.high - 0.07],
      ],
      18,
    ),
    DRIFT_DARK,
    { p: [STUMP.u, y1, STUMP.v] },
  );
  kit
    .add(ball(0.2, 0.052, 0.2, 18), BERRY, { p: [STUMP.u, top + 0.035, STUMP.v] })
    .add(ring(0.195, 0.012, 26, 6), SUN, { p: [STUMP.u, top + 0.035, STUMP.v], r: [90, 0, 0] });

  /* pots of paint in a crate */
  const [u, v] = [-0.55, 1.34];
  const y2 = floor(u, v);
  for (const s of [-1, 1])
    kit
      .add(slab(0.44, 0.17, 0.02, 0.008, 0.005, 1), PLANK, { p: [u, y2 + 0.09, v + s * 0.13] })
      .add(slab(0.02, 0.17, 0.24, 0.008, 0.005, 1), PLANK, { p: [u + s * 0.21, y2 + 0.09, v] });
  [
    ['#E0527B', '#BC3A60'],
    ['#27BFB0', '#1FA79B'],
    ['#FFD24A', '#E5AE28'],
  ].forEach((tone, n) => {
    const x = u - 0.135 + n * 0.135;
    kit
      .add(
        turned(
          [
            [0.001, 0],
            [0.055, 0],
            [0.055, 0.21],
            [0.049, 0.21],
            [0.047, 0.19],
            [0.001, 0.19],
          ],
          14,
        ),
        CREAM,
        { p: [x, y2 + 0.02, v] },
      )
      .add(
        turned(
          [
            [0.054, 0.12],
            [0.0575, 0.13],
            [0.057, 0.2],
            [0.05, 0.202],
            [0.001, 0.2],
          ],
          14,
        ),
        tone,
        { p: [x, y2 + 0.02, v] },
      );
    if (n !== 1) return;
    for (const [dx, dz] of [
      [-0.02, 0.05],
      [0.04, 0.02],
    ])
      kit
        .add(limb([x, y2 + 0.16, v], [x + dx * 2, y2 + 0.46, v + dz], 0.008, 0.007, 6), DRIFT_DARK)
        .add(ball(0.015, 0.032, 0.015, 8), n ? BERRY : SUN, { p: [x + dx * 2.1, y2 + 0.48, v + dz * 1.05] });
  });
}

/* ------------------------------------------------------------------ all of it */

export class Gallery {
  /** What is being painted right now does not hang on the line yet. */
  hold = new Set();
  shown = new Map();
  /** Who sits at the easel: a creature of fauna/index.js. */
  model = null;
  near = false;

  constructor() {
    const group = new THREE.Group();
    this.group = group;
    const kit = new Kit();
    posts(kit);
    // Pictures: one atlas for all, and a place on the line for each.
    const rows = Math.ceil(KEYS.length / COLUMNS);
    this.canvas = Object.assign(document.createElement('canvas'), { width: COLUMNS * CW, height: rows * CH });
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    const places = [];
    this.slots = new Map();
    for (const { id: wing, post, ids } of WINGS) {
      const part = span(post);
      const columns = Math.ceil(ids.length / 2);
      const pitch = (part.long - 0.12) / columns;
      for (const y of TOPS) rope(kit, part, y);
      ids.forEach((id, k) => {
        const n = KEYS.indexOf(id);
        const roll = dice(900 + n * 7);
        const row = Math.floor(k / columns);
        const s = 0.06 + pitch * ((k % columns) + 0.5);
        const y = part.sag(s, TOPS[row]) + 0.012;
        this.slots.set(id, { wing, at: part.at(s, y - TALL / 2), south: part.south });
        const inset = 1.5;
        const rect = [
          ((n % COLUMNS) * CW + inset) / this.canvas.width,
          1 - (Math.floor(n / COLUMNS) * CH + inset) / this.canvas.height,
          (CW - 2 * inset) / this.canvas.width,
          (CH - 2 * inset) / this.canvas.height,
        ];
        for (const strip of STRIPS[id] ?? [[0, 1]]) {
          places.push({
            strip,
            cell: rect,
            part,
            s,
            y,
            lean: (roll() - 0.5) * (STRIPS[id] ? 0.1 : 0.05),
            wide: WIDE,
            tall: TALL,
            phase: n * 1.7 + strip[0] * 3,
          });
          const mid = ((strip[0] + strip[1]) / 2 - 0.5) * WIDE;
          for (const off of STRIPS[id] ? [0] : [-0.2, 0.2]) peg(kit, part, s + mid + off, y);
        }
      });
    }
    this.sheets = hung(places, this.texture);
    // The last sheet is a little larger, and for somebody else.
    const end = span(4);
    const [bw, bh] = [0.86, 1.04];
    rope(kit, end, 2.44);
    this.mine = picture(CW, CH, blank, { scale: 1.5 });
    this.last = hung(
      [
        {
          strip: [0, 1],
          cell: [0, 1, 1, 1],
          part: end,
          s: end.long / 2,
          y: end.sag(end.long / 2, 2.44) + 0.012,
          lean: 0.02,
          wide: bw,
          tall: bh,
          phase: 2,
        },
      ],
      this.mine,
    );
    this.you = { at: end.at(end.long / 2, 1.9), south: end.south };
    for (const off of [-0.32, 0.32]) peg(kit, end, end.long / 2 + off, end.sag(end.long / 2, 2.44) + 0.012);

    const place = new THREE.Group();
    const y0 = heightAt(STUDIO.x, STUDIO.z);
    const floor = (u, v) => {
      const { x, z } = inside(u, v);
      return heightAt(x, z) - y0;
    };
    const things = new Kit();
    studio(things, floor);
    place.add(things.mesh([0, 0, 0], VEIL));
    place.position.set(STUDIO.x, y0, STUDIO.z);
    place.rotation.y = STUDIO.turn;
    const sign = sheet(
      1.36,
      0.3,
      picture(
        1.36,
        0.3,
        (ctx, w, h) => {
          ctx.fillStyle = '#8A5633';
          ctx.beginPath();
          ctx.roundRect(0.005, 0.005, w - 0.01, h - 0.01, 0.05);
          ctx.fill();
          ctx.fillStyle = '#E9B679';
          ctx.beginPath();
          ctx.roundRect(0.022, 0.02, w - 0.044, h - 0.044, 0.038);
          ctx.fill();
          ctx.fillStyle = '#4A2F6B';
          write(ctx, 'Oktos Galerie', w / 2, 0.207, 0.185, { most: w - 0.12, align: 'center' });
        },
        { scale: 340 },
      ),
      { shade: '#C9BFDC', veil: true, transparent: true },
    );
    sign.position.set(0, cloth(0, 1.62) - 0.03, 1.675);
    sign.rotation.set(-0.05, 0, 0.012);
    place.add(sign);
    /* the picture on the easel */
    this.board = Object.assign(document.createElement('canvas'), { width: CW * 1.5, height: CH * 1.5 });
    this.board.getContext('2d').scale(1.5, 1.5);
    this.work = new THREE.CanvasTexture(this.board);
    this.work.colorSpace = THREE.SRGBColorSpace;
    this.work.anisotropy = 8;
    const work = sheet(WIDE, TALL, this.work, { shade: '#CBC4E2', transparent: false, veil: true });
    const holder = new THREE.Group();
    holder.position.set(EASEL.u, 0, EASEL.v);
    holder.rotation.y = EASEL.turn;
    work.position.set(0, 1.133, 0.0695);
    work.rotation.x = -9 * (Math.PI / 180);
    holder.add(work);
    place.add(holder);
    /** Where the models are, in the frame of the studio. */
    this.seat = new THREE.Group();
    place.add(this.seat);
    this.place = place;
    this.floor = floor;

    const frame = kit.mesh([0, 0, 0], VEIL);
    group.add(frame, place, ...this.sheets.meshes, ...this.last.meshes);
    // What hangs on a line does not have to reach the ground: check/schritte/stand.cjs leaves it out.
    for (const one of [frame, ...this.sheets.meshes, ...this.last.meshes]) one.userData.aloft = true;
    this.lamp = place.localToWorld(V(1.27, 1.95, 1.57));
    this.painted(null);
  }

  /** What one bumps into. */
  get solid() {
    const circle = (u, v, r) => ({ ...inside(u, v), r });
    return {
      circles: [
        ...POSTS.map(([x, z]) => ({ x, z, r: 0.16 })),
        circle(EASEL.u, EASEL.v, 0.42),
        circle(TUB.u, TUB.v, 0.46),
        circle(STUMP.u, STUMP.v, 0.24),
        circle(-0.55, 1.34, 0.24),
        circle(-1.47, 1.6, 0.12),
        circle(1.47, 1.6, 0.12),
      ],
      boxes: [0, 2, 3, 4].map((n) => {
        const { long, along, at } = span(n);
        const { x, z } = at(long / 2, 0);
        return { place: { x, z, turn: Math.atan2(-along.z, along.x) }, x: 0, z: 0, w: long / 2, d: 0.08 };
      }),
    };
  }

  /** Draws what has changed. has: whose portrait hangs here. */
  refresh(has) {
    loaded.then(() => {
      const ctx = this.canvas.getContext('2d');
      let fresh = false;
      KEYS.forEach((id, n) => {
        const k = has.includes(id) && !this.hold.has(id) ? 1 : 0;
        if (this.shown.get(id) === k) return;
        this.shown.set(id, k);
        fresh = true;
        ctx.save();
        ctx.translate((n % COLUMNS) * CW, Math.floor(n / COLUMNS) * CH);
        ctx.beginPath();
        ctx.rect(0, 0, CW, CH);
        ctx.clip();
        leaf(ctx, id, k);
        ctx.restore();
      });
      if (fresh) this.texture.needsUpdate = true;
    });
  }
  /** What stands on the easel: somebody's portrait, as far as Okto has got, or an empty sheet. */
  painted(id, k = 1) {
    const ctx = this.board.getContext('2d');
    const step = `${id} ${k.toFixed(2)}`;
    if (this.step === step) return;
    this.step = step;
    if (id)
      loaded.then(() => {
        if (this.step !== step) return;
        leaf(ctx, id, k);
        this.work.needsUpdate = true;
      });
    else {
      ctx.fillStyle = '#FFFBF2';
      ctx.fillRect(0, 0, CW, CH);
      this.work.needsUpdate = true;
    }
  }
  /** The portrait of the child: a drawing of 192 by 232, or null as long as there is none. */
  portrait(draw) {
    const ctx = this.mine.image.getContext('2d');
    ctx.save();
    if (draw) draw(ctx, CW, CH);
    else blank(ctx);
    ctx.restore();
    this.mine.needsUpdate = true;
  }
  /** Puts somebody on the stump or into the tub, or nobody. */
  sit(creature, wet = false) {
    if (this.model === creature) return;
    this.seat.clear();
    this.model = creature;
    if (!creature) return;
    const at = wet ? TUB : STUMP;
    this.seat.position.set(at.u, this.floor(at.u, at.v) + (wet ? 0.44 : STUMP.high - 0.005), at.v);
    this.seat.rotation.y = wet ? -0.75 : -0.5;
    creature.group.position.set(0, 0, 0);
    creature.group.rotation.set(0, 0, 0);
    creature.group.scale.setScalar(1);
    this.seat.add(creature.group);
  }
  /** Where the model is, in the world. */
  get model3() {
    return this.seat.getWorldPosition(V(0, 0, 0));
  }
  move(t, wind, at) {
    this.near = Math.hypot(at.x - STUDIO.x, at.z - STUDIO.z) < 60;
    if (!this.near) return;
    this.sheets.move(t, wind);
    this.last.move(t, wind);
    this.model?.live({ t, wild: 0 });
  }
}
