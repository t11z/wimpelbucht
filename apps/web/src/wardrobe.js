/*
 * The wardrobe. Every garment is cut on the body that is there: cloth lies a few units above the
 * skin, hats sit on the skull they are put on. Six places can be dressed, each with two colours
 * and a print of its own.
 */
import * as THREE from 'three';
import { Cut } from './cut.js';
import { clothMaterial, deep, dyeWith, furMaterial, mix, Pieces } from './dye.js';
import { HEIGHT } from './hair.js';
import { ball, band, bow, grid, limb, plate, put, ring, slab, sweep, turned } from './kit.js';
import { Cover, Heap, Hull, smooth } from './layers.js';
import { BACKS, EARS, HORNS, PILE, TAILS } from './parts.js';
import { towardsSky } from './skull.js';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
/** MAIN carries the print; PLAIN is the same colour without it. */
const [MAIN, TRIM, DARK, GOLD, WHITE, BLACK, PLAIN] = [0, 1, 2, 3, 4, 5, 6];
export const PLACES = ['top', 'bottom', 'shoes', 'hat', 'eyewear', 'neck', 'ear'];
/** Parts of a costume, strapped on: they are painted like fur and keep the colours of their own. */
export const COSTUME = ['mask', 'back', 'tail'];
export const PRINTS = ['uni', 'ringel', 'punkte', 'karo', 'sterne', 'herzen', 'wellen'];

const flat = { shine: 0.06 };
/** A hood hangs over everything else: nothing is laid on top of it. */
const aside = { shine: 0.06, aside: true };
/** Cloth that carries the print. cell and panels are explained in cut.js. */
const printed = (cut = {}, shine = flat.shine) => ({ shine, cut });

class Outfit {
  /** on: what else is worn. layers: how far everything reaches that lies below. */
  constructor(on = {}, { top, all, wide, heap } = {}) {
    Object.assign(this, { on, hull: all ?? top, wide, heap });
  }
  book = new Cut();
  shape = new Pieces(this.book);
  legs = [new Pieces(this.book), new Pieces(this.book)];
  feet = [new Pieces(this.book), new Pieces(this.book)];
  arms = [new Pieces(this.book), new Pieces(this.book)];
  head = new Pieces(this.book);
  /** Swings behind the figure: a cape, the ends of a scarf. */
  loose = new Pieces(this.book);
}

const both = (make) => [-1, 1].forEach((s, i) => make(s, i));
const armLine = (s) => [
  [s * 44, 215, 0],
  [s * 71, 193, 3],
  [s * 85, 163, 9],
  [s * 88, 134, 16],
];

function sleeves(o, { to, out = 3.4, cuff = TRIM, puff = false, tone = MAIN }) {
  both((s, i) => {
    const line = armLine(s);
    const how = tone === MAIN ? printed({ panels: 0 }) : flat;
    if (puff) o.arms[i].add(ball(24, 22, 23, 22), tone, how, { p: [s * 55, 207, 1], r: [0, 0, s * -24] });
    const end = puff ? 0.34 : to;
    o.arms[i].add(
      sweep(line, (t) => 16.8 - 3.2 * t + out + (puff ? 0 : 1.4 * t), { from: 0, to: end, rows: 22, seg: 20 }),
      tone,
      how,
    );
    const curve = new THREE.CatmullRomCurve3(
      line.map((p) => new THREE.Vector3(...p)),
      false,
      'centripetal',
    );
    const p = curve.getPointAt(end);
    const g = ring(16.9 - 3.2 * end + out + (puff ? 0 : 1.4 * end) - 1.2, 3.6, 26, 9);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangentAt(end)));
    g.translate(p.x, p.y, p.z);
    o.arms[i].add(g, cuff, flat);
  });
}
/** Cloth around the body, with a seam at each side when it goes all the way round. */
const cloth = (o, torso, { panels = 2, ...how }, tone = MAIN) =>
  o.shape.add(
    torso.cloth({ seg: 56, rows: 22, a0: 0, a1: TAU, ...how }),
    tone,
    tone === MAIN ? printed({ panels }) : flat,
  );
/** A round hem or seam at a height of the body. */
function hem(o, torso, y, out, thick, tone, { rz = 1 } = {}) {
  const v = torso.at(y);
  const line = Array.from({ length: 24 }, (_, i) => {
    const p = torso.point(v, (i / 24) * TAU, out);
    return [p.x, p.y, p.z * rz];
  });
  o.shape.add(sweep(line, thick, { closed: true, caps: false, rows: 60, seg: 9 }), tone, flat);
}
/** Where a raincoat ends, and how far it stands off the body at a height. */
const COAT = 92;
const coatOut = (y) => 17 - 11 * Math.min(1, Math.max(0, (y - COAT) / 137) * 1.25);
/** A skirt that swings out from a waist, in folds. */
function skirt(o, torso, { from, to, wide, folds = 11, tone = MAIN, hemTone = TRIM }) {
  const v0 = torso.at(from);
  const [rx, rz] = [torso.rx(v0), torso.rz(v0)];
  // Under a raincoat it only swings out where the coat ends.
  const coat = o.on.top === 'mantel' && o.on.bottom === 'rock';
  const at = (u, v, out = 0) => {
    const a = u * TAU;
    const y = from + (to - from) * v;
    const start = o.on.tuck ? Math.max(3, o.hull.out(from, a) + 1) : 3;
    const free = coat ? Math.min(1, Math.max(0, (COAT - y) / (COAT - to))) : 1;
    const wave = Math.sin(a * folds) * 6 * Math.max(0, v - 0.2) * free;
    const swing = start + wide * (0.35 * v + 0.65 * v ** 0.7);
    const under = coat ? torso.rx(torso.at(Math.max(y, COAT))) - rx + coatOut(y) - 3.4 : swing;
    const grow = Math.min(swing, under + (swing - under) * free) + wave + out;
    return new THREE.Vector3(Math.sin(a) * (rx + grow), from + (to - from) * v, Math.cos(a) * (rz + grow * 0.94));
  };
  o.shape.add(
    grid((u, v) => at(u, 1 - v), 132, 18),
    tone,
    printed({ panels: 0 }),
  );
  if (hemTone !== null)
    o.shape.add(
      grid((u, v) => at(u, 1 - v * 0.13, 1.4), 132, 3),
      hemTone,
      flat,
    );
}
function trousers(
  o,
  torso,
  { long = false, out = 2.8, cuff = DARK, top = 142, tone = MAIN, hemline = long ? 31 : 64 },
) {
  const how = (cut) => (tone === MAIN ? printed(cut) : flat);
  // The seat closes below the body in a flat bowl, in one piece with the waist.
  const [low, turn] = [torso.bottom - 5, 0.3];
  const [from, waist] = [torso.at(torso.bottom + 18), torso.at(top)];
  o.shape.add(
    grid(
      (u, v) => {
        const a = u * TAU;
        if (v > turn) return torso.point(from + ((waist - from) * (v - turn)) / (1 - turn), a, out);
        const rim = torso.point(from, a, out);
        const b = (v / turn) * (Math.PI / 2);
        const wide = Math.sin(b) ** 0.8;
        return new THREE.Vector3(rim.x * wide, rim.y - (rim.y - low) * Math.cos(b) ** 0.8, rim.z * wide);
      },
      56,
      30,
    ),
    tone,
    how({ panels: 2 }),
  );
  both((s, i) => {
    // At the top a leg is as deep as the seat, so that the two run into each other. It is closed
    // like a sock, because it comes out behind the seat with every long step.
    const boots = long && o.on.shoes === 'stiefel';
    const end = boots ? 44 : hemline;
    const dome = 0.22;
    const deep = torso.rz(torso.at(96)) * 0.86;
    o.legs[i].add(
      grid(
        (u, w) => {
          const a = u * TAU;
          if (w < dome) {
            const b = (w / dome) * (Math.PI / 2);
            return new THREE.Vector3(
              s * 30 + Math.sin(a) * 25.5 * Math.sin(b),
              100 + 23 * Math.cos(b),
              Math.cos(a) * deep * Math.sin(b),
            );
          }
          const v = (w - dome) / (1 - dome);
          const slim = 1 - (1 - Math.min(1, v * 1.25)) ** 2;
          const y = 100 + (end - 100) * v;
          return new THREE.Vector3(
            s * (30 + 1.6 * v) + Math.sin(a) * (25.5 - (boots ? 3.4 : 2.5) * v),
            y,
            v + Math.cos(a) * (deep * (1 - slim) + (boots ? 22.4 : 23.4) * slim),
          );
        },
        24,
        20,
        { inside: true },
      ),
      tone,
      how({ panels: 0 }),
    );
    if (!boots) o.legs[i].add(ring(22.5, 4, 28, 9), cuff, flat, { p: [s * 31.6, end, 1], r: [90, 0, 0] });
  });
}
/** The waistband of a skirt, around whatever is tucked into it. */
const waist = (o, torso, y, tone) => {
  const line = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * TAU;
    const p = torso.point(torso.at(y), a, o.on.tuck ? o.hull.out(y, a) + 1.4 : 2);
    return [p.x, p.y, p.z];
  });
  o.shape.add(sweep(line, 3, { closed: true, caps: false, rows: 60, seg: 9 }), tone, flat);
};
/** What is worn under anything that swings. */
const shorts = (o, torso) => trousers(o, torso, { hemline: 69, out: 1.8, top: 138, tone: DARK });
const buttons = (o, torso, ys, tone = GOLD, a = 0, out = 6) =>
  ys.forEach((y) => {
    const p = torso.point(torso.at(y), a, out);
    o.shape.add(ball(4.6, 4.6, 3, 14), tone, { shine: 0.5 }, { p: [p.x, y, p.z] });
  });
