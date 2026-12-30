/*
 * Hair for the child. A cap of hair covers the skull, and on it lie locks: flat strands that follow
 * the head and run out thin. Everything asks the skull where its skin is, so a style fits any head.
 * Parts that swing, such as a ponytail, go into a mane of their own with the place it hangs from.
 */
import * as THREE from 'three';
import { KIND } from './dye.js';
import { ball, band, ring, sweep } from './kit.js';
import { SLOT, towardsSky } from './skull.js';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const matt = { kind: KIND.lock, shine: 0 };
const strand = { kind: KIND.hair, shine: 0 };
/** Cut so short that the skin shows through. */
const STUBBLE = SLOT.horn;

/** The same head of hair every time, although no lock is like the next. */
const chance = (n) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const wobble = (n, much) => (chance(n) * 2 - 1) * much;

/** Where the hair ends, by direction: at the forehead, over the ears, in the neck. */
const hairline = (front, side, back) => (az) => {
  const a = Math.abs(az);
  const f = typeof front === 'function' ? front(a < 52 ? az : Math.sign(az) * 52) : front;
  if (a < 52) return f;
  if (a < 78) return f + (side - f) * Math.sin(((a - 52) / 26) * (Math.PI / 2));
  if (a < 104) return side;
  return side + (back - side) * Math.sin(Math.min(1, (a - 104) / 40) * (Math.PI / 2));
};

const swell = (t, root) =>
  (root + (1 - root) * Math.sin(Math.PI * 0.5 * Math.min(1, t * 2.4))) * Math.max(0, 1 - t ** 3.2) ** 0.7;

/** One lock. A stop is [direction, height, distance from the skin] or a point of its own. */
function lock(kit, skull, stops, { wide = 17, thick = 8, rows = 14, tone = SLOT.hair, end = 0.05, root = 0.75 } = {}) {
  const points = stops.map((s) => (s.isVector3 ? s : skull.onto(towardsSky(s[0], s[1]), s[2])));
  const middle = new THREE.Vector3(0, skull.cy - 8, 0);
  const across = (p, _, along) => along.clone().cross(p.clone().sub(middle));
  kit.add(
    band(
      points,
      (t) => wide * Math.max(end, swell(t, root)),
      (t) => thick * Math.max(end, swell(t, root) ** 0.8),
      across,
      { rows, seg: 9 },
    ),
    tone,
    matt,
  );
}

/** Rows of locks from the crown down: [from, to, how many, distance at the start, middle and end]. */
function mop(kit, skull, line, rows, { swirl = 14, wide = 19, thick = 8, rough = 5, over = 4, seed = 1 } = {}) {
  rows.forEach(([from, to, count, near, mid, far], n) => {
    for (let i = 0; i < count; i += 1) {
      const k = seed + n * 40 + i;
      let az = ((i + (n % 2) / 2) / count) * 360 - 180 + wobble(k, rough);
      const turn = swirl * (0.7 + 0.6 * chance(k + 9));
      let last = az + turn;
      if (last > 180) [az, last] = [az - 360, last - 360];
      const stop = Math.max(to === null ? -90 : to, line(last) - over) + wobble(k + 5, rough * 0.6);
      if (stop > from - 14) continue;
      lock(
        kit,
        skull,
        [
          [az, from, near],
          [az + turn * 0.55, (from + stop) / 2, mid],
          [last, stop, far + wobble(k + 3, 3)],
        ],
        { wide: wide * (0.86 + 0.28 * chance(k + 7)), thick },
      );
    }
  });
}

/** Locks that come out from under the hair on the crown and hang to a height below the head. */
function curtain(
  kit,
  skull,
  { from, to, count, drop, wide = 17, thick = 8, wave = 0, start = 6, out = 6, over = 14, seed = 3, tuck = 0.86 },
) {
  for (let i = 0; i < count; i += 1) {
    const az = from + ((to - from) * i) / (count - 1);
    const high = over + 2.5 * chance(seed + i);
    const p = skull.onto(towardsSky(az, start), high);
    const long = drop + wobble(seed + i, 7);
    const side = new THREE.Vector3(Math.sin(az * RAD), 0, Math.cos(az * RAD));
    const hang = [0.18, 0.4, 0.62, 0.84, 1].map((t) => {
      const bend = wave * Math.sin(t * 9.4 + i * 0.5) * (0.35 + t);
      const q = p.clone().addScaledVector(side, out * Math.sin(Math.PI * Math.min(1, t * 1.15)) + bend);
      const k = 1 + (tuck - 1) * t;
      return new THREE.Vector3(q.x * k, p.y - long * t, q.z * k);
    });
    lock(kit, skull, [[az, 62, 1], [az, 36, high * 0.72], p, ...hang], { wide, thick, rows: 30, root: 0.5 });
  }
}

