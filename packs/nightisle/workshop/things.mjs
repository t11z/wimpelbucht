/*
 * What grows and lies around on the island: mushrooms as tall as trees that shine by themselves, small ones, ferns, stones
 * and flowers that open to the moon.
 *
 *   node packs/nightisle/workshop/things.mjs && npx biome check --write packs/nightisle
 */
import { ball, dice, facing, limb, near, out } from './shapes.mjs';

const TAU = Math.PI * 2;

/**
 * A mushroom. wide: half of its cap. tone: of the cap. bend: how far its top leans, x and z. foot: so far it goes down into
 * the ground.
 */
export function shroom({
  high,
  wide,
  thick = wide * 0.13,
  tall = wide * 0.72,
  tone,
  bend = [0, 0],
  seed = 3,
  spots = 8,
  gills = 0,
  skirt = true,
  fine = 30,
  foot = 0.12 * high ** 0.5,
}) {
  const small = fine < 16;
  const { roll, between } = dice(seed);
  const [bx, bz] = bend;
  const neck = high - tall;
  const stem = {
    shape: 'sweep',
    path: [
      [0, near(-foot), 0],
      [near(bx * 0.12), near(neck * 0.38), near(bz * 0.12)],
      [near(bx * 0.62), near(neck * 0.76), near(bz * 0.62)],
      [bx, near(neck + tall * 0.3), bz],
    ],
    r: [near(thick * 1.75), near(thick * 1.12), near(thick * 0.92), near(thick * 1.05)],
    fine: small ? 5 : Math.round(fine * 0.5),
    rows: small ? 3 : 12,
    open: true,
    tone: 'stem',
  };
  // From below the cap out to its rim, and over it to the top.
  const dome = (k) => {
    const a = (k * Math.PI) / 2;
    return [near(wide * Math.cos(a) ** 0.82), near(tall * Math.sin(a) ** 1.08)];
  };
  const cap = {
    shape: 'turned',
    profile: [
      [near(wide * 0.93), near(-tall * 0.06)],
      [wide, near(-tall * 0.03)],
      ...(small ? [0.1, 0.3, 0.55, 0.8] : [0.06, 0.16, 0.28, 0.42, 0.56, 0.7, 0.83, 0.93]).map(dome),
      [0, near(tall)],
    ],
    fine,
    // Nobody sees the hem of something that is no higher than a shoe.
    tone: small ? tone : { along: 'y', tones: [`${tone}-hem`, tone], at: [near(tall * 0.17)] },
  };
  const below = {
    shape: 'turned',
    profile: [
      [near(thick * 0.8), near(tall * 0.24)],
      [near(wide * 0.5), near(tall * 0.13)],
      [near(wide * 0.93), near(-tall * 0.06)],
    ],
    fine,
    tone: 'gill',
  };
  const lines = Array.from({ length: gills }, (_, n) => {
    const a = (n / gills) * TAU;
    const at = (far, y) => [near(Math.sin(a) * far), near(y), near(Math.cos(a) * far)];
    return {
      shape: 'sweep',
      path: [at(thick * 1.3, tall * 0.21), at(wide * 0.5, tall * 0.115), at(wide * 0.9, -tall * 0.05)],
      r: near(wide * 0.012),
      fine: 4,
      rows: 3,
      open: true,
      tone: 'gill-deep',
    };
  });
  // Spots lie on the dome like coins, larger ones further up.
  const dots = [];
  for (let n = 0, tries = 0; n < spots && tries < 400; tries += 1) {
    const [a, k] = [roll() * TAU, 0.2 + roll() * 0.72];
    const [far, y] = dome(k);
    const [far2, y2] = dome(k + 0.02);
    const [up, sideways] = [far - far2, y2 - y];
    const size = wide * between(0.07, 0.14) * (0.75 + k * 0.5);
    const at = [Math.sin(a) * far, y, Math.cos(a) * far];
    const apart = (one) => Math.hypot(one.at[0] - at[0], one.at[1] - at[1], one.at[2] - at[2]);
    if (dots.some((one) => apart(one) < (one.r[0] + size) * 1.25)) continue;
    const l = Math.hypot(up, sideways) || 1;
    const flat = [near(size), near(size * 0.28), near(size)];
    dots.push({
      ...ball(
        flat,
        'spot',
        at.map((v) => near(v)),
        small ? 5 : 7,
      ),
      turn: facing([(Math.sin(a) * sideways) / l, up / l, (Math.cos(a) * sideways) / l]),
    });
    n += 1;
  }
  const lean = [near((bz / high) * 34, 1), 0, near((-bx / high) * 34, 1)];
  const collar = skirt
    ? [
        {
          shape: 'turned',
          profile: [
            [near(thick * 2.1), near(neck * 0.7)],
            [near(thick * 1.6), near(neck * 0.75)],
            [near(thick * 0.9), near(neck * 0.8)],
          ],
          fine: Math.round(fine * 0.6),
          tone: 'stem-pale',
          at: [near(bx * 0.6), 0, near(bz * 0.6)],
        },
      ]
    : [];
  return [
    stem,
    ...collar,
    { shape: 'group', at: [bx, near(neck), bz], turn: lean, parts: [below, ...lines, cap, ...dots] },
  ];
}
const moved = (at, parts, turn = 0) => ({ shape: 'group', at, ...(turn ? { turn } : {}), parts });