const pocket = (o, torso, y, a, w, h, tone, out = 5) => {
  const p = torso.point(torso.at(y), a, out);
  o.shape.add(slab(w, h, 6, 6, 2.4), tone, flat, { p: [p.x, y, p.z], r: [-6, a / RAD, 0] });
  return p;
};

/* ------------------------------------------------------------------ what there is */

/** A hood that lies on the shoulders, its lining on show. A scarf pushes it down the back. */
const hood = (o, t, size, lining, [x, y, z]) => {
  const down = o.on.neck === 'schal' ? 17 : 0;
  const p = [0, 216 - down, -t.rz(t.at(214 - down)) + 6 - down * 0.3];
  o.shape.add(ball(...size, 30), PLAIN, aside, { p, r: [21, 0, 0] });
  o.shape.add(ball(...lining, 26), TRIM, aside, { p: [p[0] + x, p[1] + y, p[2] + z], r: [21, 0, 0] });
};
/** The lower edge of a top: at y, or out of sight behind the waist of a skirt. */
const low = (o, y) => (o.on.tuck ? 134 : y);
const TOPS = {
  nichts: null,
  shirt: (o, t) => {
    cloth(o, t, { y0: low(o, 120), y1: 229, out: (v) => 5.4 - 1.4 * v });
    if (!o.on.tuck) hem(o, t, 121, 4.8, 2.6, TRIM);
    hem(o, t, 226, 3.4, 3.4, TRIM);
    sleeves(o, { to: 0.4 });
  },
  pulli: (o, t) => {
    cloth(o, t, { y0: low(o, 118), y1: 230, out: (v) => 7.4 - 1.8 * v });
    if (!o.on.tuck) hem(o, t, 121, 6.4, 5.4, TRIM);
    hem(o, t, 226, 5, 5.6, TRIM);
    sleeves(o, { to: 0.86, out: 4.6 });
  },
  weste: (o, t) => {
    const open = (v) => 0.5 - 0.26 * Math.sin(Math.min(1, v * 1.3) * Math.PI * 0.62) + v * 0.2;
    // Underneath there is a shirt in the second colour.
    cloth(o, t, { y0: low(o, 120), y1: 229, out: (v) => 5 - 1.8 * v }, TRIM);
    hem(o, t, 226, 2.6, 3, WHITE);
    sleeves(o, { to: 0.4, tone: TRIM, cuff: WHITE });
    // With a skirt it is a short one.
    const from = o.on.tuck ? 148 : 122;
    cloth(o, t, { y0: from, y1: 226, a0: open, a1: (v) => TAU - open(v), out: (v) => 8.2 - 3.2 * v, panels: 3 });
    both((s) => {
      const line = Array.from({ length: 9 }, (_, i) => {
        const p = t.point(t.at(from + ((226 - from) * i) / 8), s * open(i / 8), 8.8 - (3.2 * i) / 8);
        return [p.x, p.y, p.z];
      });
      o.shape.add(sweep(line, 2.8, { rows: 26, seg: 8 }), DARK, flat);
      const y = o.on.tuck ? 171 : 152;
      const p = pocket(o, t, y, s * 0.92, 32, 28, DARK, 9);
      o.shape.add(slab(35, 9, 8, 4, 2.4), PLAIN, flat, { p: [p.x, y + 13, p.z], r: [-6, (s * 0.92) / RAD, 0] });
    });
  },
  kapuze: (o, t) => {
    cloth(o, t, { y0: low(o, 116), y1: 230, out: (v) => 9 - 2.6 * v });
    if (!o.on.tuck) hem(o, t, 119, 7.6, 6.4, TRIM);
    sleeves(o, { to: 0.86, out: 5.2 });
    // The hood lies open on the shoulders, its lining shows.
    hood(o, t, [54, 21, 34], [41, 13, 22], [0, 11, 2]);
    hem(o, t, 226, 7, 6.4, PLAIN);
    both((s) => {
      const p = t.point(t.at(212), s * 0.34, 9);
      const q = t.point(t.at(178), s * 0.3, 11);
      o.shape.add(limb([p.x, 212, p.z], [q.x, 178, q.z], 1.9, 1.9, 8), WHITE, flat);
      o.shape.add(ball(3.2, 4, 3.2, 10), WHITE, flat, { p: [q.x, 176, q.z] });
    });
    // One pocket for both hands.
    const y = o.on.tuck ? 164 : 143;
    const p = t.point(t.at(y - 1), 0, o.on.tuck ? 12 : 9);
    o.shape.add(plate('M-20,-15 L20,-15 L31,13 Q31,17 27,17 L-27,17 Q-31,17 -31,13 Z', 6, 2.2), DARK, flat, {
      p: [0, y, p.z],
      r: [-4, 0, 0],
    });
  },
  mantel: (o, t) => {
    // Somebody who puts a tutu on over it gets a jacket.
    const from = low(o, COAT);
    const off = (y) => (o.on.tuck ? 8 - (2 * (y - from)) / (229 - from) : coatOut(y));
    cloth(o, t, { y0: from, y1: 229, out: (v) => off(from + (229 - from) * v), rows: 28 });
    if (!o.on.tuck) hem(o, t, 93, 16, 3, DARK);
    const strip = Array.from({ length: 10 }, (_, i) => {
      const y = from + 3 + ((222 - from) * i) / 9;
      const p = t.point(t.at(y), 0, off(y) + 1.6);
      return [p.x, p.y, p.z];
    });
    o.shape.add(
      band(strip, 9, 1.6, () => new THREE.Vector3(1, 0, 0), { rows: 30, seg: 12 }),
      DARK,
      flat,
    );
    [206, 182, 158, 134]
      .filter((y) => y > from + 8)
      .forEach((y) => {
        const p = t.point(t.at(y), 0, off(y) + 4);
        o.shape.add(ball(5.4, 5.4, 3.6, 14), TRIM, { shine: 0.5 }, { p: [p.x, y, p.z] });
      });
    both((s) => {
      const y = o.on.tuck ? 166 : 132;
      const p = pocket(o, t, y, s * 0.74, 34, 27, DARK, off(y) + (o.on.tuck ? 3 : -0.4));
      o.shape.add(slab(37, 10, 8, 4, 2.4), TRIM, flat, { p: [p.x, y + 14, p.z], r: [-6, (s * 0.74) / RAD, 0] });
    });
    // The hood lies on the shoulders.
    hood(o, t, [50, 17, 30], [38, 11, 19], [0, 9, 4]);
    hem(o, t, 226, 6, 5, PLAIN);
    sleeves(o, { to: 0.88, out: 5, tone: MAIN });
  },
  latz: (o, t) => {
    // The shirt underneath is cut from the second colour.
    cloth(o, t, { y0: 126, y1: 229, out: 3.6 }, TRIM);
    hem(o, t, 226, 3.2, 3.2, WHITE);
    sleeves(o, { to: 0.4, tone: TRIM, cuff: WHITE });
    trousers(o, t, { long: true, out: 6.4, top: 148 });
    cloth(o, t, { y0: 140, y1: 196, a0: -0.66, a1: 0.66, out: 7.4, seg: 24, rows: 12, panels: 1 });
    both((s) => {
      const line = [
        [0.56, 192],
        [0.62, 212],
        [0.9, 228],
        [1.7, 230],
        [2.35, 214],
        [2.62, 182],
        [2.7, 146],
      ].map(([a, y]) => t.point(t.at(y), s * a, y > 220 ? 8 : 7.6));
      const out = (p) => new THREE.Vector3(p.x, p.y > 220 ? 40 : 0, p.z).normalize();
      o.shape.add(
        band(line, 7, 1.8, (p, _, d) => out(p).cross(d), { rows: 44, seg: 10 }),
        PLAIN,
        { ...flat, over: true },
      );
      const p = t.point(t.at(190), s * 0.54, 11);
      o.shape.add(ball(6, 6, 3.6, 16), GOLD, { shine: 0.6 }, { p: [p.x, 189, p.z] });
    });
    hem(o, t, 148, 7, 2.6, DARK);
    pocket(o, t, 171, 0, 42, 30, DARK, 9);
    const p = t.point(t.at(184), 0, 13);
    o.shape.add(slab(45, 7, 6, 3, 2), PLAIN, flat, { p: [0, 185, p.z] });
  },
  kleid: (o, t) => {
    if (o.on.bottom === 'nichts') shorts(o, t);
    cloth(o, t, { y0: 140, y1: 229, out: 4.6 });
    skirt(o, t, { from: 146, to: 66, wide: 30 });
    hem(o, t, 146, 6.6, 4.4, TRIM);
    hem(o, t, 226, 4, 3.6, WHITE);
    sleeves(o, { puff: true, cuff: WHITE });
    buttons(o, t, [206, 188, 170], WHITE);
  },
  matrose: (o, t) => {
    cloth(o, t, { y0: low(o, 118), y1: 229, out: (v) => 6 - 1.6 * v });
    if (!o.on.tuck) hem(o, t, 120, 5.4, 3, TRIM);
    sleeves(o, { to: 0.62, cuff: TRIM });
    // The broad collar with its two lines and a knot.
    const collar = (y0, y1, out, tone, a = 0.24) =>
      cloth(o, t, { y0, y1, a0: a, a1: TAU - a, out, seg: 60, rows: 8 }, tone);
    collar(196, 230, (v) => 10.5 - 4 * v, TRIM);
    collar(201, 204, 11.4, WHITE, 0.3);
    // Whatever else is worn around the neck takes the place of the knot.
    if (o.on.neck === 'nichts' || o.on.neck === 'umhang')
      bow(
        { add: (g, tone, place) => o.shape.add(g, tone, flat, place) },
        {
          wide: 23,
          high: 13,
          deep: 7,
          tail: 26,
          tones: [TRIM, DARK, WHITE],
          place: { p: [0, 201, t.rz(t.at(201)) + 13], r: [-10, 0, 0] },
        },
      );
  },
};

