/*
 * How the ground of an island out of a pack is drawn on its map, by its kind. sea: how far out the water changes its
 * colour. land: the shore, and whatever has a line of its own on land. Both are metres from the rim of the ground.
 * hills(ground): how high it is somewhere, and at which heights there is a line: up, and down into a hollow.
 * reach(ground): corners that have to be on the sheet as well. paint(ctx, land, { ground, year, tone, up, down }): in the
 * frame of the island, land, up and down are its lines as paths. tone(name) is the colour that something has in daylight.
 */
import { cornersOf, meadowOf, treadsOf, trunkAt } from '@wimpelbucht/packs/ground';
import { disc, INK, line, shape } from '../voyage/paper.js';

const RAD = Math.PI / 180;
const around = (turn, far) => [Math.sin(turn * RAD) * far, Math.cos(turn * RAD) * far];
const fill = (ctx, path, colour, stroke = null, width = 0.3) => {
  ctx.fillStyle = colour;
  ctx.fill(path);
  if (!stroke) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke(path);
};
const lower = (ctx, down, paint) => {
  ctx.save();
  ctx.translate(0, down);
  paint();
  ctx.restore();
};

const [PLANK, SEAM, BARK, RING, SAND] = ['#E3AE74', '#C08450', '#A9714A', '#DDA56A', '#F8E6BE'];
/** What lies above the water throws a shadow on it. */
const SHADE = 'rgb(38 84 140 / 24%)';

/** The planks of a bridge or a deck, across from one side to the other. */
function planks(ctx, corners, turn) {
  const [xs, zs] = [corners.map(([x]) => x), corners.map(([, z]) => z)];
  const [x, z] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  const half = Math.max(...corners.map(([u, v]) => Math.hypot(u - x, v - z)));
  shape(ctx, corners, PLANK);
  ctx.save();
  ctx.clip();
  ctx.translate(x, z);
  ctx.rotate(-turn * RAD);
  for (let at = -half; at < half; at += 0.9)
    line(
      ctx,
      [
        [-half, at],
        [half, at],
      ],
      SEAM,
      0.1,
    );
  ctx.restore();
  line(ctx, [...corners, corners[0]], INK, 0.24);
}

/** What a bridge covers, seen from above, and which way it goes. */
function bridgeAt({ from, to, wide }) {
  const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
  const long = Math.hypot(dx, dz) || 1;
  const [u, v] = [((dz / long) * wide) / 2, ((-dx / long) * wide) / 2];
  return {
    high: Math.min(from[1], to[1]) - 0.01,
    corners: [
      [from[0] + u, from[2] + v],
      [to[0] + u, to[2] + v],
      [to[0] - u, to[2] - v],
      [from[0] - u, from[2] - v],
    ],
    turn: Math.atan2(dx, dz) / RAD,
  };
}
const deckAt = (deck) => ({ high: deck.high, corners: cornersOf(deck), turn: Math.atan2(...deck.at) / RAD });
/** The meadow with its beaches and paths. */
function meadow(ctx, shore, { beach, paths }, { grass, hem, sand, way }, between = () => {}) {
  lower(ctx, 0.5, () => fill(ctx, shore, hem));
  fill(ctx, shore, grass);
  between();
  ctx.save();
  ctx.clip(shore);
  for (const [x, z, r] of beach) disc(ctx, x, z, r - 1, r - 1, sand);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.24;
  ctx.stroke(shore);
  for (const [colour, wide] of [
    [way[0], 1.9],
    [way[1], 1.45],
  ])
    for (const path of paths) line(ctx, path, colour, wide);
}
const shadows = (ctx, pieces) => {
  ctx.save();
  ctx.translate(0.7, 0.9);
  for (const { corners, tread } of pieces) shape(ctx, corners ?? tread, SHADE);
  ctx.restore();
};
/** Corners of whatever hangs over the water. */
const reach = ({ decks, bridges }) => [
  ...decks.flatMap(cornersOf),
  ...bridges.flatMap(({ from, to }) => [
    [from[0], from[2]],
    [to[0], to[2]],
  ]),
];

