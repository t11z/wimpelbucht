/*
 * A rope out of a pack, as something one sees: the rope itself, the gates that hold it, the bells that hang beside it, and
 * the wind that blows along it. Whoever rides hangs from it and swings. How it runs and how one swings is counted out
 * elsewhere, by the same numbers with which the pack was checked. It says the same about itself as a gutter does, so that
 * whoever rides or looks on does not have to know which of the two it is. See slide.js.
 */
import { gatesOf, nextTo, restOn, sideOf, wallsOf, wayOf } from '@wimpelbucht/packs/ride';
import * as THREE from 'three';
import { ball, Kit, limb, sweep, toon, turned, VEIL } from '../kit.js';
import { body } from './draw.js';
import { bellOf, boardOf, seatOf, swingBells } from './slide.js';

const TAU = Math.PI * 2;
/** Metres from one place of the rope to the next, and half its thickness. */
const [KNOT, THICK] = [0.8, 0.042];
/** Half the thickness of a leg, at the top and at the foot. */
const [SLIM, STOUT] = [0.13, 0.2];
/** Legs that reach far down are tied to each other: the first time so far below the beam, and then again and again. */
const [FREE, TIED] = [4.8, 4.4];
/** Where a leg in the sea begins. */
const SEABED = -1;
/** A bell is so much larger than on a gutter, because one comes from farther away, and hangs so high above the seat. */
const [LOUD, HANDS] = [2, 1.4];
/**
 * So many metres before a bell a string leaves the rope and runs out to it, with so many small round bells on it. In a bend
 * a bell on the right can well be in the left half of the picture, and the string says which side of the rope is meant.
 */
const [LEADS, ROUND] = [8.5, 9];
/** Threads of wind in every stretch of it, how long one of them is, and how many metres it gets along in a second. */
const [THREADS, LONG, BLOWS] = [6, 1.9, 11];
/** Whoever rides has the camera right behind them, and it looks along the rope. So that stays as thin as it is out there. */
const LINE = toon({ thin: THICK });
/** The wind is only made of light. */
const AIRY = toon({ transparent: true });

/** One thread of wind: thin at both ends, with a curl. */
function thread(tone, n) {
  const curl = 0.06 + 0.05 * (n % 3);
  const points = Array.from({ length: 9 }, (_, k) => {
    const t = k / 8;
    const wave = Math.sin(t * TAU * 1.2 + n) * curl;
    return [wave, Math.cos(t * TAU + n * 2) * curl * 0.7, (t - 0.5) * LONG];
  });
  const kit = new Kit();
  kit.add(sweep(points, [0.004, 0.016, 0.024, 0.016, 0.004], { seg: 5, rows: 20 }), tone);
  const mesh = kit.mesh([0, 0, 0], AIRY);
  mesh.castShadow = false;
  return mesh;
}