const BOTTOMS = {
  nichts: null,
  kurz: (o, t) => {
    trousers(o, t, { cuff: TRIM });
    hem(o, t, 141, 1.6, 2.8, TRIM);
  },
  lang: (o, t) => {
    trousers(o, t, { long: true, cuff: TRIM });
    hem(o, t, 141, 1.6, 2.8, DARK);
  },
  rock: (o, t) => {
    shorts(o, t);
    skirt(o, t, { from: 142, to: 76, wide: 27 });
    waist(o, t, 142, TRIM);
  },
  tutu: (o, t) => {
    shorts(o, t);
    // Three layers of tulle: the lower one shows under the upper one.
    const [rx, rz] = [t.rx(t.at(138)), t.rz(t.at(138))];
    const start = (a) => Math.max(3, o.hull.out(139, a) + 1);
    [
      [50, 10, 0],
      [47, 25, 1],
      [42, 41, 0],
    ].forEach(([wide, drop, trim], k) =>
      o.shape.add(
        grid(
          (u, v) => {
            const a = u * TAU;
            const wave = Math.sin(a * 15 + k * 2.1);
            const out = start(a) + wide * v ** 0.8 + 3.4 * wave * v;
            return new THREE.Vector3(
              Math.sin(a) * (rx + out),
              139 - k * 2 - drop * v ** 1.5 - 3.2 * wave * v,
              Math.cos(a) * (rz + out),
            );
          },
          150,
          8,
        ),
        trim ? TRIM : MAIN,
        trim ? flat : printed({ panels: 0 }),
      ),
    );
    waist(o, t, 141, TRIM);
  },
};

const SHOES = {
  nichts: null,
  stiefel: (o) =>
    both((s, i) => {
      const f = o.feet[i];
      f.add(
        turned(
          [
            [23, 10],
            [25, 24],
            [25.5, 48],
            [27.5, 54],
          ],
          28,
        ),
        MAIN,
        printed({ cell: 18, panels: 0 }, 0.5),
        { p: [s * 32, 0, 0] },
      );
      f.add(ring(26.4, 4, 30, 10), TRIM, { shine: 0.3 }, { p: [s * 32, 54, 0], r: [90, 0, 0] });
      f.add(ball(27, 17, 37, 26), MAIN, printed({ cell: 18, panels: 0 }, 0.6), {
        p: [s * 34, 20, 14],
        r: [0, s * 6, 0],
      });
      f.add(slab(57, 80, 11, 27, 3.4, 8), TRIM, flat, { p: [s * 34, 5.4, 13], r: [90, 0, s * -6] });
    }),
  turnschuh: (o) =>
    both((s, i) => {
      const f = o.feet[i];
      const r = [0, s * 6, 0];
      f.add(ball(26, 17, 36, 26), MAIN, printed({ cell: 18, panels: 0 }, 0.3), { p: [s * 34, 20, 13], r });
      f.add(
        turned(
          [
            [21, 16],
            [22, 34],
            [20, 36],
          ],
          26,
        ),
        PLAIN,
        flat,
        { p: [s * 32, 0, 0] },
      );
      if (!o.on.long) f.add(ring(20.4, 3.6, 26, 9), TRIM, flat, { p: [s * 32, 36, 0], r: [90, 0, 0] });
      f.add(slab(56, 79, 12, 27, 3.6, 8), WHITE, flat, { p: [s * 34, 6, 13], r: [90, 0, s * -6] });
      f.add(ball(20.5, 11.5, 13, 22), WHITE, { shine: 0.2 }, { p: [s * 37, 15.5, 38], r });
      for (const k of [0, 1, 2])
        f.add(
          limb([s * 34 - 9 + k, 36.5 - k * 3, 14 + k * 8], [s * 34 + 10 - k, 36.5 - k * 3, 15 + k * 8], 2.1, 2.1, 8),
          WHITE,
          flat,
        );
    }),
  sandale: (o) =>
    both((s, i) => {
      const f = o.feet[i];
      f.add(slab(58, 80, 8, 27, 3, 8), DARK, flat, { p: [s * 34.5, 2.6, 14], r: [90, 0, s * -6] });
      for (const [z, high, wide, tone] of [
        [27, 28, 28, MAIN],
        [6, 37, 28, TRIM],
      ]) {
        const line = Array.from({ length: 9 }, (_, k) => {
          const a = (k / 8) * Math.PI;
          return [s * 34.5 - Math.cos(a) * wide, 4 + Math.sin(a) * high * 0.86, z + Math.sin(a) * 1.5];
        });
        f.add(
          band(line, 7, 2, () => new THREE.Vector3(0, 0.25, 1), { rows: 26, seg: 10 }),
          tone,
          flat,
        );
      }
    }),
  socken: (o) =>
    both((s, i) => {
      // Two that never belonged together.
      const f = o.feet[i];
      const [tone, tip] = i ? [TRIM, PLAIN] : [MAIN, TRIM];
      const how = tone === MAIN ? printed({ cell: 18, panels: 0 }) : flat;
      f.add(
        turned(
          o.on.long
            ? [
                [23, 8],
                [21.4, 26],
                [20.6, 40],
              ]
            : [
                [23, 8],
                [22.5, 28],
                [23, 44],
                [21.5, 52],
              ],
          26,
        ),
        tone,
        how,
        { p: [s * 32, 0, 0] },
      );
      if (!o.on.long) f.add(ring(22, 3.6, 26, 9), tip, flat, { p: [s * 32, 50, 0], r: [90, 0, 0] });
      f.add(ball(26, 16, 35, 26), tone, how, { p: [s * 34, 16, 13], r: [0, s * 7, 0] });
      f.add(ball(20, 12.5, 13, 20), tip, flat, { p: [s * 36.4, 15, 37], r: [0, s * 7, 0] });
    }),
  hasen: (o) =>
    both((s, i) => {
      const f = o.feet[i];
      f.add(ball(28, 17, 38, 26), MAIN, printed({ cell: 18, panels: 0 }, 0), { p: [s * 34, 19, 14], r: [0, s * 6, 0] });
      f.add(slab(56, 79, 8, 27, 3, 8), DARK, flat, { p: [s * 34, 4, 13], r: [90, 0, s * -6] });
      const z = o.on.long ? 9 : 4;
      for (const e of [-1, 1]) {
        f.add(ball(6.4, 19, 5, 16), MAIN, flat, { p: [s * 35 + e * 10, 45, 24 + z], r: [-10, 0, e * -14] });
        f.add(ball(3.4, 13, 3, 12), TRIM, flat, { p: [s * 35 + e * 10.4, 45, 27.6 + z], r: [-10, 0, e * -14] });
        f.add(ball(2.8, 3.2, 2, 10), BLACK, { shine: 0.6 }, { p: [s * 37 + e * 9, 25, 48] });
      }
      f.add(ball(4, 3, 2.6, 12), TRIM, flat, { p: [s * 37.6, 19, 53] });
    }),
};

