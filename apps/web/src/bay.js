/*
 * What stands in the bay. Shapes and colours follow the backdrops of Plauderkiste: the box room,
 * the bakery, the garden and the cutter in the harbour. Metres; every builder returns a group.
 */
import * as THREE from 'three';
import {
  BEND_GLSL,
  Body,
  ball,
  grid,
  ink,
  Kit,
  limb,
  OPEN,
  paint,
  plate,
  put,
  quality,
  ring,
  slab,
  sweep,
  toon,
  turned,
  VEIL,
  world,
} from './kit.js';
import { fromShore, heightAt, isMeadow, PLACES, smooth, toPaths } from './land.js';

const TAU = Math.PI * 2;
export const WOOD = ['#DDA56A', '#C98A52'];
export const PLANK = ['#C98A52', '#A56B42'];
export const TIMBER = ['#A56B42', '#8A5633'];
const CREAM = ['#FFF8EC', '#E9DEC9'];
const BERRY = ['#E0527B', '#C63E68'];
const NAVY = ['#3A4390', '#2C3372'];
const TEAL = ['#27BFB0', '#1FA79B'];
const SUN = ['#FFD24A', '#F2B92E'];
const LAVENDER = ['#8C9BF2', '#6F7FE0'];
const LEAF = ['#5DBB78', '#3D9467'];
const LEAF_DARK = ['#4BAA6B', '#33855B'];
const ROCK = ['#A9AED0', '#8E93B8'];

/** The colours of the pennants, in the order of the drawings. */
export const FLAGS = [SUN, BERRY, CREAM, TEAL, LAVENDER];

