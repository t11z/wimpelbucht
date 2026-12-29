/*
 * What the sea brings lies somewhere else every time, and for everybody at the same place. It stays there
 * until somebody picks it up. One half lies where one passes anyway, the other is for whoever goes for a walk.
 */
import * as rules from '@wimpelbucht/rules/play';
import { fromShore, strand } from '../land.js';

/** Along the beach there is room for one thing of each kind every few metres. */
const STEP = 6;
/** From where to where a thing may lie, in metres along the beach as strand() counts them. One stretch for each spot of a source. */
const NEAR = [
  [-12, 30],
  [30, 54],
  [-42, -12],
  [54, 84],
  [-78, -42],
];
const FAR = [
  [84, 180],
  [180, 276],
  [276, 366],
];
/** off: so far from the water. from: so many metres into each step. No two kinds ever lie on top of each other. */
const LANES = {
  driftwood: { off: 1.95, from: 0, zones: [...NEAR, ...FAR] },
  stones: { off: 2.5, from: 3, zones: [...NEAR, ...FAR] },
  bottles: {
    off: 1.05,
    from: 4.6,
    zones: [
      [-78, 84],
      [84, 366],
    ],
  },
};

/** The place so many metres along the beach and so far from the water. */
function beachPlace(way, off) {
  const at = strand(LANES.driftwood.off).at(way);
  for (let n = 0; n < 4; n += 1) {
    const [east, south] = [
      fromShore(at.x + 0.2, at.z) - fromShore(at.x - 0.2, at.z),
      fromShore(at.x, at.z + 0.2) - fromShore(at.x, at.z - 0.2),
    ];
    const by = (off - fromShore(at.x, at.z)) / (Math.hypot(east, south) || 1);
    at.x += east * by;
    at.z += south * by;
  }
  return at;
}
const places = new Map();
/**
 * seed: of the world. source: as the content has it. spot: which one. since: the day on which it came.
 * free(x, z): is there room for it? Returns { x, z, turn, look }.
 */
export function washedUp(seed, { id, spots }, spot, since, free) {
  const { off, from, zones } = LANES[id];
  const [a, b] = zones[spot % spots];
  const room = Math.floor((b - a) / STEP);
  const place = (n) => {
    // Whatever comes because there are more hands lies a little further along.
    const way = a + (n % room) * STEP + from + Math.floor(spot / spots) * 0.75;
    const key = `${id} ${way}`;
    if (!places.has(key)) places.set(key, beachPlace(way, off));
    return places.get(key);
  };
  const roll = (...of) => rules.chance(rules.seedOf(seed, 'flotsam', id, spot, ...of));
  // Every step leads through the whole stretch, each time in another order. So it hardly ever comes back to the same place at once.
  const round = roll('round', Math.floor(since / room));
  const first =
    Math.floor(round() * room) +
    since *
      rules.pick(
        round,
        [1, 5, 7, 11].filter((step) => step === 1 || room % step),
      );
  const look = roll(since);
  let at = null;
  for (let n = 0; n < room && !at; n += 1) if (free(place(first + n).x, place(first + n).z)) at = place(first + n);
  return { ...(at ?? place(first)), turn: look() * Math.PI * 2, look: look() };
}