/** A ring around the head, for straps, brims and wreaths. */
const around = (skull, el, out, count = 30) =>
  Array.from({ length: count }, (_, i) => {
    const az = (i / count) * 360;
    return skull.onto(towardsSky(az, typeof el === 'function' ? el(az > 180 ? az - 360 : az) : el), out);
  });

/** The opening of a headscarf: how far from straight ahead, by the angle around the face. */
const openFace = (phi) => {
  const d = Math.abs(phi > 180 ? phi - 360 : phi);
  const s = (k) => k * k * (3 - 2 * k);
  return 45 + 12 * s(Math.min(1, d / 90)) + 6 * s(Math.max(0, Math.min(1, (d - 90) / 90)));
};
const fromFront = (phi, theta) => [
  Math.sin(theta * RAD) * Math.sin(phi * RAD),
  Math.sin(theta * RAD) * Math.cos(phi * RAD),
  Math.cos(theta * RAD),
];

const HATS = {
  nichts: null,
  kappe: (o, _, skull) => {
    const line = (az) => 32 - 4 * (1 - Math.cos(az * RAD)) * 0.5;
    o.head.add(
      skull.shell(line, (az, v) => 12 + 3 * (1 - v)),
      MAIN,
      printed({ panels: 0 }),
    );
    // The seams between the six gores, the button and the peak.
    for (let i = 0; i < 6; i += 1) {
      const az = i * 60 + 30;
      o.head.add(
        sweep(
          [88, 70, 52, 36].map((el) => skull.onto(towardsSky(az, el), 13.6 + (el - 32) * 0.02)),
          1.3,
          { rows: 14, seg: 6 },
        ),
        DARK,
        flat,
      );
    }
    o.head.add(ball(6, 3.4, 6, 14), TRIM, flat, { p: [0, skull.top + 15.5, 0] });
    const edge = (az) => skull.onto(towardsSky(az, 33), 9);
    const peak = (top) =>
      grid(
        (u, v) => {
          const az = -58 + u * 116;
          const p = edge(az);
          const c = Math.cos((az / 58) * (Math.PI / 2)) ** 0.6;
          const long = 47 * c * v;
          return new THREE.Vector3(
            p.x * (1 + 0.05 * v),
            p.y -
              1 -
              13 * v * v * c +
              (top ? 2.4 : -2.4) * Math.sqrt(Math.max(0, 1 - v ** 6)) +
              5 * (1 - (az / 58) ** 2) * v,
            p.z + long,
          );
        },
        40,
        10,
        { inside: top },
      );
    o.head.add(peak(true), TRIM, flat);
    o.head.add(peak(false), DARK, flat);
  },
  kopftuch: (o, t, skull) => {
    const thick = (phi, theta) =>
      7 + 7 * Math.sin(Math.min(1, (theta - 45) / 120) * Math.PI) * (0.6 + 0.4 * Math.cos(phi * RAD));
    o.head.add(
      grid(
        (u, v) => {
          const phi = u * 360 - 180;
          const from = openFace(phi);
          const theta = from + (179.5 - from) * v;
          const lip = v < 0.06 ? Math.sqrt(1 - (1 - v / 0.06) ** 2) : 1;
          const fold =
            1.6 * Math.sin(v * 21 + Math.abs(phi) * 0.022) * Math.sin(Math.min(1, v * 3) * Math.PI * 0.5) * (1 - v);
          return skull.onto(fromFront(phi, theta), (thick(phi, theta) + fold) * lip - 2 * (1 - lip));
        },
        84,
        30,
      ),
      MAIN,
      printed({ panels: 0, up: 'rows' }),
    );
    // A darker band lies under the edge, as an undercap does.
    o.head.add(
      sweep(
        Array.from({ length: 40 }, (_, i) => skull.onto(fromFront(i * 9, openFace(i * 9) - 1.2), 2.2)),
        2.6,
        { closed: true, caps: false, rows: 110, seg: 8 },
      ),
      DARK,
      flat,
    );
    // Around the neck the cloth lies in soft rolls, and one end is thrown over the shoulder.
    const roll = (y0, y1, out, drop) => {
      const g = t.cloth({
        y0,
        y1,
        a0: 0,
        a1: TAU,
        out: (v) => out * Math.sin(Math.PI * v) ** 0.55 + 3 + 4 * (1 - v),
        rows: 10,
        seg: 60,
      });
      const at = g.attributes.position;
      for (let i = 0; i < at.count; i += 1) at.setY(i, at.getY(i) - Math.max(0, at.getZ(i)) * drop);
      g.computeVertexNormals();
      return g;
    };
    const cut = printed({ cell: 21 });
    o.shape.add(roll(194, 226, 14, 0.4), MAIN, cut);
    o.shape.add(roll(210, 241, 17, 0.16), MAIN, cut);
    const a = t.point(t.at(214), 0.75, 15);
    const b = t.point(t.at(222), 1.35, 15);
    const c = t.point(t.at(205), 2.35, 15);
    const e = t.point(t.at(160), 2.62, 13);
    o.shape.add(
      band(
        [
          [a.x - 22, 202, a.z + 6],
          [a.x, 212, a.z + 3],
          [b.x, 224, b.z],
          [c.x, 208, c.z],
          [e.x, 160, e.z],
        ],
        (k) => 12 + 6 * k,
        3.4,
        (p) => new THREE.Vector3(-p.z, 0, p.x).normalize().lerp(new THREE.Vector3(0, 1, 0), p.y > 190 ? 0.55 : 0.05),
        { rows: 40, seg: 14 },
      ),
      MAIN,
      cut,
    );
  },
  pudel: (o, _, skull) => {
    const line = (az) => 33 - 9 * (1 - Math.cos(az * RAD)) * 0.5;
    o.head.add(
      skull.shell(line, (az, v) => 13 + 10 * (1 - v) ** 2),
      MAIN,
      printed({ panels: 0 }),
    );
    o.head.add(
      sweep(
        around(skull, (az) => line(az) + 1, 9),
        (t) => 11.4 + 1.1 * Math.sin(t * TAU * 40),
        { closed: true, caps: false, rows: 320, seg: 10 },
      ),
      TRIM,
      flat,
    );
    const c = [0, skull.top + 36, -2];
    for (let i = 0; i < 26; i += 1) {
      const y = 1 - (i / 25) * 2;
      const a = i * 2.4;
      const q = Math.sqrt(1 - y * y);
      o.head.add(ball(9.4, 9.4, 9.4, 9), TRIM, flat, {
        p: [c[0] + Math.cos(a) * q * 13, c[1] + y * 13, c[2] + Math.sin(a) * q * 13],
      });
    }
  },
  stroh: (o, _, skull) => {
    const y0 = skull.cy + skull.h * 0.7;
    const r0 = skull.half(skull.h * 0.7) + 2;
    const tilt = (g) => g.rotateZ(-0.09).translate(y0 * -0.09, 0, 0);
    const brim = (top) =>
      grid(
        (u, v) => {
          const a = u * TAU;
          const r = r0 - 12 + 54 * v;
          return new THREE.Vector3(
            Math.sin(a) * r,
            y0 - 5 * v - 4 * Math.cos(2 * a) * v * v + (top ? 3.4 : -3.4) * Math.sqrt(1 - v ** 6),
            Math.cos(a) * r * 0.94,
          );
        },
        64,
        12,
        { inside: top },
      );
    o.head.add(tilt(brim(true)), MAIN, printed({ panels: 0 }, 0.2));
    o.head.add(tilt(brim(false)), DARK, flat);
    const top = skull.top + 26 - y0;
    o.head.add(
      tilt(
        turned(
          [
            [r0 + 2, y0 - 2],
            [r0 + 1, y0 + top * 0.45],
            [r0 - 5, y0 + top * 0.78],
            [r0 - 18, y0 + top * 0.96],
            [0, y0 + top],
          ],
          44,
        ),
      ),
      MAIN,
      printed({ panels: 0 }, 0.2),
    );
    o.head.add(
      tilt(
        turned(
          [
            [r0 + 4, y0],
            [r0 + 3.6, y0 + 15],
            [r0 + 1, y0 + 16],
          ],
          44,
        ),
      ),
      TRIM,
      flat,
    );
  },
  suedwester: (o, _, skull) => {
    const line = (az) => 40 - 13 * (1 - Math.cos(az * RAD)) * 0.5;
    const tone = printed({ panels: 0 }, 0.4);
    o.head.add(skull.shell(line, 9), MAIN, tone);
    const edge = around(skull, line, 9, 48);
    o.head.add(
      grid(
        (u, v) => {
          const f = (u * 48) % 48;
          const p = edge[Math.floor(f) % 48].clone().lerp(edge[(Math.floor(f) + 1) % 48], f % 1);
          const az = u * TAU;
          const long = 24 + 17 * (1 - Math.cos(az));
          return p.add(
            new THREE.Vector3(
              Math.sin(az) * long * v,
              -9 * v - 20 * v * v * (1 - Math.cos(az)) * 0.5,
              Math.cos(az) * long * v,
            ),
          );
        },
        72,
        8,
      ),
      MAIN,
      tone,
    );
    o.head.add(sweep(edge, 3.2, { closed: true, caps: false, rows: 90, seg: 8 }), DARK, flat);
    both((s) =>
      o.head.add(
        sweep(
          [
            skull.onto(towardsSky(s * 92, 26), 5),
            skull.onto(towardsSky(s * 84, -20), 5),
            skull.onto(towardsSky(s * 50, -66), 5),
          ],
          2.6,
          { rows: 20, seg: 7 },
        ),
        TRIM,
        aside,
      ),
    );
  },
  papier: (o, _, skull) => {
    // Folded from a newspaper: a boat, worn upside up. The head inside spreads its two sides.
    const y = skull.top - 11;
    const [w, h, d] = [82, 42, 40];
    /** One side: half as wide as [below, above], bulging by [below, above], between two heights. */
    const side = (s, wide, deep, [low, high], columns, rows) =>
      grid(
        (u, v) => {
          const k = (u * 2 - 1) * s;
          const open = deep[0] + (deep[1] - deep[0]) * v;
          return new THREE.Vector3(
            k * (wide[0] + (wide[1] - wide[0]) * v),
            low + (high - low) * v,
            s * open * Math.cos((k * Math.PI) / 2) ** 0.8,
          );
        },
        columns,
        rows,
      );
    for (const s of [1, -1]) {
      // The brim that is turned up, and the tip that stands in it.
      o.head.add(side(s, [w * 0.68, w], [d, 3], [y - 6, y + h * 0.72], 24, 8), MAIN, printed({ cell: 21 }, 0));
      o.head.add(side(s, [w * 0.66, 1], [d * 0.62, 0.6], [y + 6, y + h * 1.7], 20, 10), PLAIN, { shine: 0 });
      o.head.add(
        sweep(
          Array.from({ length: 9 }, (_, i) => {
            const k = (i / 8) * 2 - 1;
            return [k * w, y + h * 0.72, s * 3 * Math.cos((k * Math.PI) / 2) ** 0.8];
          }),
          1.2,
          { rows: 24, seg: 6 },
        ),
        DARK,
        flat,
      );
      o.head.add(limb([0, y + h * 1.68, s * 1.6], [0, y + h * 0.7, s * 13], 0.9, 0.9, 6), DARK, flat);
    }
  },
  krone: (o, _, skull) => {
    const y = skull.top - 13;
    const r = 43;
    const place = { p: [0, 0, -2], r: [0, 0, 0] };
    o.head.add(
      turned(
        [
          [r, y],
          [r + 4, y + 24],
          [r + 2, y + 24],
          [r - 2, y],
        ],
        40,
      ),
      MAIN,
      { shine: 0.9 },
      place,
    );
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU;
      const q = r + 3.6;
      const g = plate('M-17,0 L0,-30 L17,0 Z', 4.4, 1.6);
      put(g, { p: [Math.sin(a) * q, y + 22, Math.cos(a) * q - 2], r: [0, a / RAD, 0] });
      o.head.add(g, MAIN, { shine: 0.6 });
      o.head.add(
        ball(5.4, 5.4, 5.4, 14),
        GOLD,
        { shine: 0.9 },
        { p: [Math.sin(a) * (q + 0.6), y + 54, Math.cos(a) * (q + 0.6) - 2] },
      );
      const b = a + TAU / 14;
      o.head.add(
        ball(5, 6, 3.4, 14),
        TRIM,
        { shine: 1 },
        { p: [Math.sin(b) * (r + 3.4), y + 12, Math.cos(b) * (r + 3.4) - 2], r: [0, b / RAD, 0] },
      );
    }
    o.head.add(ring(r + 0.6, 3.4, 44, 9), GOLD, { shine: 0.6 }, { p: [0, y + 1, -2], r: [90, 0, 0] });
  },
  schleife: (o, _, skull, __, pile) => {
    const p = skull.onto(towardsSky(34, 64), 10 + pile);
    bow(
      { add: (g, tone, place) => o.head.add(g, tone, tone === MAIN ? printed({ cell: 23 }) : flat, place) },
      {
        wide: 54,
        high: 29,
        deep: 16,
        tail: 0,
        tones: [MAIN, DARK, TRIM],
        place: { p: [p.x, p.y, p.z], r: [-6, 8, -22] },
      },
    );
  },
  topf: (o, _, skull) => {
    const y0 = skull.cy + skull.h * 0.6;
    const r = skull.half(skull.h * 0.6) + 5;
    const how = printed({ panels: 0 }, 0.9);
    o.head.add(
      turned(
        [
          [r - 3, y0],
          [r + 3, y0 + 2],
          [r + 3, y0 + 7],
          [r, y0 + 8],
          [r - 1, y0 + 64],
          [r - 9, y0 + 70],
          [0, y0 + 71],
        ],
        48,
      ),
      MAIN,
      how,
    );
    o.head.add(
      turned(
        [
          [r + 0.6, y0 + 24],
          [r + 0.4, y0 + 34],
        ],
        48,
      ),
      TRIM,
      { shine: 0.4 },
    );
    both((s) =>
      o.head.add(
        ring(14, 4.4, 24, 9, Math.PI),
        DARK,
        { shine: 0.5 },
        { p: [s * (r - 1), y0 + 40, 0], r: [90, 0, s * -90] },
      ),
    );
    o.head.parts.forEach((g) => g.rotateZ(0.1).translate(y0 * 0.1, 0, 0));
  },
  blumen: (o, _, skull, __, pile) => {
    const line = around(skull, (az) => 46 - 8 * (1 - Math.cos(az * RAD)) * 0.5, 5 + pile, 30);
    o.head.add(sweep(line, 4.6, { closed: true, caps: false, rows: 90, seg: 8 }), DARK, flat);
    for (let i = 0; i < 15; i += 1) {
      const p = line[i * 2];
      const out = new THREE.Vector3(p.x, 26, p.z).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), out);
      const add = (g, tone) =>
        o.head.add(g.applyQuaternion(q).translate(p.x + out.x * 4, p.y + out.y * 4, p.z + out.z * 4), tone, flat);
      const tone = [MAIN, TRIM, WHITE][i % 3];
      for (let k = 0; k < 5; k += 1)
        add(
          ball(7.4, 5.4, 3.4, 10)
            .translate(8, 0, 0)
            .rotateZ((k / 5) * TAU),
          tone === MAIN ? PLAIN : tone,
        );
      add(ball(5, 5, 4.4, 10).translate(0, 0, 2), GOLD);
    }
  },
};