/** Pseudo-random numbers that are the same on every visit. */
export function dice(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const board = (w, h, d, edge = 0.02) => slab(w, h, d, edge * 1.5, edge, 1, 1);
function group(place, ...meshes) {
  const g = new THREE.Group();
  g.add(...meshes);
  if (place) {
    g.position.set(place.x, place.y ?? heightAt(place.x, place.z), place.z);
    g.rotation.y = place.turn ?? 0;
  }
  return g;
}

/* ------------------------------------------------------------------ pictures and letters */

export function picture(width, height, draw, { scale = 128 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
const LARGE = 200;
/** How large letters can be so that none of these lines gets wider than "most". */
export function fitting(ctx, lines, size, most, font = '800 # "Shantell Sans"') {
  ctx.font = font.replace('#', `${LARGE}px`);
  return Math.min(size, ...lines.map((line) => (most * LARGE) / ctx.measureText(line).width));
}
/**
 * Writes on a picture. size: of the letters, in metres. most: how wide the line may get, a longer one gets smaller.
 * Some systems measure letters in whole pixels only, and tiny ones get too wide then. So they are set large and drawn small.
 */
export function write(ctx, text, x, y, size, { most = Infinity, align = 'left', font } = {}) {
  ctx.save();
  const k = fitting(ctx, [text], size, most, font) / LARGE;
  ctx.textAlign = align;
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}
/** A flat picture in the room, lit in two tones like everything else. */
export function sheet(
  width,
  height,
  texture,
  { shade = '#CFC6E4', transparent = true, side = THREE.FrontSide, wave = 0, glow = 0, veil = false } = {},
) {
  const geometry = new THREE.PlaneGeometry(width, height, 8, 4);
  paint(geometry, ['#FFFFFF', shade, 0, glow]);
  const mesh = new THREE.Mesh(
    geometry,
    toon({ map: texture, transparent, cut: transparent ? 0.02 : 0, side, wave, veil }),
  );
  mesh.receiveShadow = true;
  return mesh;
}

/* ------------------------------------------------------------------ the crate that washed ashore */

export function crate() {
  const W = 5.4;
  const H = 3.3;
  const D = 3.7;
  const T = 0.14;
  const kit = new Kit();
  // Outside: planks with battens and a brace, as on the box in the harbour. Inside: the lavender wall.
  const wall = (w, h, tones, place) => {
    const n = Math.round(w / 0.62);
    for (let i = 0; i < n; i += 1) {
      const x = -w / 2 + (w / n) * (i + 0.5);
      const g = board(w / n - 0.012, h, T / 2, 0.014);
      kit.add(put(g, { p: [x, 0, place.z ?? 0] }), tones, { p: place.p, r: place.r });
    }
  };
  const INSIDE = ['#AEB8F2', '#8E9AE3'];
  const JOINT = ['#8E9AE3', '#7B88D8'];
  for (const [w, p, r] of [
    [W, [0, H / 2, -D / 2], [0, 0, 0]],
    [D, [-W / 2, H / 2, 0], [0, 90, 0]],
    [D, [W / 2, H / 2, 0], [0, -90, 0]],
  ]) {
    wall(w, H, INSIDE, { p, r, z: T / 4 + 0.012 });
    wall(w, H, WOOD, { p, r, z: -T / 4 - 0.012 });
    kit.add(put(board(w - 0.04, H - 0.02, 0.05, 0.004), { p: [0, 0, 0.012] }), JOINT, { p, r });
    kit.add(put(board(w - 0.04, H - 0.02, 0.05, 0.004), { p: [0, 0, -0.012] }), TIMBER, { p, r });
  }
  // Battens around the outside.
  for (const x of [-W / 2 - 0.02, W / 2 + 0.02]) {
    for (const y of [0.16, H - 0.16])
      kit.add(board(D + 0.1, 0.3, 0.08), PLANK, { p: [x * 1.022, y, 0], r: [0, 90, 0] });
    for (const z of [-D / 2 + 0.12, D / 2 - 0.12])
      kit.add(board(0.3, H, 0.09), PLANK, { p: [x * 1.024, H / 2, z], r: [0, 90, 0] });
    const brace = put(board(Math.hypot(D - 0.5, H - 0.6), 0.26, 0.07), {
      r: [0, 0, (Math.atan2(H - 0.6, D - 0.5) * 180) / Math.PI],
    });
    kit.add(brace, PLANK, { p: [x * 1.017, H / 2, 0], r: [0, 90, 0] });
  }
  for (const s of [-1, 1]) kit.add(board(0.26, H, 0.26, 0.03), PLANK, { p: [(s * W) / 2, H / 2, D / 2 - 0.02] });
  kit.add(board(W + 0.3, 0.28, 0.3, 0.03), PLANK, { p: [0, H + 0.02, D / 2] });
  kit.add(board(W + 0.3, 0.28, 0.3, 0.03), PLANK, { p: [0, H + 0.02, -D / 2] });
  // Roof, floor, and the lid that fell open and became the porch.
  for (let i = 0; i < 9; i += 1)
    kit.add(board(W / 9 - 0.012, 0.1, D + 0.24, 0.014), WOOD, { p: [-W / 2 + (W / 9) * (i + 0.5), H + 0.16, 0] });
  kit.add(board(W - 0.04, 0.06, D + 0.2, 0.004), TIMBER, { p: [0, H + 0.13, 0] });
  kit.add(board(W - 0.06, 0.05, D - 0.02, 0.004), TIMBER, { p: [0, 0.03, 0] });
  kit.add(board(W - 0.06, 0.04, 2.06, 0.004), TIMBER, { p: [0, 0.0, D / 2 + 1.02], r: [4.2, 0, 0] });
  for (let i = 0; i < 7; i += 1)
    kit.add(board(W - 0.05, 0.1, D / 7 - 0.01, 0.012), ['#E8B877', '#CF9A5C'], {
      p: [0, 0.06, -D / 2 + (D / 7) * (i + 0.5)],
    });
  for (let i = 0; i < 9; i += 1)
    kit.add(board(W / 9 - 0.012, 0.08, 2.1, 0.014), WOOD, {
      p: [-W / 2 + (W / 9) * (i + 0.5), 0.02, D / 2 + 1.02],
      r: [4.2, 0, 0],
    });
  for (const z of [0.35, 1.75])
    kit.add(board(W, 0.07, 0.24, 0.014), PLANK, { p: [0, 0.1 - z * 0.07, D / 2 + z], r: [4.2, 0, 0] });
  kit.add(board(W, 0.16, 0.05, 0.01), ['#7F8CF0', '#6473D8'], { p: [0, 0.19, -D / 2 + 0.1] });

  // The rug with its dots.
  const rug = [-0.1, 0.12, 0.35];
  kit.add(
    turned(
      [
        [0, 0],
        [1.34, 0],
        [1.36, 0.02],
        [1.34, 0.035],
        [0, 0.035],
      ],
      48,
    ),
    BERRY,
    { p: rug, s: [1.25, 1, 0.8] },
  );
  kit.add(
    turned(
      [
        [0, 0.036],
        [1.12, 0.036],
        [1.12, 0.044],
        [0, 0.044],
      ],
      48,
    ),
    ['#E86A8F', '#CF4F77'],
    { p: rug, s: [1.25, 1, 0.8] },
  );
  for (let i = 0; i < 44; i += 1) {
    const a = (i / 44) * TAU;
    kit.add(ball(0.022, 0.012, 0.022, 6), CREAM, {
      p: [rug[0] + Math.sin(a) * 1.24 * 1.25, rug[1] + 0.036, rug[2] + Math.cos(a) * 1.24 * 0.8],
    });
  }
  // The round-topped window with a sill and a cactus.
  const wx = 0.15;
  kit.add(
    plate('M-0.56,0.62 L-0.56,-0.1 A0.56,0.56 0 0 1 0.56,-0.1 L0.56,0.62 Z', 0.06, 0.008, 18),
    ['#9FD4FF', '#7FBDF0', 0, -0.35],
    { p: [wx, 1.62, -D / 2 + 0.07] },
  );
  kit.add(
    plate(
      'M-0.66,0.7 L-0.66,-0.1 A0.66,0.66 0 0 1 0.66,-0.1 L0.66,0.7 L0.56,0.7 L0.56,-0.1 A0.56,0.56 0 0 0 -0.56,-0.1 L-0.56,0.7 Z',
      0.1,
      0.012,
      18,
    ),
    CREAM,
    { p: [wx, 1.62, -D / 2 + 0.1] },
  );
  kit.add(board(0.05, 1.22, 0.05, 0.01), CREAM, { p: [wx, 1.6, -D / 2 + 0.12] });
  kit.add(board(1.1, 0.05, 0.05, 0.01), CREAM, { p: [wx, 1.6, -D / 2 + 0.12] });
  kit.add(board(1.56, 0.09, 0.26, 0.02), CREAM, { p: [wx, 0.92, -D / 2 + 0.2] });
  kit.add(
    turned(
      [
        [0.07, 0],
        [0.1, 0.15],
        [0.115, 0.15],
        [0.115, 0.19],
        [0, 0.19],
      ],
      18,
    ),
    SUN,
    { p: [wx - 0.42, 0.97, -D / 2 + 0.24] },
  );
  kit.add(ball(0.065, 0.13, 0.065, 14), LEAF, { p: [wx - 0.42, 1.26, -D / 2 + 0.24] });
  // The standing lamp.
  const lx = 1.95;
  kit.add(
    turned(
      [
        [0, 0],
        [0.3, 0],
        [0.3, 0.04],
        [0.05, 0.07],
        [0.035, 0.1],
        [0.035, 1.75],
        [0, 1.75],
      ],
      24,
    ),
    NAVY,
    { p: [lx, 0.1, -0.9] },
  );
  kit.add(
    turned(
      [
        [0.4, 0],
        [0.4, 0.03],
        [0.24, 0.46],
        [0.22, 0.46],
        [0, 0.46],
      ],
      28,
    ),
    ['#FFD24A', '#F2B92E', 0, -0.9],
    { p: [lx, 1.62, -0.9] },
  );
  kit.add(ball(0.11, 0.11, 0.11, 14), ['#FFF3C4', '#FFE9A0', 0, -1], { p: [lx, 1.66, -0.9] });
  // A shelf with the jar for the stars and some books.
  const sx = -1.55;
  kit.add(board(1.25, 0.07, 0.3, 0.014), CREAM, { p: [sx, 1.5, -D / 2 + 0.24] });
  for (const s of [-0.45, 0.45])
    kit.add(plate('M0,0 L0.16,0 L0,0.18 Z', 0.04, 0.006), LAVENDER, {
      p: [sx + s, 1.46, -D / 2 + 0.1],
      r: [0, -90, 0],
    });
  kit.add(
    turned(
      [
        [0, 0],
        [0.13, 0],
        [0.145, 0.03],
        [0.145, 0.27],
        [0.11, 0.33],
        [0, 0.33],
      ],
      22,
    ),
    ['#D9F1FA', '#B8DCEC'],
    { p: [sx - 0.36, 1.54, -D / 2 + 0.25] },
  );
  kit.add(
    turned(
      [
        [0, 0.33],
        [0.125, 0.33],
        [0.125, 0.39],
        [0, 0.39],
      ],
      22,
    ),
    SUN,
    { p: [sx - 0.36, 1.54, -D / 2 + 0.25] },
  );
  [
    [BERRY, 0.3, 0],
    [TEAL, 0.36, 0],
    [LAVENDER, 0.27, 0],
    [SUN, 0.33, -14],
  ].forEach(([tone, h, r], i) =>
    kit.add(board(0.075, h, 0.2, 0.012), tone, {
      p: [sx + 0.02 + i * 0.105 + (r ? 0.03 : 0), 1.54 + h / 2, -D / 2 + 0.25],
      r: [0, 0, r],
    }),
  );
  // A bench with a blanket, so that somebody can sleep here.
  kit.add(board(0.95, 0.34, 1.9, 0.03), PLANK, { p: [-2.1, 0.28, -0.7] });
  kit.add(slab(0.92, 0.2, 1.86, 0.08, 0.07, 5), TEAL, { p: [-2.1, 0.52, -0.7] });
  kit.add(slab(0.7, 0.2, 0.4, 0.09, 0.08, 5), CREAM, { p: [-2.1, 0.68, -1.4] });

  const place = PLACES.crate;
  const g = group(place, kit.mesh());
  g.rotation.set(0.012, place.turn, 0.02);
  // The lettering of the box: on the wall inside, as in the drawing, and big on the outside.
  const label = picture(
    2.4,
    0.42,
    (ctx, w, h) => {
      ctx.font = '700 0.34px "Stardos Stencil"';
      ctx.textBaseline = 'middle';
      ctx.letterSpacing = '0.02px';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('PLAUDERKISTE', 0.03, h / 2 + 0.015, w - 0.4);
      ctx.beginPath();
      ctx.moveTo(w - 0.04, h / 2);
      ctx.lineTo(w - 0.2, h / 2 - 0.13);
      ctx.lineTo(w - 0.2, h / 2 - 0.05);
      ctx.lineTo(w - 0.33, h / 2 - 0.05);
      ctx.lineTo(w - 0.33, h / 2 + 0.05);
      ctx.lineTo(w - 0.2, h / 2 + 0.05);
      ctx.lineTo(w - 0.2, h / 2 + 0.13);
      ctx.fill();
    },
    { scale: 200 },
  );
  const lettering = (scale, light, shade) => {
    const mesh = new THREE.Mesh(
      paint(new THREE.PlaneGeometry(2.4 * scale, 0.42 * scale), [light, shade]),
      toon({ map: label, transparent: true, decal: 1 }),
    );
    mesh.receiveShadow = true;
    return mesh;
  };
  const inside = lettering(0.92, '#7F8CF0', '#6473D8');
  inside.rotation.z = Math.PI / 2;
  inside.position.set(-0.86, 1.72, -D / 2 + 0.085);
  const outside = lettering(1.28, '#8A5633', '#6B4226');
  outside.rotation.y = -Math.PI / 2;
  outside.position.set(-W / 2 - 0.105, 0.75, 0);
  outside.position.y = H - 0.62;
  g.add(inside, outside);
  // Two walls to bump into on the sides and one behind; the front is open.
  const solid = [
    [0, -D / 2, W / 2, 0.12],
    [-W / 2, 0, 0.12, D / 2],
    [W / 2, 0, 0.12, D / 2],
    [-2.1, -0.7, 0.5, 1],
    [lx, -0.9, 0.26, 0.26],
  ];
  return {
    group: g,
    solid,
    floors: [
      [0, 0, W / 2, D / 2, 0.11, 0.11],
      [0, D / 2 + 1.02, W / 2, 1.05, 0.13, -0.02],
    ],
    inner: new THREE.Vector3(lx, 1.7, -0.9),
  };
}

/* ------------------------------------------------------------------ Bolle's oven */

export function bakery() {
  const BRICK = ['#D98A5F', '#C2714A'];
  const kit = new Kit();
  kit.add(slab(3, 0.75, 2.5, 0.12, 0.06, 4), ['#C2714A', '#A95E3B'], { p: [0, 0.37, 0] });
  kit.add(slab(3.24, 0.16, 2.74, 0.1, 0.05, 4), ['#EBAA84', '#D98A5F'], { p: [0, 0.8, 0] });
  const dome = new Body(
    [
      [0.86, 1.36, 1.14],
      [1.4, 1.38, 1.16],
      [1.95, 1.2, 1.02],
      [2.36, 0.84, 0.74],
      [2.6, 0.42, 0.4],
      [2.64, 0.05, 0.05],
    ],
    { square: 2.2 },
  );
  kit.add(dome.skin(48, 26), BRICK);
  const roll = dice(7);
  for (let i = 0; i < 26; i += 1) {
    const y = 1.0 + Math.floor(roll() * 7) * 0.19;
    const a = 0.75 + roll() * (TAU - 1.5);
    const p = dome.point(dome.at(y), a, 0.012);
    const normal = Math.atan2(p.x / 1.9, p.z / 1.35);
    const lean = smooth(1.5, 2.5, y) * 55;
    kit.add(
      put(slab(0.27, 0.11, 0.05, 0.03, 0.015, 3), { r: [-lean, 0, 0] }),
      roll() > 0.45 ? ['#E7A27C', '#D08B65'] : ['#C97850', '#B0633D'],
      { p: [p.x, p.y, p.z], r: [0, (normal * 180) / Math.PI, 0] },
    );
  }
  // The mouth of the oven with its fire.
  const arch = 'M-0.52,0.5 L-0.52,-0.08 A0.52,0.52 0 0 1 0.52,-0.08 L0.52,0.5 Z';
  kit.add(
    plate(
      'M-0.7,0.5 L-0.7,-0.08 A0.7,0.7 0 0 1 0.7,-0.08 L0.7,0.5 L0.52,0.5 L0.52,-0.08 A0.52,0.52 0 0 0 -0.52,-0.08 L-0.52,0.5 Z',
      0.34,
      0.03,
      18,
    ),
    ['#E7A27C', '#C97850'],
    { p: [0, 1.38, 1.05] },
  );
  kit.add(plate(arch, 0.05, 0.005, 18), ['#6B3A2A', '#4E281C'], { p: [0, 1.38, 1.0] });
  const flame = (w, h, tone, p) =>
    kit.add(
      plate(
        `M0,${-h} C${w * 0.2},${-h * 0.6} ${w},${-h * 0.45} ${w * 0.8},${-h * 0.1} C${w * 0.6},${h * 0.08} ${-w * 0.6},${h * 0.08} ${-w * 0.8},${-h * 0.1} C${-w},${-h * 0.4} ${-w * 0.3},${-h * 0.5} 0,${-h} Z`,
        0.06,
        0.012,
      ),
      tone,
      { p },
    );
  flame(0.3, 0.62, ['#FF9E3D', '#FF9E3D', 0, 1], [-0.05, 0.93, 1.08]);
  flame(0.17, 0.4, ['#FF8A3A', '#FF8A3A', 0, 1], [0.24, 0.93, 1.1]);
  flame(0.17, 0.4, ['#FFD24A', '#FFD24A', 0, 1], [-0.05, 0.93, 1.14]);
  for (const [x, r] of [
    [-0.18, 12],
    [0.12, -10],
  ])
    kit.add(limb([x - 0.2, 0.94, 1.1], [x + 0.2, 0.94, 1.12], 0.05), TIMBER, { r: [0, r, 0] });
  // Chimney
  kit.add(
    turned(
      [
        [0.36, 2.35],
        [0.32, 3.1],
        [0.4, 3.1],
        [0.4, 3.26],
        [0.32, 3.26],
        [0.29, 3.72],
        [0.38, 3.72],
        [0.38, 3.86],
        [0.2, 3.86],
        [0.2, 3.6],
      ],
      24,
    ),
    ['#CF7E58', '#B0633D'],
  );
  // The clock that tells when the bread is done. Its face leans back a little and looks at whoever comes along.
  const dial = new Kit()
    .add(
      turned(
        [
          [0, 0],
          [0.25, 0],
          [0.25, 0.16],
          [0, 0.16],
        ],
        30,
      ),
      CREAM,
      { p: [0, 0, -0.16], r: [90, 0, 0] },
    )
    .add(ring(0.25, 0.028, 30, 8), TEAL, { p: [0, 0, -0.004] });
  for (let n = 0; n < 12; n += 1) {
    const a = (n / 12) * TAU;
    const r = n % 3 ? 0.011 : 0.019;
    dial.add(ball(r, r, 0.006, 8), n % 3 ? TIMBER : NAVY, { p: [Math.sin(a) * 0.195, Math.cos(a) * 0.195, 0] });
  }
  const clock = dial.mesh();
  clock.position.set(0.84, 1.98, 0.93);
  clock.rotation.set(-Math.PI / 10, (40 * Math.PI) / 180, 0, 'YXZ');
  const hand = (w, l, tone, z) => {
    const one = new Kit().add(board(w, l, 0.01, 0.004), tone, { p: [0, l / 2 - 0.02, 0] }).mesh();
    one.position.z = z;
    clock.add(one);
    return one;
  };
  const hands = [hand(0.034, 0.145, NAVY, 0.012), hand(0.022, 0.205, BERRY, 0.024)];

  // Counter with awning.
  const cx = 3.1;
  for (const x of [-1.05, 1.05])
    for (const z of [-0.5, 0.5]) kit.add(board(0.12, 0.92, 0.12), TIMBER, { p: [cx + x, 0.46, z + 0.35] });
  kit.add(board(2.4, 0.12, 1.3, 0.03), PLANK, { p: [cx, 0.96, 0.35] });
  kit.add(board(2.1, 0.07, 1.05, 0.02), WOOD, { p: [cx, 0.3, 0.35] });
  for (const x of [-1.25, 1.25])
    for (const [z, h] of [
      [1.05, 2.2],
      [-0.55, 2.62],
    ])
      kit.add(limb([cx + x, 0, z], [cx + x, h, z], 0.05, 0.05, 10), CREAM);
  const N = 7;
  for (let i = 0; i < N; i += 1) {
    const w = 2.9 / N;
    const x = cx - 1.45 + w * (i + 0.5);
    const tone = i % 2 ? CREAM : BERRY;
    kit.add(board(w, 0.05, 2.0, 0.01), tone, { p: [x, 2.46, 0.3], r: [14, 0, 0] });
    kit.add(
      plate(`M${-w / 2},0 L${w / 2},0 L${w / 2},0.16 A${w / 2},${w / 2} 0 0 1 ${-w / 2},0.16 Z`, 0.04, 0.006),
      tone,
      { p: [x, 2.23, 1.27] },
    );
  }
  // Bread, a bowl of dough and milk.
  const LOAF = ['#E9A552', '#C98239', 0.3];
  for (const [x, z, r] of [
    [-0.8, 0.45, 20],
    [-0.52, 0.62, -8],
    [-0.62, 0.2, 60],
  ]) {
    kit.add(ball(0.23, 0.13, 0.13, 18), LOAF, { p: [cx + x, 1.14, z], r: [0, r, 0] });
    for (const k of [-0.09, 0, 0.09])
      kit.add(limb([k - 0.02, 0.115, -0.06], [k + 0.02, 0.115, 0.06], 0.012, 0.012, 6), ['#F6C987', '#E9B26A'], {
        p: [cx + x, 1.145, z],
        r: [0, r, 0],
      });
  }
  kit.add(
    turned(
      [
        [0.12, 0],
        [0.24, 0.1],
        [0.31, 0.22],
        [0.32, 0.26],
        [0.28, 0.26],
        [0, 0.2],
      ],
      28,
    ),
    TEAL,
    { p: [cx + 0.25, 1.02, 0.5] },
  );
  kit.add(ball(0.26, 0.12, 0.26, 20), ['#FFF1D6', '#EBD6AE'], { p: [cx + 0.25, 1.24, 0.5] });
  kit.add(limb([cx + 0.3, 1.25, 0.5], [cx + 0.56, 1.62, 0.42], 0.022), PLANK);
  kit.add(board(0.2, 0.34, 0.2, 0.02), CREAM, { p: [cx + 0.86, 1.19, 0.4], r: [0, 18, 0] });
  kit.add(board(0.205, 0.1, 0.205, 0.01), TEAL, { p: [cx + 0.86, 1.18, 0.4], r: [0, 18, 0] });
  kit.add(put(slab(0.2, 0.2, 0.12, 0.02, 0.02, 2), { s: [1, 0.6, 0.6] }), CREAM, {
    p: [cx + 0.86, 1.4, 0.4],
    r: [0, 18, 0],
  });
  // The peel leans at the oven.
  kit.add(limb([1.62, 0.02, 1.25], [1.5, 1.85, 0.82], 0.035), PLANK);
  kit.add(slab(0.4, 0.62, 0.05, 0.13, 0.02, 5), WOOD, { p: [1.47, 2.12, 0.76], r: [-13, 0, 4] });
  // Bread basket in front of the counter
  kit.add(
    turned(
      [
        [0.24, 0],
        [0.31, 0.42],
        [0.34, 0.42],
        [0.34, 0.48],
        [0.28, 0.48],
        [0.26, 0.3],
        [0, 0.3],
      ],
      24,
    ),
    WOOD,
    { p: [cx + 1.75, 0, 0.7] },
  );
  for (const [x, z, r] of [
    [-0.08, 0.02, 10],
    [0.08, -0.04, -14],
    [0.02, 0.1, -4],
  ])
    kit.add(limb([x, 0.1, z], [x + r * 0.012, 0.98, z - 0.05], 0.06, 0.05), LOAF, { p: [cx + 1.75, 0, 0.7] });

  const g = group(PLACES.oven, kit.mesh());
  g.add(clock);
  return {
    group: g,
    /** minutes: since midnight. */
    tell(minutes) {
      [720, 60].forEach((round, n) => (hands[n].rotation.z = (-TAU * (minutes % round)) / round));
    },
    solid: [
      [0, 0, 1.62, 1.36],
      [cx, 0.35, 1.25, 0.7],
      [cx + 1.75, 0.7, 0.34, 0.34],
    ],
    smoke: new THREE.Vector3(0, 3.95, 0),
    lamps: [new THREE.Vector3(0, 1.3, 1.5), new THREE.Vector3(cx, 2.1, 0.6)],
  };
}

/* ------------------------------------------------------------------ jetty and cutter */

const TOP = 0.62;
/** Height of the boards, by the distance from the land end; the ramp lies before it. */
export function jettyHeight(along) {
  const { x, z, ramp } = PLACES.jetty;
  const low = heightAt(x + ramp, z) + 0.05;
  return along >= 0 ? TOP + 0.045 : TOP + 0.045 + (low - TOP - 0.045) * Math.min(1, -along / ramp);
}

export function jetty() {
  const { x, z, length, ramp } = PLACES.jetty;
  const kit = new Kit();
  const roll = dice(23);
  const drop = jettyHeight(0) - jettyHeight(-ramp);
  const slope = -Math.atan2(drop, ramp);
  for (let i = 0; (i + 0.5) * 0.34 < ramp; i += 1) {
    const along = 0.17 + i * 0.34;
    kit.add(board(0.32, 0.08, 1.9 + (roll() - 0.5) * 0.12, 0.015), roll() > 0.4 ? WOOD : ['#D3985C', '#BC7E48'], {
      p: [along, TOP - (drop * along) / ramp, (roll() - 0.5) * 0.05],
      r: [0, 0, (slope * 180) / Math.PI],
    });
  }
  for (const s of [-0.7, 0.7])
    kit.add(board(Math.hypot(ramp, drop), 0.12, 0.12, 0.02), TIMBER, {
      p: [ramp / 2, TOP - drop / 2 - 0.1, s],
      r: [0, 0, (slope * 180) / Math.PI],
    });
  for (let i = 0; i * 0.34 < length; i += 1) {
    const w = 1.9 + (roll() - 0.5) * 0.16;
    kit.add(board(0.31, 0.09, w, 0.015), roll() > 0.4 ? WOOD : ['#D3985C', '#BC7E48'], {
      p: [-i * 0.34, TOP, (roll() - 0.5) * 0.06],
      r: [0, (roll() - 0.5) * 2, 0],
    });
  }
  for (const s of [-0.7, 0.7]) kit.add(board(length, 0.14, 0.12, 0.02), TIMBER, { p: [-length / 2, TOP - 0.12, s] });
  for (let k = 0; k <= 4; k += 1)
    for (const s of [-1, 1]) {
      const px = -0.5 - k * ((length - 0.6) / 4);
      kit.add(
        turned(
          [
            [0, -2],
            [0.12, -2],
            [0.12, TOP + 0.72],
            [0.09, TOP + 0.78],
            [0, TOP + 0.78],
          ],
          14,
        ),
        TIMBER,
        { p: [px, 0, s * 0.98] },
      );
      kit.add(
        turned(
          [
            [0.125, TOP + 0.5],
            [0.14, TOP + 0.52],
            [0.14, TOP + 0.6],
            [0.125, TOP + 0.62],
          ],
          14,
        ),
        CREAM,
        { p: [px, 0, s * 0.98] },
      );
      if (k < 4) {
        const nx = px - (length - 0.6) / 4;
        if (s > 0 || k < 1)
          kit.add(
            sweep(
              [
                [px, TOP + 0.56, s * 0.98],
                [(px + nx) / 2, TOP + 0.3, s * 0.98],
                [nx, TOP + 0.56, s * 0.98],
              ],
              0.028,
              { rows: 14, seg: 8 },
            ),
            ['#EADBBB', '#D0BC93'],
          );
      }
    }
  // A chest and a net at the end, as on the cutter.
  const cx = -length + 0.75;
  kit.add(slab(0.62, 0.42, 0.95, 0.04, 0.03, 3), TIMBER, { p: [cx, TOP + 0.26, 0.42] });
  kit.add(
    sweep(
      [
        [0, 0, -0.475],
        [0, 0, 0.475],
      ],
      0.3,
      { rows: 2, seg: 24, flat: 1 },
    ),
    TIMBER,
    { s: [1, 0.7, 1], p: [cx, TOP + 0.48, 0.42] },
  );
  for (const dz of [-0.3, 0.3])
    kit.add(
      sweep(
        [
          [0, 0, -0.05],
          [0, 0, 0.05],
        ],
        0.315,
        { rows: 2, seg: 24 },
      ),
      SUN,
      { s: [1, 0.7, 1], p: [cx, TOP + 0.485, 0.42 + dz] },
    );
  kit.add(board(0.05, 0.16, 0.14, 0.015), SUN, { p: [cx + 0.32, TOP + 0.44, 0.42] });
  const g = group({ x, z, y: 0 }, kit.mesh());
  return { group: g, lantern: new THREE.Vector3(x - length + 0.4, 1.7, z - 0.98) };
}

export function cutter() {
  const L = 6.6;
  const kit = new Kit();
  // The hull as a surface: along the boat, and from the keel to the rail.
  const beam = (t) =>
    1.12 *
    Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.9)) ** 0.62 *
    (t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) : 1);
  const rail = (t) => 0.95 + 0.55 * t * t + 0.18 * (1 - t) ** 2;
  const hull = (side, from, to, out = 0) =>
    grid(
      (u, v) => {
        const t = side > 0 ? u : 1 - u;
        const k = from + (to - from) * v;
        const y = -0.45 + (rail(t) + 0.45) * k;
        const w = beam(t) * (0.42 + 0.58 * Math.sqrt(k)) + (t > 0.998 ? 0.012 : 0.03) + out;
        return new THREE.Vector3(-L / 2 + t * L + 0.25 * k * t, y, side * w);
      },
      44,
      10,
      { exact: true },
    );
  for (const s of [-1, 1]) {
    kit.add(hull(s, 0, 0.62), CREAM);
    kit.add(hull(s, 0.6, 0.76, 0.012), BERRY);
    kit.add(hull(s, 0.75, 0.97), CREAM);
    kit.add(
      sweep(
        Array.from({ length: 12 }, (_, i) => [-L / 2 + (i / 11) * (L + 0.25), rail(i / 11), s * (beam(i / 11) + 0.02)]),
        0.065,
        { rows: 36, seg: 10 },
      ),
      PLANK,
    );
  }
  kit.add(
    grid(
      (u, v) =>
        new THREE.Vector3(0, -0.45 + (rail(0) + 0.45) * v, 0).add(
          new THREE.Vector3(-L / 2, 0, (0.5 - u) * 2 * (beam(0) * (0.42 + 0.58 * Math.sqrt(v)) + 0.03)),
        ),
      10,
      8,
      { inside: true, exact: true },
    ),
    CREAM,
  );
  kit.add(
    grid(
      (u, v) => {
        const t = u * 0.985;
        return new THREE.Vector3(-L / 2 + t * L, 0.62, (0.5 - v) * 2 * beam(t));
      },
      30,
      6,
      { exact: true },
    ),
    ['#E8B877', '#CF9A5C'],
  );
  // Mast, boom and the furled sail with its ribbons.
  kit.add(
    turned(
      [
        [0, 0.5],
        [0.1, 0.5],
        [0.075, 5.2],
        [0, 5.24],
      ],
      16,
    ),
    PLANK,
    { p: [0.5, 0, 0] },
  );
  for (const y of [1.0, 2.42])
    kit.add(
      turned(
        [
          [0.11, y],
          [0.125, y + 0.02],
          [0.125, y + 0.16],
          [0.11, y + 0.18],
        ],
        16,
      ),
      NAVY,
      { p: [0.5, 0, 0] },
    );
  kit.add(limb([0.5, 2.5, 0], [-2.7, 2.66, 0], 0.07, 0.055, 12), PLANK);
  kit.add(
    sweep(
      [
        [0.3, 2.68, 0],
        [-0.8, 2.78, 0.02],
        [-1.9, 2.82, -0.02],
        [-2.5, 2.8, 0],
      ],
      [0.13, 0.18, 0.17, 0.09],
      { rows: 26, seg: 14 },
    ),
    CREAM,
  );
  for (const x of [-0.2, -0.85, -1.5, -2.1])
    kit.add(
      sweep(
        [
          [x - 0.04, 2.735 + (0.3 - x) * 0.03, 0],
          [x + 0.04, 2.735 + (0.3 - x) * 0.03, 0],
        ],
        0.2,
        { rows: 2, seg: 18 },
      ),
      BERRY,
    );
  // Shrouds
  for (const s of [-1, 1])
    for (const dx of [-0.55, 0.55]) {
      kit.add(limb([0.5 + dx, 1.05, s * 1.0], [0.5, 4.5, 0], 0.014, 0.012, 6), NAVY);
    }
  kit.add(limb([L / 2 + 0.2, 1.5, 0], [0.5, 5.1, 0], 0.014, 0.014, 6), NAVY);
  kit.add(limb([-L / 2, 1.1, 0], [0.5, 5.1, 0], 0.014, 0.014, 6), NAVY);
  // Lifebuoy and the wheel
  for (let i = 0; i < 8; i += 1)
    kit.add(put(ring(0.24, 0.075, 6, 10, TAU / 8), { r: [0, 0, i * 45] }), i % 2 ? BERRY : CREAM, {
      p: [0.5, 1.75, 0.13],
    });
  kit.add(
    turned(
      [
        [0, 0.6],
        [0.13, 0.6],
        [0.09, 1.25],
        [0, 1.25],
      ],
      14,
    ),
    TIMBER,
    { p: [-1.9, 0, 0] },
  );
  kit.add(ring(0.33, 0.035, 30, 8), PLANK, { r: [0, 90, 0], p: [-1.82, 1.42, 0] });
  for (let i = 0; i < 4; i += 1)
    kit.add(limb([0, -0.44, 0], [0, 0.44, 0], 0.022, 0.022, 8), PLANK, { r: [i * 45, 0, 0], p: [-1.82, 1.42, 0] });
  kit.add(ball(0.07, 0.07, 0.07, 12), SUN, { p: [-1.78, 1.42, 0] });
  // The lantern at the boom
  kit.add(
    turned(
      [
        [0, 0],
        [0.11, 0],
        [0.11, 0.05],
        [0, 0.05],
      ],
      12,
    ),
    NAVY,
    { p: [-1.2, 2.02, 0] },
  );
  kit.add(
    turned(
      [
        [0, 0.05],
        [0.085, 0.05],
        [0.085, 0.3],
        [0, 0.3],
      ],
      12,
    ),
    ['#FFE9A0', '#FFD66B', 0, -1],
    { p: [-1.2, 2.02, 0] },
  );
  kit.add(
    turned(
      [
        [0.12, 0.3],
        [0.05, 0.42],
        [0, 0.42],
      ],
      12,
    ),
    NAVY,
    { p: [-1.2, 2.02, 0] },
  );
  kit.add(limb([-1.2, 2.42, 0], [-1.2, 2.6, 0], 0.01), NAVY);
  const { x, z, length } = PLACES.jetty;
  return group({ x: x - length + 3.1, y: 0, z: z - 2.35, turn: Math.PI }, kit.mesh());
}

