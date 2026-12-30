/*
 * A slide out of a pack, as something one sees: a gutter along its line, posts that carry it down to the ground or into
 * the sea, blank ice on its floor, bells that hang over it, and the board with the best times. How the line runs and how
 * one rides along it is counted out elsewhere, by the same numbers with which the pack was checked. Everything in here is
 * counted from the middle of the island, like the island itself.
 */
import { beside, bowl, restOn, rimAt, sideOf, wallsOf, wayOf } from '@wimpelbucht/packs/ride';
import * as THREE from 'three';
import { SITS } from '../game/walk.js';
import { ball, grid, Kit, sweep, toon, turned, VEIL } from '../kit.js';
import { body } from './draw.js';
import { pinned, records } from './papers.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Metres between two rows of its floor, the length of one piece of its rims, and from one line across it to the next. */
const [ROW, PIECE, ACROSS] = [0.5, 0.9, 2.4];
/** Outside a bend with a radius below this the rims have other tones. */
const SHARP = 10.5;
/** So long it takes until the floor ends in a round tip. */
const TIP = 1.3;
/** Where a post in the sea begins. */
const SEABED = -1;
/** So high above the floor a bell hangs, and how far above it the arm runs that holds it. */
const [HANGS, ARM] = [1.5, 0.12];
/** How long the arrows on blank ice are, and from one to the next. */
const [ARROW, NEXT] = [0.34, 1.15];

/** What never turns to glass, however near the camera is. */
export const SOLID = toon({});
/** How large a pennant is on what one sits on. At a mast it is 1. */
const CLOTH = 0.32;

/** What one sits on, as something that lies on the ice. It carries the pennant of whoever rides on it. */
export function seatOf(one) {
  const { thing, flag } = one.seat;
  const { group } = body({ ...one, ...one.things[thing] }, { climate: one.climate });
  group.rotation.order = 'YXZ';
  let cloth = null;
  return {
    group,
    /** Lies there like this, as restOn() says it. */
    put({ x, y, z, turn, tilt, roll }) {
      group.position.set(x, y, z);
      group.rotation.set(tilt, turn, roll);
    },
    /** pennant: a new one, or null to take off the old one. */
    wear(pennant) {
      cloth?.removeFromParent();
      cloth = flag ? pennant : null;
      if (!cloth) return;
      // Whoever comes behind reads it.
      cloth.position.set(...flag);
      cloth.rotation.set(0, Math.PI, 0);
      cloth.scale.setScalar(CLOTH);
      group.add(cloth);
    },
    move: (t, wind) => cloth?.userData.flutter(t, wind),
  };
}

/**
 * Somebody sits on it, wherever it lies, and is turned with it. rest: how it lies, as restOn() says it. at: the same place
 * in the world. moves(): what else they do meanwhile.
 */
export function seated(actor, { seat: { high } }, { turn, tilt, roll }, { x, y, z }, moves) {
  const { root } = actor.figure;
  root.rotation.set(tilt, turn, roll);
  const up = V(0, high - SITS, 0).applyEuler(root.rotation);
  actor.at.set(x + up.x, y + up.y, z + up.z);
  actor.turn = turn;
  moves();
  root.rotation.set(tilt, turn, roll);
}

/** Something to hit on the way. It hangs from where it is put, and rings once it has been hit. */
export function bellOf(tone, size = 1, fine = 16) {
  const kit = new Kit();
  kit.add(
    turned(
      [
        [0.17, -0.34],
        [0.185, -0.31],
        [0.14, -0.23],
        [0.115, -0.1],
        [0.07, -0.03],
        [0, -0.01],
      ],
      fine,
    ),
    tone,
  );
  kit.add(ball(0.05, 0.05, 0.05, 9), tone, { p: [0, -0.36, 0] });
  const mesh = kit.mesh([0, 0, 0], VEIL);
  mesh.scale.setScalar(size);
  const holder = new THREE.Group();
  holder.rotation.order = 'YXZ';
  holder.add(mesh);
  return { holder, rung: 99 };
}
/** What all of them do, by turns: they swing in the wind, and much more after somebody has hit them. */
export function swingBells(bells, dt, wind) {
  for (const [n, one] of bells.entries()) {
    one.rung += dt;
    const { rung, holder } = one;
    holder.children[0].rotation.x =
      (rung < 4 ? -1.15 * Math.exp(-1.5 * rung) * Math.cos(rung * 8.5) : 0) +
      0.05 * wind * Math.sin(rung * 1.7 + n * 1.3);
  }
}
/** The board with the best times. What comes back writes on it: { name, time, own } line by line. */
export function boardOf(group, { board }, level) {
  const { title, at, ...sheet } = board.sheet;
  const write = pinned(group, { at: [at[0], level(at[0], at[2]) + at[1], at[2]], ...sheet }, records);
  return (lines) => write({ title: title.de, lines });
}