/** What is worn before the eyes; e says where they are and how large. */
const EYEWEAR = {
  nichts: null,
  rund: (o, _, skull, e) => {
    const r = Math.max(e.rx, e.ry) + 6;
    const z = Math.max(skull.z(e.ex, e.ey), skull.z(e.ex - r * 0.8, e.ey)) + 4;
    both((s) => {
      o.head.add(ring(r, 3, 40, 9), MAIN, { shine: 0.5 }, { p: [s * e.ex, e.ey, z], r: [0, s * 9, 0] });
      const ear = skull.onto(towardsSky(s * 88, 6), 3);
      o.head.add(limb([s * (e.ex + r), e.ey + 2, z - 3], [ear.x, ear.y, ear.z], 2.6, 2.4, 8), MAIN, flat);
    });
    o.head.add(
      sweep(
        [
          [-(e.ex - r), e.ey + 3, z],
          [0, e.ey + 8, z + 2],
          [e.ex - r, e.ey + 3, z],
        ],
        2.8,
        { rows: 12, seg: 8 },
      ),
      MAIN,
      flat,
    );
  },
  eckig: (o, _, skull, e) => {
    const [w, h] = [e.rx + 9, e.ry + 5];
    const z = Math.max(skull.z(e.ex, e.ey), skull.z(e.ex - w * 0.8, e.ey)) + 4.5;
    both((s) => {
      const line = Array.from({ length: 40 }, (_, i) => {
        const a = (i / 40) * TAU;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        const x = Math.sign(c) * Math.abs(c) ** 0.5 * w;
        return [
          s * e.ex + x,
          e.ey - 1 + Math.sign(d) * Math.abs(d) ** 0.5 * h * (1 + ((x * s) / w) * 0.06),
          z - s * x * 0.15,
        ];
      });
      o.head.add(
        sweep(line, (t) => 3.4 + 1.1 * Math.max(0, Math.sin(t * TAU)), { closed: true, caps: false, rows: 90, seg: 9 }),
        MAIN,
        { shine: 0.5 },
      );
      const ear = skull.onto(towardsSky(s * 88, 8), 3);
      o.head.add(limb([s * (e.ex + w - 1), e.ey + h * 0.55, z - 5], [ear.x, ear.y, ear.z], 3.2, 2.6, 8), MAIN, flat);
      o.head.add(ball(2.2, 2.2, 1.4, 10), TRIM, { shine: 0.6 }, { p: [s * (e.ex + w - 3), e.ey + h * 0.6, z + 0.5] });
    });
    o.head.add(
      sweep(
        [
          [-(e.ex - w), e.ey + 5, z],
          [0, e.ey + 9, z + 2.4],
          [e.ex - w, e.ey + 5, z],
        ],
        3.4,
        { rows: 12, seg: 8 },
      ),
      MAIN,
      flat,
    );
  },
  stern: (o, _, skull, e) => {
    const r = Math.max(e.rx, e.ry) + 12;
    const z = Math.max(skull.z(e.ex, e.ey), skull.z(e.ex - r * 0.8, e.ey)) + 5;
    both((s) => {
      const line = Array.from({ length: 40 }, (_, i) => {
        const a = (i / 40) * TAU + Math.PI / 2;
        const q = r * (0.93 + 0.2 * Math.cos(5 * (a - Math.PI / 2)));
        return [s * e.ex + Math.cos(a) * q, e.ey + Math.sin(a) * q, z - s * Math.cos(a) * q * 0.16];
      });
      o.head.add(sweep(line, 4, { closed: true, caps: false, rows: 90, seg: 9 }), MAIN, { shine: 0.6 });
      const ear = skull.onto(towardsSky(s * 88, 8), 3);
      o.head.add(limb([s * (e.ex + r * 0.9), e.ey + 8, z - 4], [ear.x, ear.y, ear.z], 3, 2.6, 8), MAIN, flat);
    });
    o.head.add(limb([-(e.ex - r * 0.92), e.ey + 4, z], [e.ex - r * 0.92, e.ey + 4, z], 3, 3, 8), TRIM, flat);
  },
  taucher: (o, _, skull, e) => {
    const [w, h] = [e.ex + e.rx + 13, e.ry + 12];
    const line = Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const x = Math.sign(c) * Math.abs(c) ** 0.55 * w;
      const nose = s < 0 ? 13 * Math.max(0, 1 - (x / 22) ** 2) : 0;
      const y = e.ey + Math.sign(s) * Math.abs(s) ** 0.62 * h + nose;
      return [x, y, Math.max(skull.z(x * 0.98, y), 8) + 6];
    });
    o.head.add(sweep(line, 7, { closed: true, caps: false, rows: 110, seg: 10 }), MAIN, { shine: 0.5 });
    o.head.add(
      sweep(
        line.map(([x, y, z]) => [x * 0.93, e.ey + (y - e.ey) * 0.86, z + 3]),
        2.6,
        { closed: true, caps: false, rows: 110, seg: 8 },
      ),
      TRIM,
      flat,
    );
    const strap = around(skull, () => 9, 3, 60).filter((p) => p.z < 0 || Math.abs(p.x) > w - 2);
    strap.sort((a, b) => Math.atan2(a.x, -a.z) - Math.atan2(b.x, -b.z));
    o.head.add(
      band(strap, 9, 2.2, () => new THREE.Vector3(0, 1, 0), { rows: 50, seg: 10 }),
      TRIM,
      flat,
    );
  },
  klappe: (o, _, skull, e) => {
    const z = skull.z(e.ex, e.ey);
    o.head.add(ball(e.rx + 7, e.ry + 6, 8, 24), MAIN, { shine: 0.2 }, { p: [e.ex, e.ey, z], r: [0, 24, 0] });
    const line = Array.from({ length: 36 }, (_, i) => {
      const az = (i / 36) * 360;
      const a = az > 180 ? az - 360 : az;
      return skull.onto(towardsSky(az, 26 - 20 * Math.sin((a - 24) * RAD) - 6), 2.4);
    });
    o.head.add(sweep(line, 3, { closed: true, caps: false, rows: 100, seg: 8 }), MAIN, flat);
  },
};