/* ------------------------------------------------------------------ lighthouse */

export function tower() {
  const kit = new Kit();
  const r = (y) => 1.42 - 0.62 * smooth(0, 6.4, y) ** 0.8;
  const bands = 7;
  for (let i = 0; i < bands; i += 1) {
    const [a, b] = [(i / bands) * 6.4, ((i + 1) / bands) * 6.4];
    kit.add(
      turned(
        [
          [r(a), a],
          [r((a + b) / 2), (a + b) / 2],
          [r(b), b],
        ],
        40,
      ),
      i % 2 ? CREAM : BERRY,
    );
  }
  kit.add(
    turned(
      [
        [0.8, 6.3],
        [1.14, 6.42],
        [1.14, 6.62],
        [0, 6.62],
      ],
      36,
    ),
    NAVY,
  );
  kit.add(ring(1.08, 0.03, 36, 8), NAVY, { r: [90, 0, 0], p: [0, 7.05, 0] });
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    kit.add(
      limb(
        [Math.sin(a) * 1.08, 6.6, Math.cos(a) * 1.08],
        [Math.sin(a) * 1.08, 7.05, Math.cos(a) * 1.08],
        0.02,
        0.02,
        6,
      ),
      NAVY,
    );
  }
  kit.add(
    turned(
      [
        [0.62, 6.62],
        [0.62, 7.62],
        [0, 7.62],
      ],
      30,
    ),
    ['#EAF6FF', '#C7DEF2', 0, -1],
  );
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU;
    kit.add(
      limb(
        [Math.sin(a) * 0.63, 6.62, Math.cos(a) * 0.63],
        [Math.sin(a) * 0.63, 7.62, Math.cos(a) * 0.63],
        0.035,
        0.035,
        8,
      ),
      NAVY,
    );
  }
  kit.add(
    turned(
      [
        [0.8, 7.58],
        [0.82, 7.66],
        [0.12, 8.5],
        [0, 8.5],
      ],
      36,
    ),
    BERRY,
  );
  kit.add(ball(0.13, 0.15, 0.13, 14), SUN, { p: [0, 8.6, 0] });
  // Door and windows look towards the path.
  kit.add(plate('M-0.36,0 L-0.36,-0.75 A0.36,0.36 0 0 1 0.36,-0.75 L0.36,0 Z', 0.12, 0.03, 12), NAVY, {
    p: [0, 0.05, r(0.4)],
  });
  kit.add(ball(0.04, 0.04, 0.04, 8), SUN, { p: [0.22, 0.55, r(0.4) + 0.08] });
  for (const [y, a] of [
    [2.3, 14],
    [4.2, -12],
  ])
    kit.add(
      plate('M-0.16,0.2 L-0.16,-0.1 A0.16,0.16 0 0 1 0.16,-0.1 L0.16,0.2 Z', 0.1, 0.02, 10),
      ['#4F5FCC', '#3A4390', 0, -1],
      { p: [Math.sin((a * Math.PI) / 180) * r(y), y, Math.cos((a * Math.PI) / 180) * r(y)], r: [0, a, 0] },
    );
  // It stands on a plinth that reaches down to the beach, with rocks around it, each of them as deep as the ground there.
  kit.add(
    turned(
      [
        [r(0) + 0.1, -1.7],
        [r(0) + 0.1, -0.02],
        [r(0) + 0.05, 0.03],
        [r(0) - 0.05, 0.03],
      ],
      40,
    ),
    ROCK,
  );
  const place = { ...PLACES.tower, turn: 0.62 };
  const [LARGE, base, sin, cos] = [1.08, heightAt(place.x, place.z), Math.sin(place.turn), Math.cos(place.turn)];
  const under = (u, v) =>
    (heightAt(place.x + LARGE * (u * cos + v * sin), place.z + LARGE * (v * cos - u * sin)) - base) / LARGE;
  const roll = dice(41);
  for (let i = 0; i < 17; i += 1) {
    const a = 0.75 + (i / 16) * (TAU - 1.5);
    const d = 2.1 + roll() * 1.7;
    const s = 0.55 + roll() * 0.75;
    const [u, v] = [Math.sin(a) * d, Math.cos(a) * d];
    const deep = Math.min(under(u, v), under(u + s, v), under(u - s, v), under(u, v + s), under(u, v - s));
    kit.add(ball(1, 1, 1, 18), roll() > 0.4 ? ROCK : ['#9CA1C6', '#8287AE'], {
      p: [u, deep - 0.2 + s * 0.12, v],
      s: [s * 1.2, s * 0.8, s],
      r: [roll() * 40, roll() * 180, 0],
    });
  }
  const face = towerFace((y) => r(y) + 0.012);
  const g = group(place, kit.mesh(), face.mesh);
  g.scale.setScalar(LARGE);
  return { group: g, look: face.look, light: new THREE.Vector3(place.x, g.position.y + 7.15 * LARGE, place.z) };
}