/* ------------------------------------------------------------------ mushrooms as tall as trees */

const GIANTS = {
  'giant-rose': { high: 5.6, wide: 2.5, tone: 'cap-rose', bend: [0.35, 0.1], seed: 5, spots: 12, gills: 30 },
  'giant-mint': { high: 4.4, wide: 1.9, tone: 'cap-mint', bend: [-0.3, 0.15], seed: 8, spots: 10, gills: 26 },
  'giant-violet': { high: 7, wide: 2.9, tone: 'cap-violet', bend: [0.4, -0.2], seed: 14, spots: 13, gills: 32 },
  'giant-gold': { high: 3.4, wide: 1.7, tone: 'cap-gold', bend: [0.15, 0.2], seed: 21, spots: 9, gills: 24 },
};
for (const [id, one] of Object.entries(GIANTS)) {
  const child = {
    high: one.high * 0.34,
    wide: one.wide * 0.36,
    tone: one.tone,
    seed: one.seed + 1,
    spots: 5,
    bend: [0.12, 0.1],
    skirt: false,
    fine: 18,
    foot: 0.7,
  };
  const beside = one.wide * 0.42;
  out(id, {
    parts: [...shroom(one), moved([near(beside), 0, near(beside * 0.7)], shroom(child))],
    solid: {
      round: [
        { x: 0, z: 0, r: near(one.wide * 0.26), high: near(one.high) },
        { x: near(beside), z: near(beside * 0.7), r: near(child.wide * 0.4), high: near(child.high) },
      ],
    },
    lamps: [{ at: [one.bend[0], near(one.high * 0.62), one.bend[1]], r: near(one.wide * 3.4, 1) }],
  });
}

/* ------------------------------------------------------------------ small things on the ground */

const cluster = (seed, tones, many, spread, size) => {
  const { roll, between } = dice(seed);
  const parts = [];
  for (let n = 0; n < many; n += 1) {
    const [a, far] = [roll() * TAU, spread * Math.sqrt((n + 0.4) / many)];
    const high = between(size * 0.55, size * 1.25);
    parts.push(
      moved(
        [near(Math.sin(a) * far), 0, near(Math.cos(a) * far)],
        shroom({
          high,
          wide: high * between(0.36, 0.5),
          tone: tones[n % tones.length],
          bend: [near((roll() - 0.5) * high * 0.3), near((roll() - 0.5) * high * 0.3)],
          seed: seed + n,
          spots: 2,
          skirt: false,
          fine: 9,
          foot: 0.42,
        }),
      ),
    );
  }
  return parts;
};
out('shrooms-rose', { parts: cluster(11, ['cap-rose', 'cap-violet'], 5, 0.62, 0.55) });
out('shrooms-violet', { parts: cluster(23, ['cap-violet'], 4, 0.5, 0.42) });
out('shrooms-gold', { parts: cluster(37, ['cap-gold'], 6, 0.7, 0.34) });