/** Lays a place on the clothes: outside of what the trunk wears, and on top of the shoulders. */
const lay = (o, p, gap) => {
  o.hull.clear(p, gap);
  p.y = Math.max(p.y, o.heap.y(p.x, p.z) + gap);
  return p;
};
/** The inner side of a cloth: the same net, a little deeper and turned over. */
function lining(cloth, depth) {
  const inner = cloth.clone();
  const { position, normal } = inner.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const n = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    position.setXYZ(
      i,
      position.getX(i) - n[0] * depth,
      position.getY(i) - n[1] * depth,
      position.getZ(i) - n[2] * depth,
    );
    normal.setXYZ(i, -n[0], -n[1], -n[2]);
  }
  const { array } = inner.index;
  for (let i = 0; i < array.length; i += 3) [array[i + 1], array[i + 2]] = [array[i + 2], array[i + 1]];
  return inner;
}
/** A line around the neck that lies on whatever is worn there. */
const loop = (o, t, y, { count = 28, out = 0, gap = 2, sag = 0 } = {}) => {
  const line = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * TAU;
    return lay(o, t.point(t.at(y - sag * Math.max(0, Math.cos(a)) ** 1.6), a, out), gap);
  });
  // It is pulled a little tight, so that it does not follow every fold.
  return line.map((p, i) => [p.x, Math.max(p.y, (line.at(i - 1).y + line[(i + 1) % count].y) / 2), p.z]);
};
/** A place in front of the chest: how far forward cloth lies there. */
const chest = (o, t, y, a = 0, gap = 2) => o.hull.clear(t.point(t.at(y), a, 0), gap);