/** one, tone, level: as for a gutter. */
export function ropeOf(one, tone, level) {
  const course = wayOf(one);
  const { long } = course;
  const { made, gate, hang } = one;
  const reach = sideOf(one);
  const group = new THREE.Group();
  const kit = new Kit();

  /* ---------------------------------------------------------------- the rope, and what holds it */

  const many = Math.ceil(long / KNOT);
  const line = Array.from({ length: many + 1 }, (_, n) => {
    const { x, y, z } = course.at((n * long) / many);
    return [x, y, z];
  });
  const rope = new Kit();
  rope.add(sweep([one.ties[0], ...line, one.ties[1]], THICK, { seg: 6, rows: many + 2 }), tone(made.rope));
  group.add(rope.mesh([0, 0, 0], LINE));

  for (const { at, turn, legs } of gatesOf(one, level)) {
    const head = body({ ...one, ...one.things[gate.head] }, { climate: one.climate }).group;
    head.position.set(...at);
    // Whoever comes sees its front.
    head.rotation.y = turn + Math.PI;
    group.add(head);
    const down = legs.map(({ top, foot }) => ({ top, foot: [foot[0], foot[1] < 0 ? SEABED : foot[1] - 0.1, foot[2]] }));
    for (const { top, foot } of down) {
      kit.add(limb(foot, top, STOUT, SLIM, 9), tone(made.leg));
      const wet = foot[1] <= SEABED;
      // It is wedged in between stones. Out at sea one sees that from the boat.
      kit.add(
        turned(
          [
            [0.62, wet ? 0.86 : -0.04],
            [0.56, wet ? 1.02 : 0.12],
            [0.34, wet ? 1.18 : 0.24],
            [0.14, wet ? 1.24 : 0.28],
          ],
          9,
        ),
        tone(made.arm),
        { p: foot },
      );
    }
    const [a, b] = down;
    const low = Math.max(a.foot[1], b.foot[1]);
    const on = ({ top, foot }, y) => {
      const k = (y - foot[1]) / (top[1] - foot[1]);
      return top.map((v, n) => foot[n] + (v - foot[n]) * k);
    };
    for (let y = at[1] - FREE; y > low + 1.4; y -= TIED)
      kit.add(limb(on(a, y), on(b, y), SLIM * 0.72, SLIM * 0.72, 8), tone(made.leg));
  }

  /* ---------------------------------------------------------------- its bells */

  const bells = one.bells.map(({ at, side }) => {
    const lie = course.at(at);
    /** So many metres to the right of the rope, and above it. */
    const beside = (right, above) => [
      lie.x - Math.cos(lie.turn) * right,
      lie.y + above,
      lie.z + Math.sin(lie.turn) * right,
    ];
    const right = side * reach;
    const way = Math.sign(right) || 1;
    const out = right + way * 0.2;
    const down = Math.sqrt(hang * hang - right * right) - HANDS;
    kit.add(limb(beside(-way * 0.75, 0.05), beside(out + way * 0.1, 0.05), 0.055, 0.045, 8), tone(made.arm));
    // What it weighs has something against it on the other side.
    kit.add(ball(0.12, 0.15, 0.12, 10), tone(made.leg), { p: beside(-way * 0.75, -0.04) });
    kit.add(limb(beside(out, 0.05), beside(out, -down), 0.02, 0.02, 5), tone(made.rope));
    const leads = Array.from({ length: ROUND + 1 }, (_, n) => {
      const k = n / ROUND;
      const { x, y, z, turn } = course.at(at - LEADS * (1 - k));
      const aside = out * k ** 1.4;
      return [x - Math.cos(turn) * aside, y + 0.05 - 0.9 * k * (1 - k), z + Math.sin(turn) * aside];
    });
    kit.add(sweep(leads, 0.013, { seg: 5, rows: 24 }), tone(made.rope));
    // The nearer to the bell, the larger they are.
    for (const [n, p] of leads.slice(1, -1).entries()) {
      const r = 0.055 + 0.007 * n;
      kit.add(ball(r, r, r, 9), tone(made.bell), { p: [p[0], p[1] - r, p[2]] });
    }
    const hung = bellOf(tone(made.bell), LOUD, 26);
    hung.holder.position.set(...beside(out, -down));
    hung.holder.rotation.y = lie.turn;
    group.add(hung.holder);
    return hung;
  });

  /* ---------------------------------------------------------------- the wind */

  const winds = one.gusts.flatMap(({ from, to, side }) =>
    Array.from({ length: THREADS }, (_, n) => {
      const mesh = thread(tone(made.gust), n);
      mesh.rotation.order = 'YXZ';
      group.add(mesh);
      const angle = (n / THREADS) * TAU;
      return {
        mesh,
        from: from - LONG,
        far: to - from + LONG * 2,
        /** Where it begins, so that they do not all come at once. */
        at: (n * 0.61803) % 1,
        right: side * reach + Math.cos(angle) * 0.42,
        above: 0.75 + Math.sin(angle) * 0.55,
      };
    }),
  );
  let blown = 0;
  function blow(dt) {
    blown += dt * BLOWS;
    for (const { mesh, from, far, at, right, above } of winds) {
      const k = (blown / far + at) % 1;
      const s = from + k * far;
      const { x, y, z } = nextTo(one, course, s, right, above);
      const { turn, rise } = course.at(s);
      mesh.position.set(x, y, z);
      mesh.rotation.set(-Math.asin(rise), turn, 0);
      // It comes out of nowhere and goes back there.
      mesh.scale.setScalar(Math.max(0.001, Math.min(1, 4 * k, 4 * (1 - k))));
    }
  }
  blow(0);

  group.add(kit.mesh([0, 0, 0], VEIL));

  /* ---------------------------------------------------------------- what one sits on */

  const seat = seatOf(one);
  group.add(seat.group);
  /** It waits at the end for whoever wants to go down next. */
  const still = (far) => restOn(one, course, { far, right: 0, speed: 0, aside: 0, nod: 0 });
  const rest = () => seat.put(still(long));
  rest();
  /** Another one hangs where one gets in. It is the one in which somebody goes down. */
  const next = seatOf(one);
  next.put(still(0));
  group.add(next.group);

  return {
    group,
    one,
    course,
    walls: wallsOf(one, course, level),
    seat: { ...seat, rest },
    another() {
      const more = seatOf(one);
      group.add(more.group);
      return { ...more, leave: () => more.group.removeFromParent() };
    },
    /** on: somebody goes down here. A gate that comes between them and the camera turns to glass, as everything does. */
    solid(on) {
      next.group.visible = !on;
    },
    ring(n) {
      bells[n].rung = 0;
    },
    write: boardOf(group, one, level),
    move(dt, wind = 1) {
      swingBells(bells, dt, wind);
      blow(dt);
    },
  };
}