/** Curls: balls in a spiral over the part of the head that has hair. */
function curls(kit, skull, line, { count, size, out, low = 1.62, shine = 0.16, rough = 0.22 }) {
  for (let i = 0; i < count; i += 1) {
    const az = ((i * 137.508) % 360) - 180;
    const el = Math.asin(Math.max(-1, 1 - (i / (count - 1)) * low)) / RAD;
    if (el < line(az)) continue;
    const p = skull.onto(towardsSky(az, el), out + wobble(i, 2.5));
    const r = size * (1 + wobble(i + 60, rough));
    kit.add(ball(r, r, r, 11), SLOT.hair, { shine }, { p: [p.x, p.y, p.z] });
  }
}
const cap = (kit, skull, line, thick, how = strand, more = {}) =>
  kit.add(skull.shell(line, thick, more), SLOT.hair, how);
/** A hair tie at a place, across a direction. */
const tie = (kit, p, dir, r = 10, thick = 4.6) => {
  const g = ring(r, thick, 22, 9);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize()));
  g.translate(p.x, p.y, p.z);
  kit.add(g, SLOT.mark, matt);
};
/** A plait along points: two rows of drops that lean against each other. */
function plait(kit, points, size, count) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  for (let i = 0; i < count; i += 1) {
    const t = (i + 0.5) / count;
    const p = curve.getPointAt(t);
    const d = curve.getTangentAt(t);
    const r = size * (1 - 0.32 * t);
    const lean = (i % 2 ? 1 : -1) * 32;
    kit.add(ball(r * 1.12, r * 0.78, r * 0.92, 14), SLOT.hair, matt, {
      p: [p.x + (i % 2 ? 1 : -1) * r * 0.16, p.y, p.z],
      r: [Math.atan2(-d.z, -d.y) / RAD, 0, lean + Math.atan2(d.x, -d.y) / RAD],
    });
  }
  return { at: curve.getPointAt(1), dir: curve.getTangentAt(1) };
}
/** The loose end below a hair tie. */
function brush(kit, p, dir, r = 8, long = 24) {
  const d = dir.clone().normalize();
  kit.add(
    sweep(
      [p, p.clone().addScaledVector(d, long * 0.45), p.clone().addScaledVector(d, long)],
      [r * 0.7, r * 1.12, 1.2],
      { rows: 12, seg: 10 },
    ),
    SLOT.hair,
    matt,
  );
}

/* ------------------------------------------------------------------ the styles */

const parted = (at, high, fall) => (az) => high - fall * Math.abs(az - at);