/**
 * one: what the pack says about it, and the climate of its island. tone(name): one of its tones. level(x, z): how high the
 * ground is there, and that is below the water out at sea.
 */
export function slideOf(one, tone, level) {
  const course = wayOf(one);
  const { long } = course;
  const half = one.wide / 2;
  const reach = sideOf(one);
  const { floor, gloss, rims, bends, below, post, bell: gold, arm } = one.made;
  const group = new THREE.Group();
  const kit = new Kit();
  /** What the bells hang from. */
  const arms = new Kit();

  /** A place on it: so many metres along, to the right of the middle, and above its floor. */
  const on = (s, right, above) => {
    const { x, y, z } = beside(course.at(s), right, above);
    return V(x, y, z);
  };
  const tip = (s) => Math.sqrt(Math.max(0, 1 - Math.max(0, (s - long + TIP) / TIP) ** 2));
  /** On its floor, as it is formed there. */
  const lies = (s, right, above = 0) => on(s, right, bowl(one, right, rimAt(one, course, s)) + above);

  /* ---------------------------------------------------------------- the gutter */

  kit.add(
    grid(
      (u, v) => {
        const s = v * long;
        return lies(s, (u - 0.5) * one.wide * tip(s));
      },
      10,
      Math.ceil(long / ROW),
      { exact: true },
    ),
    tone(floor),
  );
  const solid = long - TIP;
  kit.add(
    grid(
      (u, v) => on(v * solid, (u - 0.5) * (one.wide + 0.44), -one.thick - 0.1 * Math.sin(u * Math.PI)),
      4,
      Math.ceil(solid / 1.5),
      { exact: true, inside: true },
    ),
    tone(below),
  );
  const count = Math.ceil(solid / PIECE);
  for (let n = 0; n < count; n += 1) {
    const [a, b] = [(n * solid) / count, ((n + 1) * solid) / count];
    const share = rimAt(one, course, (a + b) / 2);
    const { bend } = course.at((a + b) / 2);
    const { rim, thick } = one;
    for (const side of [-1, 1]) {
      const outside = Math.abs(bend) > 1 / SHARP && Math.sign(bend) === side;
      const list = outside ? bends : rims;
      /** From the inner edge over the top and down on the outside. */
      const line = (s) => {
        const k = rimAt(one, course, s);
        return [
          [half, bowl(one, half, k)],
          [half + 0.04, rim * k],
          [half + 0.13, (rim + 0.05) * k],
          [half + 0.23, rim * k],
          [half + 0.27, (rim - 0.12) * k],
          [half + 0.22, -thick],
        ];
      };
      kit.add(
        grid(
          (u, v) => {
            const s = a + (b - a) * v;
            const points = line(s);
            const at = (side > 0 ? u : 1 - u) * (points.length - 1);
            const i = Math.min(points.length - 2, Math.floor(at));
            const [p, q] = [points[i], points[i + 1]];
            return on(s, side * (p[0] + (q[0] - p[0]) * (at - i)), p[1] + (q[1] - p[1]) * (at - i));
          },
          share < 0.02 ? 2 : 5,
          2,
          { exact: true },
        ),
        tone(list[n % list.length]),
      );
    }
  }
  /** Something flat on its floor. at(u, v): metres along, and to the right. */
  const paint = (name, columns, rows, at, above = 0.012) =>
    kit.add(
      grid((u, v) => lies(...at(u, v), above), columns, rows, { exact: true }),
      tone(name),
    );
  for (let s = 1.6; s < long - TIP; s += ACROSS)
    paint(gloss, 6, 1, (u, v) => [s + v * 0.06, (u - 0.5) * one.wide * 0.7], 0.007);
  for (const { from, to, side } of one.gloss)
    for (let s = from; s + ARROW * 2 <= to; s += NEXT)
      paint(gloss, 2, 1, (u, v) => [
        s + ARROW * (1 - Math.abs(2 * u - 1)) + v * ARROW,
        side * reach + (u - 0.5) * 0.62,
      ]);
  // The line: two rows of squares.
  const line = long - one.line;
  for (const row of [0, 1])
    for (let n = 0; n < 8; n += 1)
      paint(bends[(n + row) % bends.length], 1, 1, (u, v) => [
        line + (row + v) * 0.22,
        ((n + u) / 8 - 0.5) * one.wide * 0.94,
      ]);

  /* ---------------------------------------------------------------- what carries it */

  for (const at of one.posts) {
    const { x, y, z } = course.at(at);
    const top = y - one.thick - 0.02;
    const ground = level(x, z);
    const foot = ground < 0 ? SEABED : ground - 0.06;
    const high = top - foot;
    if (high < 0.15) continue;
    const spot = { p: [x, foot, z], r: [0, at * 0.7, 0] };
    kit.add(
      turned(
        [
          [0.36, 0],
          [0.24, high * 0.3],
          [0.2, high * 0.6],
          [0.3, high - Math.min(0.6, high * 0.3)],
          [half * 0.86, high],
        ],
        9,
      ),
      tone(post),
      spot,
    );
    // It stands on a lump of what the rims are made of. In the sea one sees that from the boat.
    const lump = ground < 0 ? -SEABED + 0.02 : 0;
    kit.add(
      turned(
        [
          [0.84, lump - 0.12],
          [0.78, lump + 0.06],
          [0.5, lump + 0.22],
          [0.2, lump + 0.3],
        ],
        11,
      ),
      tone(rims[0]),
      spot,
    );
  }

  /* ---------------------------------------------------------------- its bells */

  const bells = one.bells.map(({ at, side }) => {
    const beam = side === 0 ? 1 : Math.sign(side);
    const post = beam * (half + 0.13);
    const right = side * reach;
    const up = HANGS + ARM;
    arms.add(
      sweep(
        [
          on(at, post, one.rim * 0.8),
          on(at, post, up * 0.6),
          on(at, post - beam * 0.02, up - 0.1),
          on(at, post - beam * 0.12, up + 0.02),
          on(at, right, up),
        ],
        [0.05, 0.042, 0.036, 0.034, 0.028],
        { seg: 8, rows: 14 },
      ),
      tone(arm),
    );
    // Where it hangs one sees on the floor as well.
    kit.add(
      grid(
        (u, v) => {
          const [r, a] = [0.2 + 0.09 * v, u * Math.PI * 2];
          return lies(at + Math.cos(a) * r, right + Math.sin(a) * r, 0.014);
        },
        18,
        1,
        { exact: true },
      ),
      tone(gold),
    );
    const hung = bellOf(tone(gold));
    hung.holder.position.copy(on(at, right, up));
    hung.holder.rotation.y = course.at(at).turn;
    group.add(hung.holder);
    return hung;
  });
  const gutter = kit.mesh([0, 0, 0], VEIL);
  group.add(gutter);
  if (one.bells.length) group.add(arms.mesh([0, 0, 0], VEIL));

  /* ---------------------------------------------------------------- what one sits on */

  const seat = seatOf(one);
  group.add(seat.group);
  /** It waits at the end for whoever wants to go down next. */
  const rest = () => seat.put(restOn(one, course, { far: long, right: 0, speed: 0, aside: 0, nod: 0 }));
  rest();

  return {
    group,
    one,
    course,
    /** Where one bumps into it: x, z and a radius. */
    walls: wallsOf(one, course, level),
    seat: { ...seat, rest },
    /** One more to sit on, for somebody else who rides here. */
    another() {
      const more = seatOf(one);
      group.add(more.group);
      return { ...more, leave: () => more.group.removeFromParent() };
    },
    /**
     * Whoever rides has the camera right behind them, and the way they have come lies in between. It stays there. When
     * one walks about, it turns to glass like everything else that is in between.
     */
    solid(on) {
      gutter.material = on ? SOLID : VEIL;
    },
    /** One of its bells: something has just hit it. */
    ring(n) {
      bells[n].rung = 0;
    },
    /** lines: whose time is written there. */
    write: boardOf(group, one, level),
    move: (dt, wind = 1) => swingBells(bells, dt, wind),
  };
}