export const GROUNDS = {
  floe: {
    sea: [-7, -3],
    land: [0, 1.5],
    reach: () => [],
    paint(ctx, [shore, snow]) {
      lower(ctx, 0.45, () => fill(ctx, shore, '#7DB9DC'));
      fill(ctx, shore, '#D6EFFB', INK, 0.22);
      fill(ctx, snow, '#FAFDFF', '#C5DEF0', 0.12);
    },
  },
  /** Its meadow from above, and everything that hangs in the tree the way one walks on it. The crown would hide all of it. */
  tree: {
    sea: [-6, -2.6],
    land: [0],
    reach,
    paint(ctx, [shore], { ground, year }) {
      const { trunk, stairs, decks, bridges } = ground;
      meadow(ctx, shore, ground, { grass: year.meadow, hem: year.hem, sand: SAND, way: year.way });
      const pieces = [
        ...bridges.map(bridgeAt),
        ...decks.map(deckAt),
        ...stairs.flatMap((one) =>
          treadsOf(one).map(({ from, to, high }) => ({
            high,
            tread: [around(from, 0), around(from, one.far), around((from + to) / 2, one.far), around(to, one.far)],
          })),
        ),
      ].sort((a, b) => a.high - b.high);
      shadows(ctx, pieces);
      const foot = trunkAt(trunk, 0);
      for (const [turn, far, thick] of trunk.roots) {
        line(ctx, [around(turn, foot - 0.6), around(turn, far)], INK, thick * 1.1 + 0.4);
        line(ctx, [around(turn, foot - 0.6), around(turn, far)], BARK, thick * 1.1);
      }
      for (const { corners, tread, turn, high } of pieces) {
        // Whatever is as high as the top deck lies on the wood itself.
        if (corners && Math.hypot(...corners[0]) < trunkAt(trunk, high) + 1) {
          const thick = trunkAt(trunk, high);
          disc(ctx, 0, 0, thick, thick, BARK, INK, 0.24);
          disc(ctx, 0, 0, thick * 0.9, thick * 0.9, RING);
        }
        if (corners) planks(ctx, corners, turn);
        else shape(ctx, tread, PLANK, SEAM, 0.12);
      }
      for (const { far, way } of stairs) {
        const [from, to] = [way[0][0], way.at(-1)[0]];
        line(
          ctx,
          Array.from({ length: 61 }, (_, n) => around(from + ((to - from) * n) / 60, far)),
          INK,
          0.24,
        );
      }
    },
  },
  /** Every step uphill is another sheet of paper on top, as on the map of the bay, and a hollow is cut out of it. */
  land: {
    sea: [-6.4, -2.8],
    land: [0],
    reach,
    hills(ground) {
      const { inside, high } = meadowOf(ground);
      const level = ground.high[1];
      // Down at the rim it is lower as well, and that is no hollow.
      const at = (spot) => (inside(spot) > 9 ? high(spot) : Math.max(high(spot), level));
      return { at, up: [0.8, 1.6, 2.4, 3.2].map((v) => level + v), down: [0.45, 0.9].map((v) => level - v) };
    },
    paint(ctx, [shore], { ground, year, tone, up, down }) {
      const { tones, decks, bridges } = ground;
      const [grass, hem] = [tones.grass ? tone(tones.grass[0]) : year.meadow, tones.hem ? tone(tones.hem) : year.hem];
      const way = tones.path ? [hem, tone(tones.path)] : year.way;
      meadow(ctx, shore, ground, { grass, hem, sand: tones.sand ? tone(tones.sand) : SAND, way }, () => {
        const next = tones.grass ? tone(tones.grass[1]) : year.rise[0];
        for (const path of up) {
          lower(ctx, 0.55, () => fill(ctx, path, hem));
          fill(ctx, path, next, hem, 0.12);
        }
        down.forEach((path, n) => {
          ctx.save();
          ctx.globalAlpha = 0.35 + 0.2 * n;
          fill(ctx, path, hem);
          ctx.restore();
        });
      });
      const pieces = [...bridges.map(bridgeAt), ...decks.map(deckAt)].sort((a, b) => a.high - b.high);
      shadows(ctx, pieces);
      for (const { corners, turn } of pieces) planks(ctx, corners, turn);
    },
  },
};