const NECKS = {
  nichts: null,
  schal: (o, t) => {
    const line = loop(o, t, 222, { out: 10, gap: 6 }).map(([x, y, z], i) => [
      x,
      y - Math.max(0, z) * 0.12 + 1.6 * Math.sin(i * 1.3),
      z,
    ]);
    o.shape.add(sweep(line, 14.5, { closed: true, caps: false, rows: 90, seg: 16 }), MAIN, printed({ cell: 24 }));
    const p = chest(o, t, 200, 0.5, 9);
    const [q, e] = [chest(o, t, 186, 0.5, 11), chest(o, t, 150, 0.46, 14)];
    const end = [
      [p.x - 2, 218, p.z],
      [p.x + 5, 186, Math.max(q.z, p.z + 5)],
      [p.x + 7, 150, Math.max(e.z, p.z + 10)],
    ];
    o.shape.add(ball(17, 15, 13, 18), PLAIN, flat, { p: [p.x - 3, 216, p.z + 1] });
    o.shape.add(
      band(end, 14.5, 4.6, () => new THREE.Vector3(1, 0, -0.3), { rows: 24, seg: 14 }),
      MAIN,
      printed({ cell: 24 }),
    );
    const z = end[2][2];
    for (let i = -2; i <= 2; i += 1)
      o.shape.add(
        limb([p.x + 7 + i * 5.6, 151, z - i * 1.6], [p.x + 8 + i * 6.4, 137, z + 3 - i * 1.6], 2.6, 1.8, 7),
        TRIM,
        flat,
      );
  },
  tuch: (o, t) => {
    const cut = t.cloth({ y0: 203, y1: 231, a0: 0, a1: TAU, out: 0, rows: 12, seg: 72 });
    const at = cut.attributes.position;
    const { columns, rows } = cut.userData.net;
    const p = new THREE.Vector3();
    for (let i = 0; i < at.count; i += 1) {
      // Thick in its middle, and sagging in front.
      const v = Math.floor(i / (columns + 1)) / rows;
      p.fromBufferAttribute(at, i);
      p.y -= Math.max(0, p.z) * 0.2;
      lay(o, p, 0.8 + 8 * Math.sin(Math.PI * v) ** 0.6);
      at.setXYZ(i, p.x, p.y, p.z);
    }
    o.shape.add(smooth(cut), MAIN, printed({ cell: 20 }));
    const z = chest(o, t, 198, 0, 8).z;
    o.shape.add(ball(11, 9, 9, 16), PLAIN, flat, { p: [-4, 200, z] });
    o.shape.add(plate('M-6,0 L6,0 L-10,38 L-24,30 Z', 5, 1.8), DARK, flat, { p: [-6, 197, z], r: [-14, 0, 0] });
    o.shape.add(plate('M-6,0 L6,0 L20,32 L6,38 Z', 5, 1.8), PLAIN, flat, { p: [-2, 197, z + 2], r: [-14, 0, 0] });
  },
  fliege: (o, t) => {
    o.shape.add(sweep(loop(o, t, 224, { gap: 1.6 }), 4, { closed: true, caps: false, rows: 60, seg: 9 }), DARK, flat);
    bow(
      { add: (g, tone, place) => o.shape.add(g, tone, tone === MAIN ? printed({ cell: 18 }) : flat, place) },
      {
        wide: 34,
        high: 19,
        deep: 10,
        tail: 0,
        tones: [MAIN, DARK, TRIM],
        place: { p: [0, 215, chest(o, t, 212, 0, 8).z], r: [-8, 0, 0] },
      },
    );
  },
  muschel: (o, t) => {
    loop(o, t, 224, { count: 26, sag: 24, gap: 3.4 }).forEach((p, i) =>
      o.shape.add(ball(5, 5, 5, 12), i % 2 ? TRIM : MAIN, { shine: 0.5 }, { p }),
    );
    const z = chest(o, t, 186, 0, 3).z;
    for (let k = -3; k <= 3; k += 1)
      o.shape.add(
        sweep(
          [
            [k * 0.8, 197, z],
            [k * 3.4, 186, z + 3],
            [k * 5, 176 + Math.abs(k) * 2.4, z + 1],
          ],
          [1.6, 3, 2.4],
          { rows: 10, seg: 8 },
        ),
        k % 2 ? TRIM : WHITE,
        { shine: 0.4 },
      );
  },
  umhang: (o, t) => {
    const p = new THREE.Vector3();
    const angle = (u) => Math.PI * (0.46 + 1.08 * u);
    // It leaves the neck, lies on the shoulders and hangs down in folds.
    const bare = (u, v) => {
      const top = t.point(t.at(224), angle(u), 5);
      const fold = Math.sin(u * Math.PI * 7) * 5 * v;
      return p.set(
        top.x * (1 + v * 0.95) * (1 + 0.28 * v),
        226 - 168 * v,
        top.z * (1 + v * 0.7) - 34 * v ** 0.8 + fold,
      );
    };
    // Sleeves and hips push it back.
    const pushed = o.wide.curtain(bare, (v) => 4 + 4 * v);
    const fall = (u, v) => {
      const q = bare(u, v).clone();
      q.z -= pushed(u, v);
      return q;
    };
    const over = 0.1;
    const outside = smooth(
      grid(
        (u, v) => {
          if (v > over) return fall(u, v);
          const k = v / over;
          const q = t.point(t.at(224), angle(u), 3).lerp(fall(u, over), k);
          q.y = Math.max(q.y, (o.heap.y(q.x, q.z) + 3) * (1 - k ** 3) + q.y * k ** 3);
          return q;
        },
        60,
        24,
        { inside: true },
      ),
    );
    o.loose.add(lining(outside, 2.2), TRIM, flat);
    o.loose.add(outside, MAIN, printed({ cell: 28 }));
    o.shape.add(sweep(loop(o, t, 224, { gap: 2.4 }), 5, { closed: true, caps: false, rows: 60, seg: 9 }), MAIN, flat);
    o.shape.add(ball(8, 8, 4, 16), GOLD, { shine: 0.8 }, { p: [0, 217, chest(o, t, 217, 0, 5).z] });
  },
};

/** What sits at the ears. It lies above the hair where the hair is thick. */
const EARWEAR = {
  nichts: null,
  hoergeraet: (o, _, skull) =>
    both((s) => {
      const p = skull.onto(towardsSky(s * 90, -2), 3);
      const x = p.x + s * 5;
      // The case sits behind the ear, a clear tube leads into it.
      o.head.add(
        sweep(
          [
            [x - s * 2, p.y + 20, 2],
            [x - s * 1, p.y + 17, -13],
            [x - s * 1, p.y + 2, -19],
            [x - s * 2, p.y - 12, -16],
          ],
          [4.4, 6.6, 7, 5.6],
          { rows: 22, seg: 12 },
        ),
        MAIN,
        { shine: 0.5 },
      );
      o.head.add(ball(2.2, 2.2, 2.2, 8), TRIM, { shine: 0.4 }, { p: [x + s * 5, p.y + 8, -19] });
      o.head.add(
        sweep(
          [
            [x - s * 2, p.y + 20, 2],
            [x + s * 4, p.y + 14, 9],
            [x + s * 5, p.y - 3, 7],
          ],
          2,
          { rows: 14, seg: 8 },
        ),
        WHITE,
        { shine: 0.8 },
      );
      o.head.add(ball(5, 5, 4.4, 12), TRIM, { shine: 0.3 }, { p: [x + s * 5, p.y - 4, 5] });
    }),
  implantat: (o, _, skull, __, pile) =>
    both((s) => {
      const p = skull.onto(towardsSky(s * 90, -2), 3);
      const x = p.x + s * 5;
      o.head.add(
        sweep(
          [
            [x - s * 2, p.y + 20, 2],
            [x, p.y + 18, -13],
            [x + s * 1, p.y + 2, -20],
            [x, p.y - 14, -17],
          ],
          [4.4, 7, 7.6, 6],
          { rows: 22, seg: 12 },
        ),
        MAIN,
        { shine: 0.5 },
      );
      const d = towardsSky(s * 124, 26);
      const c = skull.onto(d, 4 + pile * 0.62);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...d));
      o.head.add(ball(14, 14, 5, 24).applyQuaternion(q).translate(c.x, c.y, c.z), MAIN, { shine: 0.5 });
      o.head.add(
        ring(8.6, 1.8, 26, 8)
          .applyQuaternion(q)
          .translate(c.x + d[0] * 4.2, c.y + d[1] * 4.2, c.z + d[2] * 4.2),
        TRIM,
        { shine: 0.4 },
      );
      o.head.add(
        sweep(
          [
            [x + s * 1, p.y - 8, -22],
            [(x + c.x) / 2 + s * 6, (p.y + c.y) / 2 - 6, (c.z - 20) / 2 - 6],
            [c.x, c.y - 6, c.z],
          ],
          1.7,
          { rows: 18, seg: 7 },
        ),
        DARK,
        flat,
      );
    }),
  ringe: (o, _, skull) =>
    both((s) => {
      const p = skull.onto(towardsSky(s * 90, -2), 3);
      o.head.add(ring(8, 1.9, 26, 8), MAIN, { shine: 0.9 }, { p: [p.x + s * 5, p.y - 24, 0], r: [0, 74, 0] });
    }),
  muscheln: (o, _, skull) =>
    both((s) => {
      const p = skull.onto(towardsSky(s * 90, -2), 3);
      const [x, y] = [p.x + s * 6, p.y - 17];
      o.head.add(ball(3, 3, 3, 10), GOLD, { shine: 0.8 }, { p: [x, y, 3] });
      for (let k = -2; k <= 2; k += 1)
        o.head.add(
          sweep(
            [
              [x + k * 0.6, y - 3, 4],
              [x + k * 2.6, y - 9, 6],
              [x + k * 3.8, y - 15 + Math.abs(k) * 1.6, 5],
            ],
            [1.2, 2.3, 1.8],
            { rows: 8, seg: 7 },
          ),
          k % 2 ? TRIM : PLAIN,
          { shine: 0.4 },
        );
    }),
};

const RACKS = { top: TOPS, bottom: BOTTOMS, shoes: SHOES, hat: HATS, eyewear: EYEWEAR, neck: NECKS, ear: EARWEAR };

/* ------------------------------------------------------------------ costumes */

/** Costume parts sit on a hoop over the hair, or on straps. */
const MASKS = ['hase', 'spitz', 'maus', 'kiemen', 'einhorn', 'fuehler', 'hoerner', 'geweih'];
function mask(kind, skull, pile) {
  const over = Object.create(skull);
  over.onto = (d, out = 0) => skull.onto(d, out + pile * (d[1] > 0.5 ? 0.92 : 0.7));
  const o = new Pieces();
  if (EARS[kind]) both((s) => EARS[kind](o, over, s));
  else HORNS[kind]?.(o, over);
  o.add(
    sweep(
      Array.from({ length: 13 }, (_, i) => over.onto(towardsSky(i < 6 ? -96 : 84, i < 6 ? i * 15 : 180 - i * 15), 3)),
      4,
      { rows: 60, seg: 9 },
    ),
    4,
    { shine: 0.2 },
  );
  return o;
}

/* ------------------------------------------------------------------ getting dressed */

/** How thick the hair lies that a hat, a hoop or a bow is put on. */
const pileOf = (r) => (r.wear.hat?.kind === 'kopftuch' ? 13 : ((r.human ? HEIGHT : PILE)[r.hair] ?? 0));

/** Hats that hair has to go flat under. A crown is open, so what is inside it is held down by hand. */
const COVERS = { kappe: null, pudel: null, stroh: null, suedwester: null, topf: null, papier: null, krone: [58, 5] };
export const covers = (kind) => kind in COVERS;
/** The room that the hat of a recipe leaves for hair. */
export function coverOf(r, torso, skull) {
  const o = new Outfit({ top: r.wear.top.kind });
  HATS[r.wear.hat.kind](o, torso, skull, null, pileOf(r));
  return new Cover(skull, o.head, COVERS[r.wear.hat.kind]);
}