/** A fern: fronds that bend outwards. */
const fern = (seed, many, size) => {
  const { roll, between } = dice(seed);
  return Array.from({ length: many }, (_, n) => {
    const a = (n / many) * TAU + (roll() - 0.5) * 0.5;
    const [far, high] = [size * between(0.85, 1.15), size * between(0.62, 0.9)];
    const at = (k, y) => [near(Math.sin(a) * far * k), near(y), near(Math.cos(a) * far * k)];
    return {
      shape: 'band',
      path: [at(0.04, -0.12), at(0.34, high * 0.86), at(0.74, high), at(1.06, high * 0.52)],
      wide: [near(size * 0.05), near(size * 0.15), near(size * 0.12), near(size * 0.012)],
      thick: 0.012,
      across: [near(Math.cos(a)), 0, near(-Math.sin(a))],
      fine: 4,
      rows: 5,
      tone: n % 3 ? 'fern' : 'fern-pale',
      matter: 'leaf',
    };
  });
};
out('fern', { parts: fern(5, 9, 0.95) });
out('fern-low', { parts: fern(9, 7, 0.62) });

/** Blades of grass that shine a little at their tips. */
const tuft = (seed, many, size) => {
  const { roll, between } = dice(seed);
  return Array.from({ length: many }, () => {
    const [a, far, high] = [roll() * TAU, roll() * size * 0.35, size * between(0.6, 1.1)];
    const [x, z] = [Math.sin(a) * far, Math.cos(a) * far];
    const out2 = size * between(0.15, 0.4);
    return {
      shape: 'sweep',
      path: [
        [near(x), -0.2, near(z)],
        [near(x + Math.sin(a) * out2 * 0.35), near(high * 0.6), near(z + Math.cos(a) * out2 * 0.35)],
        [near(x + Math.sin(a) * out2), near(high), near(z + Math.cos(a) * out2)],
      ],
      r: [0.024, 0.02, 0.006],
      fine: 4,
      rows: 3,
      open: true,
      tone: 'blade',
      matter: 'grass',
    };
  });
};
out('tuft', { parts: tuft(4, 9, 0.55) });

/** Flowers that are open here all day long. */
const flowers = (seed, many) => {
  const { roll, between } = dice(seed);
  return Array.from({ length: many }, (_, n) => {
    const [a, far, high] = [roll() * TAU, 0.42 * Math.sqrt((n + 0.3) / many), between(0.34, 0.72)];
    const [x, z] = [near(Math.sin(a) * far), near(Math.cos(a) * far)];
    const top = [near(x * 1.5), high, near(z * 1.5)];
    const turn = facing([x * 1.2, 0.8, z * 1.2 + 0.35]);
    return [
      limb([x, -0.3, z], top, [0.016, 0.012], 'fern', 4),
      {
        shape: 'group',
        at: top,
        turn,
        parts: [
          ...Array.from({ length: 5 }, (_, p) => {
            const b = (p / 5) * TAU;
            return {
              ...ball(
                [0.058, 0.014, 0.08],
                'moonflower',
                [near(Math.sin(b) * 0.075), 0.02, near(Math.cos(b) * 0.075)],
                4,
              ),
              turn: near((b * 180) / Math.PI, 1),
            };
          }),
          ball([0.045, 0.03, 0.045], 'cap-gold', [0, 0.03, 0], 6),
        ],
      },
    ];
  }).flat();
};
out('moonflowers', { parts: flowers(17, 6) });

/** Stones with specks in them that shine, as if some of the stars had come down in the rain. */
const stone = (seed, r, more = []) => {
  const { roll } = dice(seed);
  const lump = ([rx, ry, rz], [x, y, z], tone, fine) => ({
    ...ball([rx, ry, rz], tone, [x, y, z], fine),
    turn: near(roll() * 90, 1),
  });
  const specks = Array.from({ length: 7 }, () => {
    const [a, up] = [roll() * TAU, 0.25 + roll() * 0.7];
    const flat = Math.sqrt(1 - up * up);
    const n = [Math.sin(a) * flat, up, Math.cos(a) * flat];
    return ball(
      near(0.022 + roll() * 0.026),
      'star',
      [near(n[0] * r * 0.86), near(n[1] * r * 0.62 + r * 0.1), near(n[2] * r * 0.86)],
      5,
    );
  });
  return {
    parts: [
      { ...ball([r, near(r * 0.72), r], 'stone', [0, near(r * 0.1), 0], 16) },
      ...more.map((one) => lump(...one)),
      ...specks,
    ],
    solid: { round: [{ x: 0, z: 0, r: near(r * 0.92), high: near(r * 0.8) }] },
  };
};
out('stone', stone(3, 0.9, [[[0.5, 0.34, 0.42], [0.82, 0.05, 0.36], 'stone-pale', 12]]));
out('stone-small', stone(8, 0.46));