/** The face of the lighthouse, on the highest white band. "look" picks what it does right now. */
function towerFace(r) {
  const [from, to, wide] = [4.6, 5.46, 2];
  const [W, H] = [wide * r(5), to - from];
  const drawFace = (eyes, mouth) =>
    picture(
      W,
      H,
      (ctx) => {
        const [x, y] = [W / 2, H * 0.4];
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.fillStyle = '#F59AB4';
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(x + s * 0.47, y + 0.2, 0.1, 0.06, 0, 0, TAU);
          ctx.fill();
        }
        ctx.strokeStyle = '#1E2452';
        ctx.lineWidth = 0.045;
        for (const s of [-1, 1]) {
          const ex = x + s * 0.27;
          if (eyes) {
            ctx.fillStyle = '#1E2452';
            ctx.beginPath();
            ctx.ellipse(ex, y, 0.085 * eyes, 0.12 * eyes, 0, 0, TAU);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(ex + 0.03, y - 0.05 * eyes, 0.034 * eyes, 0, TAU);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.moveTo(ex - 0.105, y);
            ctx.quadraticCurveTo(ex, y + 0.1, ex + 0.105, y);
            ctx.stroke();
          }
        }
        if (mouth === 'smile') {
          ctx.beginPath();
          ctx.moveTo(x - 0.1, y + 0.19);
          ctx.quadraticCurveTo(x, y + 0.29, x + 0.1, y + 0.19);
          ctx.stroke();
          return;
        }
        const [w, h] = { shut: [0.035, 0.02], round: [0.065, 0.085], open: [0.11, 0.1] }[mouth];
        ctx.fillStyle = '#7A2342';
        ctx.beginPath();
        ctx.ellipse(x, y + 0.25, w, h, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
      },
      { scale: 260 },
    );
  const looks = {
    in: drawFace(0, 'round'),
    out: drawFace(0, 'shut'),
    blink: drawFace(0, 'smile'),
    smile: drawFace(1, 'smile'),
    talk: drawFace(1, 'open'),
    amazed: drawFace(1.25, 'round'),
  };
  const geometry = new THREE.PlaneGeometry(1, 1, 24, 4);
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    const [a, y] = [at.getX(i) * wide, from + (at.getY(i) + 0.5) * H];
    at.setXYZ(i, Math.sin(a) * r(y), y, Math.cos(a) * r(y));
  }
  geometry.computeVertexNormals();
  paint(geometry, ['#FFFFFF', '#CFC6E4']);
  const mesh = new THREE.Mesh(geometry, toon({ map: looks.in, transparent: true, cut: 0.02, decal: 1 }));
  const look = (t, { awake, talks, amazed }) => {
    const babble = talks && Math.sin(t * 17) > -0.2;
    const now = !awake
      ? Math.sin(t * 1.5) > 0
        ? 'in'
        : 'out'
      : amazed
        ? 'amazed'
        : babble
          ? 'talk'
          : t % 4.3 < 0.13
            ? 'blink'
            : 'smile';
    mesh.material.map = looks[now];
  };
  return { mesh, look };
}