/** How far the arms are held off, so that no hand hangs inside a skirt. In radians. */
function roomForHands(hull) {
  const [x, y] = [47, 213];
  for (let spread = 0; spread < 0.8; spread += 0.02) {
    const free = [
      [33, -62, 13],
      [41, -84, 14],
      [42, -101, 15],
    ].every(([dx, dy, thick]) => {
      const px = x + dx * Math.cos(spread) - dy * Math.sin(spread);
      const py = y + dx * Math.sin(spread) + dy * Math.cos(spread);
      return [1.35, Math.PI / 2, 1.8].every((a) => {
        const { rx } = hull.find(0, py, 0);
        return px - thick > (rx + hull.out(py, a)) * Math.sin(a);
      });
    });
    if (free) return spread;
  }
  return 0.8;
}

class Garments {
  /** What the clothes reach to: the top alone, and with whatever is worn below the waist. */
  layers = {};
  constructor(avatar) {
    this.avatar = avatar;
    this.materials = Object.fromEntries(PLACES.map((place) => [place, clothMaterial()]));
    this.costume = Object.fromEntries(COSTUME.map((place) => [place, furMaterial()]));
    this.cape = new THREE.Group();
    this.cape.userData.rest = new THREE.Vector3(0, 134, -20);
    this.cape.position.copy(this.cape.userData.rest);
    avatar.shape.add(this.cape);
  }

  put(r) {
    const { avatar } = this;
    const pile = pileOf(r);
    const on = Object.fromEntries(PLACES.map((place) => [place, r.wear[place]?.kind ?? 'nichts']));
    on.long = on.bottom === 'lang' || on.top === 'latz';
    // Tops are tucked into skirts. Only a raincoat hangs over them, and nothing hangs over a tutu.
    on.tuck = on.bottom === 'tutu' || (on.bottom === 'rock' && on.top !== 'mantel');
    const cut = {
      top: [
        r.build,
        on.tuck,
        on.top === 'latz' && on.shoes,
        on.top === 'matrose' && on.neck,
        ['kapuze', 'mantel'].includes(on.top) && on.neck === 'schal',
        on.top === 'kleid' && on.bottom === 'nichts',
      ],
      bottom: [r.build, on.top, on.tuck, on.long && on.shoes],
      shoes: [on.long],
      neck: [r.build, on.top, on.tuck, on.bottom],
      hat: [r.skull, r.build, on.top, pile],
      eyewear: [r.skull, r.eyes, r.eyeSize, r.snout],
      ear: [r.skull, pile, on.hat === 'kopftuch'],
    };
    for (const place of PLACES) {
      // What sits at the ears stays under a headscarf, as the ears do.
      const make = place === 'ear' && on.hat === 'kopftuch' ? null : RACKS[place][on[place]];
      const key = [on[place], ...cut[place]].join(' ');
      if (avatar.keys.get(`wear ${place}`) === key) continue;
      avatar.keys.set(`wear ${place}`, key);
      const o = new Outfit(on, place === 'neck' ? this.layers : { top: this.layers.top });
      make?.(o, avatar.torso, avatar.skull, avatar.eyes, pile);
      if (place === 'top') {
        const raw = new Hull(avatar.torso).take(o.shape);
        Object.assign(this.layers, {
          raw,
          sleeves: raw.copy().take(...o.arms),
          heap: new Heap().take({ parts: o.shape.parts.filter((g) => g.userData.over) }, ...o.arms),
          top: raw.copy().settle(),
        });
      }
      if (place === 'bottom') {
        const { raw, sleeves } = this.layers;
        Object.assign(this.layers, {
          all: raw.copy().take(o.shape).settle(),
          wide: sleeves.copy().take(o.shape).settle(),
        });
        avatar.spread = roomForHands(this.layers.all);
      }
      const hang = (name, pieces, parent, pivot) => {
        avatar.part(`${place} ${name}`, key, parent, () =>
          pieces.empty ? null : pieces.mesh(pivot, this.materials[place]),
        );
      };
      hang('shape', o.shape, avatar.shape, [0, 92, 0]);
      hang('loose', o.loose, this.cape, [0, 226, -20]);
      hang('head', o.head, avatar.skullNode, [0, 234, 0]);
      both((s, i) => {
        hang(`leg${i}`, o.legs[i], avatar.shins[i], [s * 30, 92, 0]);
        hang(`foot${i}`, o.feet[i], avatar.feet[i], [s * 30, 0, 0]);
        hang(`arm${i}`, o.arms[i], i ? avatar.armR : avatar.armL, [s * 47, 213, 0]);
      });
    }
    this.strap(r, pile);
  }

  /** Ears, wings and tails that come off again in the evening. */
  strap(r, pile) {
    const { avatar } = this;
    const kind = (place) => r.wear[place]?.kind ?? 'nichts';
    const hang = (name, key, parent, pivot, place, make) =>
      avatar.part(`costume ${name}`, key, parent, () => {
        const pieces = make();
        return pieces && !pieces.empty ? pieces.mesh(pivot, this.costume[place]) : null;
      });
    hang(
      'mask',
      `${kind('mask')} ${r.skull} ${pile}`,
      avatar.skullNode,
      [0, 234, 0],
      'mask',
      () => MASKS.includes(kind('mask')) && mask(kind('mask'), avatar.skull, pile),
    );
    const back = BACKS[kind('back')];
    const from = [0, 186, -48];
    const hull = this.layers.all;
    // Whatever is strapped on begins where the clothes end.
    let thick = 0;
    for (let y = 96; y <= 208; y += 8) for (const a of [2.6, Math.PI, 3.68]) thick = Math.max(thick, hull.out(y, a));
    avatar.back.position.z = avatar.back.userData.rest.z - (back ? thick : 0);
    const fill = (make) => {
      const o = new Pieces();
      make?.(o);
      return o;
    };
    hang('still', kind('back'), avatar.back, from, 'back', () => back?.still && fill(back.still));
    avatar.wings.forEach((wing, i) =>
      hang(`wing${i}`, kind('back'), wing, from, 'back', () => back?.wing && fill(back.wing)),
    );
    hang(
      'tail',
      kind('tail'),
      avatar.tail,
      [0, 104, -48],
      'tail',
      () => TAILS[kind('tail')] && fill(TAILS[kind('tail')]),
    );
    // Two straps over the shoulders hold whatever is worn on the back.
    hang(
      'straps',
      `${kind('back')} ${r.build} ${kind('top')} ${kind('bottom')}`,
      avatar.shape,
      [0, 92, 0],
      'back',
      () => {
        if (!back) return null;
        const o = new Pieces();
        both((s) =>
          o.add(
            band(
              [
                [0.5, 150],
                [0.52, 186],
                [0.62, 212],
                [0.95, 228],
                [1.75, 230],
                [2.4, 212],
                [2.75, 180],
              ].map(([a, y]) => hull.clear(avatar.torso.point(avatar.torso.at(y), s * a, 4), 2)),
              5.4,
              1.8,
              (p, _, d) => new THREE.Vector3(p.x, p.y > 220 ? 40 : 0, p.z).normalize().cross(d),
              { rows: 40, seg: 10 },
            ),
            4,
            { shine: 0.1 },
          ),
        );
        return o;
      },
    );
  }

  colour(r) {
    for (const place of PLACES) {
      const w = r.wear[place];
      if (!w || w.kind === 'nichts') continue;
      const material = this.materials[place];
      dyeWith(material, [
        w.a,
        w.b,
        deep(w.a, 1.6),
        ['#FFD24A', '#E9AE2B'],
        ['#FFFFFF', '#DDE3F7'],
        ['#2B2233', '#1C1622'],
        w.a,
      ]);
      material.userData.uniforms.uPrint.value = Math.max(0, PRINTS.indexOf(w.print));
    }
    for (const place of COSTUME) {
      const w = r.wear[place];
      if (!w || w.kind === 'nichts') continue;
      dyeWith(this.costume[place], [
        w.a,
        mix(w.a, '#FFFFFF', 0.62),
        w.b,
        w.b,
        w.b,
        deep(w.b, 2),
        mix(w.b, '#FFFFFF', 0.3),
        deep(w.b, 2),
      ]);
    }
  }

  live({ t, step, s, wind }) {
    this.cape.rotation.x = 0.05 + 0.1 * s + 0.03 * Math.sin(t * 1.7) * (0.6 + wind);
    this.cape.rotation.z = step * 0.04 * s;
  }
}

export function dress(avatar, recipe) {
  avatar.garments ??= new Garments(avatar);
  avatar.garments.put(recipe);
}