export const STYLES = {
  keine: null,
  stoppel: (kit, skull) => kit.add(skull.shell(hairline(47, 8, -32), 3.2), STUBBLE, { shine: 0 }),
  kurz: (kit, skull) => {
    const line = hairline(50, 13, -30);
    cap(kit, skull, line, (az, v) => 5 + 4 * (1 - v), matt);
    mop(kit, skull, line, [[40, null, 15, 6, 9, 7]], { swirl: 10, wide: 17, thick: 5, over: 1 });
    // The top is longer and combed to the front.
    for (const [az, end, lean, out] of [
      [-58, 40, 10, 9],
      [-40, 41, 12, 13],
      [-22, 39, 13, 16],
      [-4, 41, 14, 18],
      [14, 39, 14, 17],
      [32, 42, 12, 14],
      [50, 41, 8, 9],
    ])
      lock(
        kit,
        skull,
        [
          [az * 2.1 + 6, 74, 10],
          [az * 1.35, 66, 19],
          [az + lean, end, out],
        ],
        { wide: 18, thick: 9 },
      );
    mop(kit, skull, line, [[84, 40, 11, 8, 15, 11]], { swirl: 16, wide: 18, thick: 8, seed: 5 });
  },
  struppig: (kit, skull) => {
    const line = hairline(42, 2, -36);
    cap(kit, skull, line, 8, matt);
    mop(
      kit,
      skull,
      line,
      [
        [34, null, 15, 8, 13, 17],
        [62, 12, 14, 9, 19, 24],
        [86, 44, 10, 8, 22, 27],
      ],
      { swirl: 19, wide: 20, thick: 9, rough: 8 },
    );
    lock(
      kit,
      skull,
      [
        [150, 78, 8],
        [130, 86, 24],
        [60, 80, 40],
      ],
      { wide: 13, thick: 7 },
    );
  },
  pony: (kit, skull) => {
    const line = hairline(32, -14, -40);
    cap(kit, skull, line, (az, v) => 11 + 3 * v);
    for (let i = 0; i < 9; i += 1) {
      const az = -56 + i * 14;
      lock(
        kit,
        skull,
        [
          [az * 0.6, 74, 7],
          [az * 0.92, 50, 16],
          [az, 22 + Math.abs(az) * 0.05 + wobble(i, 2.2), 13],
        ],
        { wide: 17.5, thick: 8, end: 0.42 },
      );
    }
    curtain(kit, skull, { from: 64, to: 296, count: 19, drop: 62, wide: 18, thick: 9, out: 9, over: 16, tuck: 0.82 });
  },
  scheitel: (kit, skull) => {
    const line = hairline(parted(-26, 64, 0.42), 5, -34);
    cap(kit, skull, line, (az, v) => 9 + 4 * v);
    for (const [end, low, o] of [
      [66, 12, 12],
      [50, 26, 16],
      [32, 38, 18],
      [12, 48, 17],
      [-4, 56, 14],
    ])
      lock(
        kit,
        skull,
        [
          [-34, 74, 10],
          [(end - 34) / 2, 72 - (72 - low) * 0.3, 22],
          [end, low, o],
        ],
        { wide: 20, thick: 9 },
      );
    for (const [end, low] of [
      [-66, 12],
      [-54, 30],
      [-44, 46],
    ])
      lock(
        kit,
        skull,
        [
          [-34, 76, 10],
          [(end - 34) / 2 - 4, 66 - (66 - low) * 0.3, 16],
          [end, low, 11],
        ],
        { wide: 16, thick: 8 },
      );
    mop(
      kit,
      skull,
      line,
      [
        [40, null, 13, 8, 12, 10],
        [82, 30, 9, 9, 15, 12],
      ],
      { swirl: 8, wide: 20, thick: 7, seed: 11 },
    );
    lock(
      kit,
      skull,
      [
        [170, 80, 8],
        [150, 88, 20],
        [40, 84, 32],
      ],
      { wide: 9, thick: 5 },
    );
  },
  locken: (kit, skull) => {
    cap(kit, skull, hairline(42, 6, -34), 9, { shine: 0 }, { seg: 40, rows: 12 });
    curls(kit, skull, hairline(40, 8, -32), { count: 92, size: 17.5, out: 11 });
  },
  afro: (kit, skull) => {
    cap(kit, skull, hairline(44, 4, -34), (az, v) => 34 - 12 * v, { shine: 0 }, { seg: 48, rows: 16 });
    curls(kit, skull, hairline(42, 6, -30), { count: 190, size: 13.5, out: 33, shine: 0.14 });
  },
  lang: (kit, skull) => {
    const line = hairline(parted(0, 63, 0.42), 0, -20);
    cap(kit, skull, line, (az, v) => 10 + 4 * v);
    for (const s of [-1, 1])
      for (const [end, low, o] of [
        [72, -6, 14],
        [62, 14, 16],
        [46, 32, 16],
      ])
        lock(
          kit,
          skull,
          [
            [s * 3, 80, 9],
            [s * end * 0.56, 66 - (66 - low) * 0.28, 17],
            [s * end, low, o],
          ],
          { wide: 17, thick: 8 },
        );
    curtain(kit, skull, { from: 70, to: 290, count: 21, drop: 134, wide: 17, thick: 9, out: 7, over: 15, tuck: 0.8 });
  },
  wellen: (kit, skull) => {
    const line = hairline(parted(18, 62, 0.4), 0, -20);
    cap(kit, skull, line, (az, v) => 11 + 5 * v);
    for (const [end, low] of [
      [-70, -6],
      [-58, 16],
      [-40, 34],
      [66, 0],
      [56, 22],
    ])
      lock(
        kit,
        skull,
        [
          [18, 80, 10],
          [(end + 18) / 2, 66 - (66 - low) * 0.28, 21],
          [end, low, 17],
        ],
        { wide: 19, thick: 9 },
      );
    curtain(kit, skull, {
      from: 68,
      to: 292,
      count: 19,
      drop: 124,
      wide: 19,
      thick: 10,
      wave: 7,
      out: 11,
      over: 17,
      tuck: 0.88,
      seed: 17,
    });
  },
  zoepfe: (kit, skull, mane) => {
    cap(kit, skull, hairline(parted(0, 62, 0.44), 6, -34), (az, v) => 9 + 4 * v);
    for (const s of [-1, 1]) {
      const p = skull.onto(towardsSky(s * 104, -14), 13);
      const m = mane(p);
      const line = [
        p,
        p.clone().add(new THREE.Vector3(s * 14, -20, 6)),
        p.clone().add(new THREE.Vector3(s * 20, -58, 16)),
        p.clone().add(new THREE.Vector3(s * 14, -98, 26)),
      ];
      tie(m, p.clone().add(new THREE.Vector3(s * 5, -5, 1)), new THREE.Vector3(s * 0.6, -0.8, 0.2), 10, 5);
      const end = plait(m, line, 17, 9);
      tie(m, end.at, end.dir, 7.5, 4);
      brush(m, end.at, end.dir, 9, 26);
    }
  },
  zopf: (kit, skull, mane) => {
    cap(kit, skull, hairline(parted(0, 56, 0.1), 8, -26), (az, v) => 9 + 3 * v);
    for (const [az, end] of [
      [-20, 46],
      [2, 40],
      [24, 47],
    ])
      lock(
        kit,
        skull,
        [
          [az * 0.5, 72, 8],
          [az * 0.9, 58, 14],
          [az, end, 9],
        ],
        { wide: 9, thick: 6 },
      );
    const p = skull.onto(towardsSky(180, 38), 14);
    const m = mane(p);
    tie(m, p, new THREE.Vector3(0, 0.45, -1), 13, 5.4);
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * TAU;
      const [x, y] = [Math.cos(a) * 11, Math.sin(a) * 9];
      const long = 104 + wobble(i, 14);
      lock(
        m,
        skull,
        [
          new THREE.Vector3(p.x + x * 0.5, p.y + y * 0.5, p.z + 2),
          new THREE.Vector3(p.x + x * 1.6, p.y + 14 + y, p.z - 24),
          new THREE.Vector3(p.x + x * 2.1, p.y - long * 0.45 + y, p.z - 40 - y * 0.7),
          new THREE.Vector3(p.x + x * 1.1, p.y - long, p.z - 22 - y * 0.5),
        ],
        { wide: 15, thick: 10, rows: 22 },
      );
    }
  },
  bueschel: (kit, skull, mane) => {
    cap(kit, skull, hairline(parted(0, 60, 0.4), 6, -34), (az, v) => 8 + 3 * v, matt);
    for (const s of [-1, 1]) {
      const p = skull.onto(towardsSky(s * 82, 50), 12);
      const m = mane(p);
      const out = new THREE.Vector3(s * 0.8, 0.62, -0.1).normalize();
      tie(m, p, out, 12, 5);
      const c = p.clone().addScaledVector(out, 32);
      for (let i = 0; i < 34; i += 1) {
        const y = 1 - (i / 33) * 2;
        const a = i * 2.39996;
        const q = Math.sqrt(1 - y * y);
        const r = 13.5 + wobble(i, 2);
        m.add(
          ball(r, r, r, 11),
          SLOT.hair,
          { shine: 0.2 },
          { p: [c.x + Math.cos(a) * q * 23, c.y + y * 22, c.z + Math.sin(a) * q * 23] },
        );
      }
    }
  },
  dutt: (kit, skull) => {
    cap(kit, skull, hairline(parted(0, 56, 0.12), 8, -28), (az, v) => 8 + 3 * v);
    const p = skull.onto(towardsSky(180, 76), 26);
    kit.add(ball(31, 28, 31, 26), SLOT.hair, strand, { p: [p.x, p.y + 4, p.z] });
    for (const [a, w] of [
      [0.4, 8],
      [2.3, 7],
      [4.4, 8],
    ])
      kit.add(
        sweep(
          [0, 1, 2, 3, 4].map((i) => [
            p.x + Math.cos(a + i * 0.7) * 27,
            p.y + 4 - 12 + i * 8,
            p.z + Math.sin(a + i * 0.7) * 27,
          ]),
          [w * 0.4, w, w, w, w * 0.4],
          { rows: 18, seg: 8 },
        ),
        SLOT.hair,
        matt,
      );
    kit.add(ring(23, 6, 30, 10), SLOT.mark, matt, { p: [p.x, p.y - 17, p.z + 4], r: [80, 0, 0] });
  },
  knoten: (kit, skull) => {
    cap(kit, skull, hairline(parted(0, 60, 0.34), 6, -32), (az, v) => 8 + 3 * v);
    for (const s of [-1, 1]) {
      const d = new THREE.Vector3(...towardsSky(s * 78, 54));
      const p = skull.onto([d.x, d.y, d.z], 20);
      kit.add(ball(27, 24, 26, 24), SLOT.hair, strand, { p: [p.x, p.y, p.z], r: [0, 0, -s * 34] });
      const g = ring(15, 5, 26, 9);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d));
      const q = skull.onto([d.x, d.y, d.z], 9);
      kit.add(g.translate(q.x, q.y, q.z), SLOT.mark, matt);
      kit.add(
        sweep(
          [0, 1, 2, 3, 4, 5].map((i) => {
            const a = i * 0.9;
            return [p.x + Math.cos(a) * 17, p.y + Math.sin(a) * 15, p.z + 20 - i * 1.4];
          }),
          [2, 5, 5, 5, 4, 1.4],
          { rows: 24, seg: 8 },
        ),
        SLOT.hair,
        matt,
      );
    }
  },
  irokese: (kit, skull) => {
    kit.add(skull.shell(hairline(47, 8, -32), 2.8), STUBBLE, { shine: 0 });
    for (let i = 0; i < 11; i += 1) {
      const el = 40 + i * 15.5;
      const d = el <= 90 ? towardsSky(0, el) : towardsSky(180, 180 - el);
      const long = [30, 46, 60, 68, 70, 68, 62, 54, 44, 34, 24][i];
      const a = skull.onto(d, -4);
      const b = skull.onto(d, long).add(new THREE.Vector3(wobble(i, 5), 0, -12));
      kit.add(
        sweep(
          [
            a,
            a
              .clone()
              .lerp(b, 0.5)
              .add(new THREE.Vector3(0, 2, 5)),
            b,
          ],
          [15, 14, 1.4],
          { rows: 14, seg: 10 },
        ),
        SLOT.hair,
        matt,
      );
    }
  },
  rasta: (kit, skull, mane) => {
    const line = hairline(parted(0, 54, 0.1), 6, -28);
    cap(kit, skull, line, 8, matt, { seg: 56, rows: 14 });
    // Rows of plaits lie on the head and hang down with a bead at each end.
    for (let i = 0; i < 19; i += 1) {
      const az = 64 + (i / 18) * 232;
      const at = az > 180 ? az - 360 : az;
      const p = skull.onto(towardsSky(az, Math.max(4, line(at))), 13);
      const out = new THREE.Vector3(Math.sin(az * RAD), 0, Math.cos(az * RAD));
      kit.add(
        sweep(
          [
            [az * 0.2 + 144 * 0.8, 86, 8],
            [az, 62, 13],
            [az, 34, 14],
            [az, 8, 13],
          ].map(([a, e, o]) => skull.onto(towardsSky(a, e), o)),
          [5, 8, 8.4, 8.4],
          { rows: 20, seg: 9 },
        ),
        SLOT.hair,
        matt,
      );
      const long = 74 + wobble(i, 12);
      const drop = [
        p,
        p
          .clone()
          .addScaledVector(out, 7)
          .add(new THREE.Vector3(0, -long * 0.4, 0)),
        p
          .clone()
          .addScaledVector(out, 2)
          .add(new THREE.Vector3(0, -long, 0)),
      ];
      kit.add(
        sweep(drop, (t) => 7.6 - 1.2 * t + 0.9 * Math.sin(t * 46), { rows: 40, seg: 9 }),
        SLOT.hair,
        matt,
      );
      kit.add(
        ball(6.4, 6, 6.4, 12),
        i % 3 === 1 ? SLOT.light : SLOT.mark,
        { shine: 0.6 },
        { p: [drop[2].x, drop[2].y - 6, drop[2].z] },
      );
    }
    for (const [az, end] of [
      [-34, 44],
      [-12, 40],
      [12, 42],
      [34, 45],
    ])
      kit.add(
        sweep(
          [
            [az * 0.3, 84, 8],
            [az * 0.8, 66, 14],
            [az, end, 11],
          ].map(([a, e, o]) => skull.onto(towardsSky(a, e), o)),
          (t) => 8 - 2 * t + 0.8 * Math.sin(t * 30),
          { rows: 26, seg: 9 },
        ),
        SLOT.hair,
        matt,
      );
  },
};

/** How thick the hair lies on the crown, for whatever is put on top of it. */
export const HEIGHT = {
  kurz: 20,
  struppig: 22,
  pony: 14,
  scheitel: 18,
  locken: 22,
  afro: 44,
  lang: 13,
  wellen: 16,
  zoepfe: 12,
  zopf: 12,
  bueschel: 11,
  dutt: 11,
  knoten: 11,
  rasta: 14,
  stoppel: 3,
};