/** The light that turns above the bay: two fans that fade with the distance. */
export function beam(at) {
  const length = 46;
  const geometry = new THREE.BufferGeometry();
  const position = [];
  const share = [];
  const normal = [];
  const index = [];
  for (const side of [0, Math.PI])
    for (const tilt of [-1, 1]) {
      const start = position.length / 3;
      for (let i = 0; i <= 12; i += 1) {
        const t = i / 12;
        const w = 0.35 + t * 5.2;
        for (const s of [-1, 0, 1]) {
          const x = Math.cos(side) * t * length;
          const z = Math.sin(side) * t * length + s * w;
          position.push(x, tilt * s * w * 0.32 - t * 1.4, z);
          share.push(t, s);
          normal.push(0, 0.952, -0.305 * tilt);
        }
        if (i < 12)
          for (const k of [0, 1]) {
            const a = start + i * 3 + k;
            index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
          }
      }
    }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('share', new THREE.Float32BufferAttribute(share, 2));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { ...world, uPower: { value: 0 } },
    vertexShader: `${BEND_GLSL} attribute vec2 share; varying vec2 vShare; varying float vFace;
      void main() { vShare = share; vec4 w = modelMatrix * vec4(position, 1.0);
        // A sheet of light seen from its edge would be a bright line.
        vFace = dot(normalize(mat3(modelMatrix) * normal), normalize(cameraPosition - w.xyz)); gl_Position = projectionMatrix * viewMatrix * vec4(bend(w.xyz), 1.0); }`,
    fragmentShader: `uniform float uPower; varying vec2 vShare; varying float vFace;
      void main() { float a = smoothstep(0.0, 0.22, abs(vFace)) * pow(1.0 - vShare.x, 1.5) * (1.0 - smoothstep(0.55, 1.0, abs(vShare.y))) * smoothstep(0.0, 0.02, vShare.x);
        gl_FragColor = vec4(1.0, 0.82, 0.42, a * 0.42 * uPower); }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(at);
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  return mesh;
}

/* ------------------------------------------------------------------ what grows */

export function treeShape(seed) {
  const roll = dice(seed);
  const trunk = new Kit();
  trunk.add(
    sweep(
      [
        [0, -0.3, 0],
        [0.04, 0.7, 0],
        [-0.05, 1.5, 0.03],
        [0.02, 2.3, 0],
      ],
      [0.32, 0.22, 0.18, 0.16],
      { rows: 8, seg: 10 },
    ),
    TIMBER,
  );
  for (const [a, y] of [
    [0.4, 1.5],
    [2.6, 1.75],
    [4.4, 1.6],
  ])
    trunk.add(limb([0, y, 0], [Math.sin(a) * 0.75, y + 0.75, Math.cos(a) * 0.75], 0.11, 0.07, 6), TIMBER);
  const crown = new Kit();
  const lobes = [{ c: [0, 3.05, 0], r: 1.35 }];
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * TAU + roll();
    lobes.push({ c: [Math.sin(a) * 1.02, 2.5 + roll() * 0.95, Math.cos(a) * 1.02], r: 0.72 + roll() * 0.3 });
  }
  lobes.forEach(({ c, r }, i) =>
    crown.add(ball(r, r * 0.92, r, i ? 18 : 22), i % 3 === 2 ? LEAF_DARK : LEAF, { p: c }),
  );
  /** A spot on the outside of the crown, never one that another ball of leaves covers. */
  const outside = (low, high, sink) => {
    for (;;) {
      const { c, r } = lobes[Math.floor(roll() * lobes.length)];
      const a = roll() * TAU;
      const up = low + roll() * (high - low);
      const flat = Math.sqrt(1 - up * up);
      const p = [
        c[0] + Math.sin(a) * flat * r * sink,
        c[1] + up * r * 0.92 * sink,
        c[2] + Math.cos(a) * flat * r * sink,
      ];
      if (lobes.every((l) => Math.hypot(p[0] - l.c[0], (p[1] - l.c[1]) / 0.92, p[2] - l.c[2]) > l.r * sink - 0.01))
        return p;
    }
  };
  // Lighter discs in the leaves, as they are drawn.
  for (let i = 0; i < 9; i += 1)
    crown.add(ball(0.4, 0.4, 0.4, 12), ['#76CC8C', '#4FAE6E'], { p: outside(0.1, 0.85, 0.8) });
  const apples = new Kit();
  for (let i = 0; i < 11; i += 1)
    apples.add(ball(0.115, 0.115, 0.115, 9), ['#E5483F', '#C22F36', 1.4], { p: outside(-0.3, 0.5, 0.95) });
  return { trunk: trunk.geometry(), crown: crown.geometry(), apples: apples.geometry() };
}

/**
 * Many of one kind. show(at, seen) draws only what lies in the view, seen(x, z), and what is so close
 * to the middle of the picture that its shadow falls into it. Only the close ones cast one.
 * reach: from how far away nobody can make them out any more.
 */
export function planted(geometry, places, material, { shadow = true, reach = Infinity } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, places.length);
  const o = new THREE.Object3D();
  // The ground is drawn from flat pieces and lies a little lower than the hills it stands for.
  const spots = places.map(({ x, z, y = heightAt(x, z) - 0.05, s = 1, turn = 0 }, i) => {
    o.position.set(x, y, z);
    o.rotation.set(0, turn, 0);
    o.scale.setScalar(s);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    return { x, z, s, matrix: o.matrix.clone() };
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  let [close, all, last] = [places.length, places.length, ''];
  let off = new Set();
  /** Which of them is drawn in which place. */
  let order = spots.map((_, i) => i);
  /** Whoever is being shaken: how far each of them leans over, towards x and z. */
  const leans = new Map();
  const matrixOf = (n) => {
    const { matrix } = spots[n];
    const lean = leans.get(n);
    if (!lean) return matrix;
    const [x, y, z] = matrix.elements.slice(12);
    return o.matrix
      .makeRotationFromEuler(o.rotation.set(lean[1], 0, -lean[0]))
      .multiply(matrix)
      .setPosition(x, y, z);
  };
  /** Lets one of them lean over, or stand straight again with null. */
  mesh.userData.lean = (n, lean) => {
    if (lean) leans.set(n, lean);
    else leans.delete(n);
    const at = order.indexOf(n);
    if (at < 0) return;
    mesh.setMatrixAt(at, matrixOf(n));
    mesh.instanceMatrix.needsUpdate = true;
  };
  mesh.userData.isOff = (n) => off.has(n);
  /** Whatever stands where covers(x, z, r) says so makes room. r: how wide one of them is. */
  mesh.userData.part = (covers, r) => {
    off = new Set(spots.flatMap((spot, i) => (covers(spot.x, spot.z, r * spot.s) ? [i] : [])));
    last = '';
  };
  /** Which share of them is there at this time of the year. */
  mesh.userData.share = 1;
  mesh.userData.show = (at, seen) => {
    const near = [];
    const rest = [];
    const many = Math.round(spots.length * mesh.userData.share);
    spots.forEach((spot, i) => {
      if (i >= many || off.has(i)) return;
      const far = Math.hypot(spot.x - at.x, spot.z - at.z);
      if (far < 20) near.push(i);
      else if (far < reach && seen(spot.x, spot.z)) rest.push(i);
    });
    const now = [...near, ...rest];
    [close, all] = [near.length, now.length];
    mesh.count = all;
    const key = now.join();
    if (key === last) return;
    last = key;
    order = now;
    now.forEach((n, i) => mesh.setMatrixAt(i, matrixOf(n)));
    mesh.instanceMatrix.needsUpdate = true;
  };
  mesh.onBeforeShadow = () => (mesh.count = close);
  mesh.onAfterShadow = () => (mesh.count = all);
  return mesh;
}

/**
 * clear: where nothing grows. fine: how finely it is all modelled, less for whoever stays at a distance.
 * wide: something grows on the far side of the island as well, for whoever sails around it.
 * more: further trees, as [x, z, size]. year: they turn with the seasons, see grow().
 */
export function plants(clear, { fine = 1, wide = false, more = [], year = false } = {}) {
  const { detail } = quality;
  quality.detail = detail * fine;
  const g = new THREE.Group();
  const roll = dice(99);
  const free = (x, z, r) => clear.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + r);
  const solid = [];

  /* trees: a few by hand where they frame the view, the rest scattered on the hills */
  const trees = [
    [14.4, -5.4, 1.12],
    [15.8, -0.8, 0.95],
    [13.2, 4.6, 1.05],
    [17.6, -10.2, 1.2],
    [15.4, -18.4, 1.05],
    [11, -21.5, 0.95],
    [-0.6, -23.2, 0.85],
    [4.6, -28.6, 1.05],
    [-3.6, -34.4, 0.9],
    [7.6, -39, 1.1],
    [1, -41, 1.15],
    [21, -4, 1.1],
    [22.5, -14, 1.15],
    [20, -22, 1],
    [28, -20, 1.1],
    [10, 9.6, 1.05],
    [15.3, 9.3, 1.1],
    [34.5, -25.4, 1.1],
    [11.4, -45, 1.1],
    [30, -46, 1.2],
    [-6, -41, 0.85],
    [25, 5, 1.1],
    [30, -2, 1.2],
  ]
    .map(([x, z, s]) => ({ x, z, s, turn: roll() * TAU }))
    .filter(({ x, z, s }) => free(x, z, 0.4) && toPaths(x, z) > 1 + 1.7 * s);
  const later = dice(7);
  if (wide) {
    const far = [
      [38, -13, 1.1],
      [41.5, -5, 1],
      [37, 3, 1.15],
      [40, 9.5, 0.95],
      [33, 13, 1.1],
      [27, 20, 1.05],
      [19.5, 21, 1.15],
      [9, 19, 1],
      [1, 21, 0.9],
      [37, -19, 1.05],
      [42, -24, 1.1],
      [43, -35, 1],
      [38, -44, 1.15],
      [30, -53, 1.05],
      [21.5, -54.5, 1.1],
      [12, -52.5, 0.95],
      [3, -52, 1.05],
      [24, 12, 1.1],
      [-7, 23, 0.85],
      ...more,
    ].map(([x, z, s]) => ({ x, z, s, turn: later() * TAU }));
    trees.push(...far.filter(({ x, z, s }) => isMeadow(x, z, 0.4) && free(x, z, 0.4) && toPaths(x, z) > 1 + 1.7 * s));
  }
  for (const t of trees) solid.push({ x: t.x, z: t.z, r: 0.42 * t.s, wide: 1.5 * t.s });
  const kinds = [5, 12, 31].map(treeShape);
  const still = year ? OPEN : VEIL;
  const sway = toon({ wave: 0.35, veil: true, leaf: year, snow: year });
  const hang = year ? toon({ wave: 0.35, veil: true, fruit: true }) : sway;
  const fruits = [];
  kinds.forEach((kind, k) => {
    const places = trees.filter((_, i) => i % 3 === k);
    fruits.push(planted(kind.apples, places, hang, { shadow: false }));
    g.add(planted(kind.trunk, places, still), planted(kind.crown, places, sway), fruits.at(-1));
  });

  /* bushes */
  const bush = new Kit();
  for (const [x, y, z, s] of [
    [0, 0.3, 0, 0.62],
    [0.55, 0.2, 0.1, 0.44],
    [-0.5, 0.22, 0.12, 0.48],
    [0.1, 0.25, 0.42, 0.42],
  ])
    bush.add(ball(s, s * 0.86, s, 12), LEAF, { p: [x, y, z] });
  for (const [x, y, z] of [
    [0.1, 0.72, 0.3],
    [-0.52, 0.5, 0.42],
    [0.62, 0.42, 0.34],
  ])
    bush.add(ball(0.18, 0.18, 0.14, 8), ['#76CC8C', '#4FAE6E'], { p: [x, y, z] });
  const bushes = [];
  while (bushes.length < 34) {
    const x = -8 + roll() * 42;
    const z = 14 - roll() * 60;
    if (isMeadow(x, z, 1.1) && free(x, z, 1) && toPaths(x, z) > 1.9)
      bushes.push({ x, z, s: 0.75 + roll() * 0.7, turn: roll() * TAU });
  }
  for (let i = 0; wide && i < 400 && bushes.length < 60; i += 1) {
    const [x, z] = [-12 + later() * 60, 30 - later() * 88];
    const inside = x < 30 && z < 14 && z > -44;
    if (!inside && isMeadow(x, z, 0.8) && free(x, z, 1) && toPaths(x, z) > 1.9)
      bushes.push({ x, z, s: 0.8 + later() * 0.8, turn: later() * TAU });
  }
  const thicket = planted(bush.geometry(), bushes, toon({ wave: 0.3, veil: true, leaf: year, snow: year }));
  g.add(thicket);

  /* tufts of grass and small flowers */
  const tuft = new Kit();
  for (const [x, r, h] of [
    [-0.05, 16, 0.2],
    [0, 0, 0.27],
    [0.05, -18, 0.21],
  ])
    tuft.add(
      grid((u, v) => new THREE.Vector3((u - 0.5) * 0.075 * (1 - v ** 1.6), h * v, 0.02 * v * v), 1, 3),
      ['#6FC985', '#4FAE6E'],
      { r: [0, 0, r], p: [x, 0, 0] },
    );
  const tufts = [];
  const flowers = [[], [], []];
  for (let i = 0; i < 2600 && tufts.length < 520; i += 1) {
    const x = -10 + roll() * 40;
    const z = 14 - roll() * 56;
    if (!isMeadow(x, z, 0.35) || !free(x, z, 0)) continue;
    if (i % 5) tufts.push({ x, z, s: 0.8 + roll() * 0.7, turn: roll() * TAU });
    else flowers[i % 3].push({ x, z, s: 0.85 + roll() * 0.5, turn: roll() * TAU });
  }
  const grass = planted(tuft.geometry(), tufts, toon({ wave: 2, side: THREE.DoubleSide, leaf: year }), {
    shadow: false,
  });
  const blooms = [];
  g.add(grass);
  [
    [CREAM, SUN],
    [['#F28AAA', '#D9648B'], CREAM],
    [SUN, ['#E98A3A', '#CC6F25']],
  ].forEach(([leaf, eye], k) => {
    const flower = new Kit();
    flower.add(
      turned(
        [
          [0.012, 0],
          [0.01, 0.22],
        ],
        5,
      ),
      LEAF,
    );
    for (let i = 0; i < 5; i += 1) {
      flower.add(ball(0.055, 0.02, 0.04, 7), leaf, { p: [0.06, 0, 0] });
      put(put(flower.parts.at(-1), { r: [0, i * 72, 0] }), { r: [24, 0, 0], p: [0, 0.22, 0] });
    }
    flower.add(ball(0.035, 0.025, 0.035, 8), eye, { p: [0, 0.235, 0.005] });
    blooms.push(planted(flower.geometry(), flowers[k], toon({ wave: 1.6 }), { shadow: false }));
    g.add(blooms.at(-1));
  });

  /* stones and shells on the beach */
  const stones = new Kit();
  let shells = 0;
  for (let i = 0; i < 46; i += 1) {
    const z = 13 - roll() * 44;
    const d = 0.6 + roll() * 4.4;
    let x = -20;
    while (fromShore(x, z) < d && x < 12) x += 0.1;
    if (!free(x, z, 0.4)) continue;
    const y = heightAt(x, z);
    if (i % 3)
      stones.add(
        ball(0.05 + roll() * 0.11, 0.04 + roll() * 0.05, 0.05 + roll() * 0.08, 7),
        roll() > 0.5 ? ROCK : ['#EADBBB', '#CDB68C'],
        { p: [x, y + 0.02, z], r: [0, roll() * 180, 0] },
      );
    else {
      shells += 1;
      for (let k = -2; k <= 2; k += 1)
        stones.add(
          limb([0, 0.02, 0], [Math.sin(k * 0.32) * 0.11, 0.035, Math.cos(k * 0.32) * 0.11], 0.012, 0.026, 4),
          i % 2 ? ['#F9C7D5', '#E39DB3'] : CREAM,
          { p: [x, y + 0.01, z], r: [0, i * 53, 0] },
        );
    }
  }
  g.add(stones.mesh());
  quality.detail = detail;
  const show = (at, seen) => g.children.forEach((mesh) => mesh.userData.show?.(at, seen));
  /** What is there at this time of the year: a share of the grass and of each kind of flower, and whether anything hangs in the trees. */
  const grow = ({ tufts: some = 1, flowers: open = [1, 1, 1], fruit = true }) => {
    grass.userData.share = some;
    blooms.forEach((mesh, k) => (mesh.userData.share = open[k]));
    for (const mesh of fruits) mesh.visible = fruit;
  };
  /** Bushes, grass and flowers make room for whatever is put up. */
  const part = (covers) => {
    for (const [mesh, r] of [[thicket, 0.72], [grass, 0.05], ...blooms.map((mesh) => [mesh, 0.07])])
      mesh.userData.part(covers, r);
  };
  return { group: g, solid, shells, show, grow, part, trees };
}

/** The front garden by the crate: fence, sunflowers and the letter box. */
export function garden() {
  const kit = new Kit();
  const at = (x, z) => [x, heightAt(x, z), z];
  const post = (x, z, turn) => {
    const [px, y, pz] = at(x, z);
    kit.add(plate('M-0.09,0 L-0.09,-0.72 L0,-0.86 L0.09,-0.72 L0.09,0 Z', 0.05, 0.01), CREAM, {
      p: [px, y, pz],
      r: [0, turn, 0],
    });
  };
  const fence = (x0, z0, x1, z1) => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.27);
    const turn = (-Math.atan2(z1 - z0, x1 - x0) * 180) / Math.PI;
    for (let i = 0; i <= n; i += 1) post(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, turn);
    for (const h of [0.26, 0.56])
      kit.add(limb([x0, heightAt(x0, z0) + h, z0], [x1, heightAt(x1, z1) + h, z1], 0.032, 0.032, 8), CREAM);
  };
  fence(12.4, -0.9, 14.2, 2);
  fence(14.2, 2, 11, 4);
  const flower = (x, z, h, turn) => {
    const [px, y, pz] = at(x, z);
    kit.add(
      sweep(
        [
          [0, 0, 0],
          [0.04, h * 0.5, 0],
          [0, h, 0],
        ],
        0.03,
        { rows: 8, seg: 8 },
      ),
      LEAF,
      { p: [px, y, pz] },
    );
    for (const [k, s] of [
      [0.35, 1],
      [0.55, -1],
    ])
      kit.add(ball(0.17, 0.02, 0.09, 12), LEAF, { p: [px + s * 0.17, y + h * k, pz], r: [0, 0, s * 24] });
    const from = kit.parts.length;
    for (let i = 0; i < 14; i += 1)
      put(
        kit
          .add(ball(0.13, 0.055, 0.02, 8), i % 2 ? SUN : ['#F2B92E', '#DB9E1C'], { p: [0.23, 0, i % 2 ? 0.01 : -0.01] })
          .parts.at(-1),
        { r: [0, 0, (i / 14) * 360] },
      );
    kit.add(ball(0.17, 0.17, 0.07, 18), TIMBER, { p: [0, 0, 0.02] });
    kit.add(ball(0.09, 0.09, 0.05, 14), ['#C98A52', '#A56B42'], { p: [0, 0, 0.05] });
    for (const part of kit.parts.slice(from)) put(part, { p: [px, y + h, pz + 0.05], r: [-12, turn, 0] });
  };
  flower(13, 0.9, 1.35, -30);
  flower(13.5, 2, 1.7, -20);
  flower(12.4, 2.6, 1.15, -40);
  // Piko's letter box
  const [bx, by, bz] = at(5, -2.9);
  kit.add(board(0.11, 1.05, 0.11, 0.02), PLANK, { p: [bx, by + 0.5, bz] });
  const box = kit.parts.length;
  kit.add(
    sweep(
      [
        [0, 0, -0.3],
        [0, 0, 0.3],
      ],
      0.19,
      { rows: 2, seg: 22 },
    ),
    BERRY,
    { p: [0, 0.16, 0] },
  );
  kit.add(board(0.38, 0.2, 0.62, 0.02), BERRY, { p: [0, 0.06, 0] });
  kit.add(board(0.26, 0.17, 0.02, 0.006), CREAM, { p: [0, 0.14, 0.345] });
  kit.add(plate('M-0.1,-0.06 L0,0.02 L0.1,-0.06', 0.02, 0.003), ['#D9C7A2', '#BBA67C'], { p: [0, 0.15, 0.36] });
  kit.add(board(0.03, 0.34, 0.03, 0.006), SUN, { p: [0.22, 0.3, -0.05] });
  kit.add(board(0.03, 0.12, 0.19, 0.01), SUN, { p: [0.22, 0.43, 0.05] });
  for (const part of kit.parts.slice(box)) put(part, { p: [bx, by + 1.04, bz], r: [0, -24, 0] });
  return {
    group: group(null, kit.mesh()),
    solid: [
      { x: bx, z: bz, r: 0.24 },
      { x: 13.3, z: 0.6, r: 0.7 },
      { x: 13.6, z: 2.4, r: 0.8 },
      { x: 12, z: 3.4, r: 0.7 },
    ],
  };
}

/** A signpost where paths meet. signs: [what it says, { x, z } where that is], from top to bottom. Every arrow points straight there. */
export function signpost(
  { x, z } = PLACES.sign,
  signs = [
    ['Backhaus', PLACES.oven],
    ['Steg', PLACES.jetty],
    ['Leuchtturm', PLACES.tower],
  ],
) {
  const kit = new Kit();
  const y = heightAt(x, z);
  kit.add(board(0.14, 2.1, 0.14, 0.025), TIMBER, { p: [0, 1, 0] });
  kit.add(ball(0.1, 0.1, 0.1, 12), BERRY, { p: [0, 2.12, 0] });
  const g = group({ x, z, y }, kit.mesh([0, 0, 0], VEIL));
  const w = 1.35;
  for (const [n, [text, goal]] of signs.entries()) {
    const arm = new Kit();
    arm.add(plate(`M-0.12,-0.15 L${w - 0.25},-0.15 L${w - 0.05},0 L${w - 0.25},0.15 L-0.12,0.15 Z`, 0.07, 0.012), WOOD);
    const mesh = arm.mesh([0, 0, 0], VEIL);
    const words = picture(
      1.05,
      0.26,
      (ctx) => {
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#5A3418';
        write(ctx, text, 0.525, 0.14, 0.17, { most: 0.96, align: 'center' });
      },
      { scale: 240 },
    );
    // One can read it from both sides.
    for (const side of [1, -1]) {
      const label = sheet(1.05, 0.26, words, { shade: '#C0A890', veil: true });
      label.position.set(0.5, 0, side * 0.037);
      label.rotation.y = side > 0 ? 0 : Math.PI;
      mesh.add(label);
    }
    mesh.position.set(0, 1.82 - n * 0.36, 0);
    mesh.rotation.y = Math.atan2(z - goal.z, goal.x - x);
    // The arm sits on the south side of the post, where one stands most of the time.
    mesh.translateZ(Math.cos(mesh.rotation.y) < 0 ? -0.1 : 0.1);
    g.add(mesh);
  }
  return { group: g, solid: { x, z, r: 0.2 } };
}

/* ------------------------------------------------------------------ the big line */

export function gate() {
  const { x, z, width } = PLACES.gate;
  const kit = new Kit();
  const ends = [-width / 2, width / 2].map((dx) => new THREE.Vector3(x + dx, heightAt(x + dx, z), z));
  for (const e of ends) {
    kit.add(
      turned(
        [
          [0, -0.3],
          [0.15, -0.3],
          [0.11, 4.5],
          [0, 4.5],
        ],
        18,
      ),
      CREAM,
      { p: [e.x, e.y, e.z] },
    );
    for (const h of [0.7, 1.9, 3.1])
      kit.add(
        turned(
          [
            [0.14, h],
            [0.15, h + 0.02],
            [0.14, h + 0.42],
            [0.13, h + 0.44],
          ],
          18,
        ),
        BERRY,
        { p: [e.x, e.y, e.z] },
      );
    kit.add(ball(0.2, 0.2, 0.2, 18), [...SUN, 0.8], { p: [e.x, e.y + 4.62, e.z] });
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU;
      kit.add(ball(0.17, 0.12, 0.15, 10), i % 2 ? ROCK : ['#9CA1C6', '#8287AE'], {
        p: [e.x + Math.sin(a) * 0.32, e.y + 0.05, e.z + Math.cos(a) * 0.32],
      });
    }
    // A cleat with the coiled line.
    kit.add(ring(0.12, 0.022, 18, 6), ['#EADBBB', '#D0BC93'], { p: [e.x, e.y + 1.25, e.z + 0.17] });
    kit.add(ring(0.09, 0.022, 18, 6), ['#EADBBB', '#D0BC93'], { p: [e.x, e.y + 1.22, e.z + 0.2] });
  }
  const top = ends.map((e) => new THREE.Vector3(e.x, e.y + 4.3, e.z));
  const cord = new Kit();
  const line = new THREE.Group();
  /** A place on the line, t from 0 (left) to 1 (right). */
  const on = (t, low = line.position.y) =>
    new THREE.Vector3()
      .lerpVectors(top[0], top[1], t)
      .setY(top[0].y + (top[1].y - top[0].y) * t - 0.55 * 4 * t * (1 - t) + low);
  cord.add(
    sweep(
      Array.from({ length: 9 }, (_, i) => on(i / 8, 0)),
      0.022,
      { rows: 40, seg: 8 },
    ),
    NAVY,
  );
  for (const e of top) cord.add(ring(0.17, 0.035, 20, 8), SUN, { p: [e.x, e.y, e.z], r: [90, 0, 0] });
  line.add(cord.mesh([0, 0, 0], VEIL));
  /** 1 is up, 0 is within reach of a hand: the line runs on both masts like a halyard. */
  const raise = (k) => (line.position.y = -1.9 * (1 - k));
  return {
    group: group(null, kit.mesh([0, 0, 0], VEIL), line),
    on,
    raise,
    solid: ends.map((e) => ({ x: e.x, z: e.z, r: 0.3 })),
  };
}

/** What can stand on a pennant, drawn as wide as the pennant is at the top. */
export const EMBLEMS = {
  lens(ctx, w) {
    const [x, y, r] = [w * 0.45, w * 0.36, w * 0.19];
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#8A5633';
    ctx.lineWidth = w * 0.085;
    ctx.beginPath();
    ctx.moveTo(x + r * 0.9, y + r * 0.9);
    ctx.lineTo(x + r * 1.75, y + r * 1.75);
    ctx.stroke();
    ctx.fillStyle = '#D9F2FF';
    ctx.strokeStyle = '#FFD24A';
    ctx.lineWidth = w * 0.06;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = w * 0.035;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.58, Math.PI * 1.05, Math.PI * 1.5);
    ctx.stroke();
  },
  roll(ctx, w) {
    const [x, y, r] = [w * 0.5, w * 0.4, w * 0.25];
    ctx.fillStyle = '#E3A05A';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#9C5A2A';
    ctx.lineWidth = w * 0.036;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let a = 0.6; a < 16; a += 0.15) ctx.lineTo(x + Math.cos(a) * r * 0.055 * a, y + Math.sin(a) * r * 0.055 * a);
    ctx.stroke();
    ctx.strokeStyle = '#FFF8EC';
    ctx.lineWidth = w * 0.03;
    for (const [dx, dy] of [
      [-0.5, -0.45],
      [0.05, -0.72],
      [0.5, -0.3],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x + dx * r, y + dy * r);
      ctx.lineTo(x + (dx + 0.12) * r, y + (dy + 0.42) * r);
      ctx.stroke();
    }
  },
};

/** The pennant of somebody who has helped the bay. It moves like cloth. */
export function bigPennant(draw, [light, shade, shine = 0, glow = 0]) {
  const [W, H] = [1.2, 1.55];
  const texture = picture(
    W,
    H,
    (ctx, w, h) => {
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.fillRect(0, 0, w, 0.085);
      draw(ctx, w, h);
    },
    { scale: 260 },
  );
  const geometry = new THREE.PlaneGeometry(1, 1, 10, 14);
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    const v = 0.5 - at.getY(i);
    const x = at.getX(i) * W * (1 - v ** 1.5);
    at.setXYZ(i, x, -v * H, 0);
    geometry.attributes.uv.setXY(i, x / W + 0.5, 1 - v);
  }
  const [a, b] = [ink(light), ink(shade)];
  paint(geometry, [
    new THREE.Color(1, 1, 1),
    new THREE.Color(b.r / Math.max(a.r, 0.02), b.g / Math.max(a.g, 0.02), b.b / Math.max(a.b, 0.02)),
    shine,
    glow,
  ]);
  const mesh = new THREE.Mesh(geometry, toon({ map: texture, side: THREE.DoubleSide }));
  mesh.castShadow = true;
  const rest = at.array.slice();
  // Cloth: the tip follows the wind a little later than the upper edge.
  mesh.userData.flutter = (t, wind) => {
    for (let i = 0; i < at.count; i += 1) {
      const hang = -rest[i * 3 + 1] / H;
      at.setZ(
        i,
        hang * (0.06 + 0.1 * wind) * Math.sin(t * (1.9 + wind) + rest[i * 3] * 3 - hang * 3) +
          hang * hang * 0.16 * wind,
      );
    }
    at.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  return mesh;
}

/** Letters that rise from somebody who is asleep. */
export function snore(at) {
  const g = new THREE.Group();
  const letters = Array.from({ length: 3 }, (_, i) => {
    const mesh = sheet(
      1,
      1,
      picture(
        1,
        1,
        (ctx) => {
          ctx.font = '800 0.86px "Shantell Sans"';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 0.15;
          ctx.strokeStyle = '#3A4390';
          ctx.strokeText('Z', 0.5, 0.54);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText('Z', 0.5, 0.54);
        },
        { scale: 180 },
      ),
      { glow: 1, side: THREE.DoubleSide },
    );
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    g.add(mesh);
    return { mesh, phase: i / 3 };
  });
  /** They drift to the right of whoever looks from "yaw". */
  const move = (t, power, yaw) => {
    g.visible = power > 0;
    for (const { mesh, phase } of letters) {
      const k = (t * 0.2 + phase) % 1;
      const side = 0.7 + k * 1.5 + Math.sin(k * 9) * 0.16;
      mesh.position.set(at.x + Math.cos(yaw) * side, at.y + 0.9 + k * 2.4, at.z - Math.sin(yaw) * side);
      mesh.rotation.set(0, yaw, Math.sin(t * 1.4 + phase * 7) * 0.2);
      mesh.scale.setScalar(Math.max(0.001, power * Math.min(1, Math.sin(Math.PI * k) * 1.6) * (0.5 + k * 0.7)));
    }
  };
  return { group: g, move };
}

/* ------------------------------------------------------------------ chains of pennants */

export function pennants(lines) {
  const cords = new Kit();
  const flags = [];
  let colour = 0;
  for (const { from, to, sag = 0.5, gap = 0.52 } of lines) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const on = (t) => new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0));
    cords.add(
      sweep(
        Array.from({ length: 9 }, (_, i) => on(i / 8)),
        0.016,
        { rows: 36, seg: 6 },
      ),
      NAVY,
    );
    const length = a.distanceTo(b);
    const n = Math.floor((length - 0.5) / gap);
    for (let i = 0; i < n; i += 1) {
      const t = (0.25 + gap / 2 + i * gap) / length;
      if (t > 1 - 0.2 / length) break;
      const d = on(t + 0.01)
        .sub(on(t - 0.01))
        .normalize();
      flags.push({
        at: on(t),
        turn: Math.atan2(-d.z, d.x),
        tilt: Math.asin(d.y),
        tone: FLAGS[colour++ % FLAGS.length],
      });
    }
  }
  const geometry = new THREE.BufferGeometry();
  const rows = 4;
  const position = [];
  const index = [];
  for (let j = 0; j <= rows; j += 1) {
    const v = j / rows;
    const w = 0.19 * (1 - v);
    for (const s of [-1, 0, 1]) position.push(s * w, -v * 0.44, 0.02 * Math.sin(v * 3) * (1 - Math.abs(s)));
    if (j < rows)
      for (const k of [0, 1]) {
        const p = j * 3 + k;
        index.push(p, p + 3, p + 1, p + 1, p + 3, p + 4);
      }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geometry, toon({ side: THREE.DoubleSide, veil: true }), flags.length);
  const tones = new Float32Array(flags.length * 3);
  const shades = new Float32Array(flags.length * 3);
  flags.forEach(({ tone }, i) => {
    const [l, s] = tone.map(ink);
    tones.set([l.r, l.g, l.b], i * 3);
    shades.set([s.r, s.g, s.b], i * 3);
  });
  geometry.setAttribute('tone', new THREE.InstancedBufferAttribute(tones, 3));
  geometry.setAttribute('shade', new THREE.InstancedBufferAttribute(shades, 3));
  geometry.setAttribute('fx', new THREE.InstancedBufferAttribute(new Float32Array(flags.length * 2), 2));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const o = new THREE.Object3D();
  o.rotation.order = 'YZX';
  const move = (t, wind) => {
    flags.forEach(({ at, turn, tilt }, i) => {
      o.position.copy(at);
      o.rotation.set(-0.12 * wind + Math.sin(t * (1.6 + wind * 0.8) + i * 0.9) * (0.1 + 0.16 * wind), turn, tilt);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  move(0, 1);
  return { group: group(null, cords.mesh([0, 0, 0], VEIL), mesh), move };
}

export function pole(x, z, h) {
  const kit = new Kit();
  const y = heightAt(x, z);
  kit.add(
    turned(
      [
        [0, -0.3],
        [0.075, -0.3],
        [0.055, h],
        [0, h],
      ],
      14,
    ),
    CREAM,
    { p: [x, y, z] },
  );
  kit.add(ball(0.11, 0.11, 0.11, 14), [...SUN, 0.8], { p: [x, y + h + 0.06, z] });
  return { group: group(null, kit.mesh([0, 0, 0], VEIL)), top: [x, y + h - 0.08, z], solid: { x, z, r: 0.18 } };
}

/* ------------------------------------------------------------------ things to read */

export function bottle() {
  const glass = new Kit();
  glass.add(
    turned(
      [
        [0, 0],
        [0.11, 0],
        [0.125, 0.03],
        [0.125, 0.3],
        [0.05, 0.42],
        [0.045, 0.52],
        [0.055, 0.53],
        [0.055, 0.56],
        [0, 0.56],
      ],
      22,
    ),
    ['#BDEFE6', '#86CFC4', 2],
  );
  const mesh = glass.mesh([0, 0, 0], toon({ transparent: true }));
  mesh.material.opacity = 0.55;
  mesh.renderOrder = 3;
  const inside = new Kit();
  inside.add(limb([0, 0.06, 0], [0, 0.32, 0], 0.055, 0.055, 14), CREAM);
  inside.add(
    turned(
      [
        [0.058, 0.17],
        [0.062, 0.18],
        [0.062, 0.215],
        [0.058, 0.225],
      ],
      14,
    ),
    BERRY,
  );
  inside.add(
    turned(
      [
        [0, 0.5],
        [0.04, 0.5],
        [0.045, 0.62],
        [0, 0.63],
      ],
      12,
    ),
    WOOD,
  );
  const holder = new THREE.Group();
  holder.add(inside.mesh(), mesh);
  holder.rotation.set(0.5, 0.4, 1.12);
  const g = new THREE.Group();
  g.add(holder);
  g.position.set(PLACES.bottle.x, 0.16, PLACES.bottle.z);
  g.scale.setScalar(1.5);
  return g;
}

/** The notice board beside the line. */
export function notice(lines) {
  const kit = new Kit();
  for (const x of [-0.72, 0.72]) kit.add(board(0.12, 1.9, 0.12, 0.02), TIMBER, { p: [x, 0.85, 0] });
  kit.add(board(1.75, 1.16, 0.09, 0.03), WOOD, { p: [0, 1.32, 0.05] });
  for (const s of [-1, 1])
    kit.add(board(1.02, 0.07, 0.42, 0.02), BERRY, { p: [s * 0.47, 2.02, 0.05], r: [0, 0, -s * 14] });
  const g = group({ ...PLACES.board, turn: -0.42 }, kit.mesh());
  const paper = sheet(
    1.5,
    0.95,
    picture(
      1.5,
      0.95,
      (ctx, w, h) => {
        ctx.fillStyle = '#FFF8EC';
        ctx.beginPath();
        ctx.roundRect(0.02, 0.02, w - 0.04, h - 0.04, 0.05);
        ctx.fill();
        const [title, ...rest] = lines;
        const most = w - 0.18;
        ctx.fillStyle = '#3A4390';
        write(ctx, title, 0.09, 0.22, 0.14, { most });
        const size = fitting(ctx, rest, 0.125, most);
        rest.forEach((line, i) => {
          ctx.fillStyle = ['#C63E68', '#1C8E84', '#4F5FCC'][i % 3];
          write(ctx, line, 0.09, 0.44 + i * 0.19, size);
        });
      },
      { scale: 260 },
    ),
    { shade: '#C9C0DE' },
  );
  paper.position.set(0, 1.32, 0.102);
  g.add(paper);
  return { group: g, solid: { ...PLACES.board, r: 0.75 } };
}

/* ------------------------------------------------------------------ whale, gulls, clouds, little boat */

export function whale() {
  const kit = new Kit();
  const SKIN = ['#6F7FE0', '#4F5FCC', 0.5];
  const spine = [
    [-2.5, 0.5, 0],
    [-1.7, 0.1, 0],
    [-0.6, 0, 0],
    [0.6, 0.06, 0],
    [1.5, 0.02, 0],
    [2.0, -0.02, 0],
  ];
  kit.add(sweep(spine, [0.1, 0.34, 0.86, 1.08, 0.92, 0.5], { rows: 34, seg: 32 }), (x, y) =>
    y < -0.28 ? CREAM : SKIN,
  );
  for (const s of [-1, 1]) {
    kit.add(ball(0.52, 0.09, 0.28, 18), SKIN, { p: [-2.75, 0.66, s * 0.36], r: [s * 14, s * 34, 12] });
    kit.add(ball(0.5, 0.08, 0.24, 16), SKIN, { p: [0.6, -0.42, s * 1.12], r: [s * 32, s * 28, 0] });
    kit.add(ball(0.13, 0.15, 0.06, 14), ['#FFFFFF', '#E3E6F8'], { p: [1.5, 0.16, s * 0.86], r: [0, s * 24, 0] });
    kit.add(ball(0.075, 0.09, 0.04, 12), ['#1E2452'], { p: [1.545, 0.15, s * 0.905], r: [0, s * 24, 0] });
    kit.add(ball(0.13, 0.08, 0.04, 12), ['#F59AB4', '#DC7E9B'], { p: [1.32, -0.12, s * 0.97], r: [0, s * 14, 0] });
    kit.add(
      sweep(
        [
          [1.95, -0.16, s * 0.5],
          [1.7, -0.27, s * 0.8],
          [1.35, -0.22, s * 0.99],
        ],
        0.022,
        { rows: 12, seg: 6 },
      ),
      NAVY,
    );
  }
  const spout = new Kit();
  for (const s of [-1, 0, 1])
    spout.add(
      sweep(
        [
          [0, 0, 0],
          [s * 0.1, 0.7, 0],
          [s * 0.34, 1.05, 0],
          [s * 0.62, 0.86, 0],
        ],
        [0.07, 0.09, 0.08, 0.05],
        { rows: 14, seg: 10 },
      ),
      ['#E9F8FF', '#BFE6F5', 0, 0.5],
    );
  const water = spout.mesh();
  water.position.set(0.7, 1.05, 0);
  const g = new THREE.Group();
  g.add(kit.mesh(), water);
  g.scale.setScalar(1.2);
  g.visible = false;
  g.userData.spout = water;
  return g;
}

export function gulls() {
  const g = new THREE.Group();
  const birds = [];
  for (let i = 0; i < 4; i += 1) {
    const body = new Kit();
    body.add(ball(0.11, 0.1, 0.24, 14), ['#FFFFFF', '#D5DAF0']);
    body.add(ball(0.08, 0.08, 0.09, 12), ['#FFFFFF', '#D5DAF0'], { p: [0, 0.07, 0.24] });
    body.add(limb([0, 0.06, 0.32], [0, 0.05, 0.41], 0.025, 0.008, 8), SUN);
    const bird = new THREE.Group();
    bird.add(body.mesh());
    const wings = [-1, 1].map((s) => {
      const wing = new Kit();
      wing.add(ball(0.32, 0.025, 0.12, 14), ['#FFFFFF', '#C5CDEC'], { p: [s * 0.3, 0, 0] });
      wing.add(ball(0.1, 0.02, 0.07, 10), ['#5C6699', '#4A5283'], { p: [s * 0.58, 0, -0.03] });
      const mesh = wing.mesh();
      mesh.position.set(s * 0.05, 0.04, 0);
      bird.add(mesh);
      return mesh;
    });
    g.add(bird);
    birds.push({
      bird,
      wings,
      r: 6 + i * 3.2,
      h: 7 + i * 1.3,
      speed: 0.2 - i * 0.02,
      phase: i * 2.1,
      cx: -7 + i * 2.5,
      cz: -13 - i * 4,
    });
  }
  g.traverse((o) => (o.castShadow = false));
  const move = (t) => {
    for (const { bird, wings, r, h, speed, phase, cx, cz } of birds) {
      const a = t * speed + phase;
      bird.position.set(cx + Math.cos(a) * r, h + Math.sin(a * 2.3) * 0.6, cz + Math.sin(a) * r * 0.8);
      bird.rotation.set(0, -a, -0.2, 'YXZ');
      const beat = Math.sin(t * 5 + phase) * 0.45 * (0.55 + 0.45 * Math.sin(t * 0.6 + phase));
      wings[0].rotation.z = -beat - 0.12;
      wings[1].rotation.z = beat + 0.12;
    }
  };
  move(0);
  return { group: g, move };
}

export function clouds() {
  const g = new THREE.Group();
  const roll = dice(17);
  const list = [];
  for (let i = 0; i < 9; i += 1) {
    const kit = new Kit();
    const CLOUD = ['#FFFFFF', '#DCE8FA', 0, 0.35];
    for (const [x, y, s] of [
      [0, 0, 1],
      [1.05, -0.12, 0.76],
      [-1.0, -0.16, 0.7],
      [0.45, 0.42, 0.72],
      [1.75, -0.34, 0.44],
      [-1.65, -0.36, 0.42],
    ])
      kit.add(ball(s * 1.12, s * 0.82, s * 0.8, 12), CLOUD, { p: [x, y, 0] });
    const mesh = kit.mesh();
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    const a = -2.5 + (i / 8) * 3.4;
    mesh.scale.setScalar(1.6 + roll() * 1.5);
    mesh.position.set(Math.sin(a) * 58, 17 + roll() * 9, -10 - Math.cos(a) * 52);
    g.add(mesh);
    list.push({ mesh, x: mesh.position.x });
  }
  const move = (offset) =>
    list.forEach(({ mesh, x }, i) => {
      mesh.position.x = ((((x + offset * (0.6 + (i % 3) * 0.2) + 75) % 150) + 150) % 150) - 75;
      // Wherever a cloud drifts, it shows the bay its broad side.
      mesh.rotation.y = Math.atan2(mesh.position.x, mesh.position.z + 10);
    });
  return { group: g, move };
}

export function sailboat() {
  const kit = new Kit();
  kit.add(
    sweep(
      [
        [-0.95, 0.12, 0],
        [0, 0, 0],
        [1.05, 0.16, 0],
      ],
      [0.12, 0.42, 0.06],
      { rows: 18, seg: 18 },
    ),
    BERRY,
    { s: [1, 0.8, 1] },
  );
  kit.add(limb([0, 0.2, 0], [0, 2.5, 0], 0.035, 0.03, 8), PLANK);
  kit.add(plate('M0.08,-0.5 L0.08,-2.4 L0.95,-0.5 Z', 0.04, 0.008), CREAM);
  kit.add(plate('M-0.08,-0.5 L-0.08,-2.0 L-0.7,-0.5 Z', 0.04, 0.008), SUN);
  const g = new THREE.Group();
  g.add(kit.mesh());
  g.scale.setScalar(1.5);
  g.position.set(-31, 0, -21);
  return g;
}

export function buoy() {
  const kit = new Kit();
  kit.add(
    turned(
      [
        [0, -0.3],
        [0.3, -0.3],
        [0.36, 0],
        [0.3, 0.2],
        [0.08, 0.66],
        [0, 0.66],
      ],
      20,
    ),
    BERRY,
  );
  kit.add(
    turned(
      [
        [0.27, 0.24],
        [0.285, 0.26],
        [0.2, 0.42],
        [0.18, 0.42],
      ],
      20,
    ),
    CREAM,
  );
  kit.add(ball(0.09, 0.09, 0.09, 12), [...SUN, 0, -1], { p: [0, 0.76, 0] });
  const g = new THREE.Group();
  g.add(kit.mesh());
  g.position.set(-15.5, 0, -17.5);
  return g;
}

/** Puffs from the chimney. */
export function smoke(at) {
  const g = new THREE.Group();
  const puffs = Array.from({ length: 6 }, (_, i) => {
    const kit = new Kit();
    kit.add(ball(0.24, 0.22, 0.24, 14), ['#FFFFFF', '#E4E1F4', 0, 0.3]);
    const mesh = kit.mesh();
    mesh.castShadow = false;
    g.add(mesh);
    return { mesh, phase: i / 6 };
  });
  g.position.copy(at);
  return {
    group: g,
    move: (t, wind) => {
      for (const { mesh, phase } of puffs) {
        const k = (t * 0.16 + phase) % 1;
        mesh.position.set(Math.sin(k * 7 + phase * 9) * 0.14 + k * k * 1.1 * wind, k * 2.6, 0);
        mesh.scale.setScalar(Math.sin(Math.PI * Math.min(1, k * 1.04)) * (0.7 + k * 0.9) + 0.001);
      }
    },
  };
}
