/*
 * How the residents sleep. Whoever has a bed lies in it. Bolle has left his to the dough and dozes on the
 * sofa, Fluffi floats in her tub, Pixel just switches off, and whoever has none of all this sits on a cushion.
 * What they sleep on comes from the plan of their house, so a house from a content pack needs nothing else.
 */
import * as THREE from 'three';
import { SINKS } from '../actors.js';
import { snore } from '../bay.js';
import { UNIT } from '../figures/figures.js';
import { H } from '../house/shape.js';
import { TONES as DYES, placeOf } from '../house/things.js';
import { ball, Kit, VEIL } from '../kit.js';
import { CUSHION, cushion } from './hearth.js';
import { TONES } from './sites.js';

/** What everybody looks for in their house. Whoever is not named here takes a bed or a sofa. */
const ON = { bolle: ['sofa'], fluffi: ['wanne'], theo: [], pixel: [] };
const QUARTER = Math.PI / 2;
const met = new THREE.Vector3();

/** How high the neck of a figure is as long as it stands. */
function neckOf({ root, head }) {
  root.updateWorldMatrix(true, true);
  return head.getWorldPosition(met).y - root.position.y;
}

/** How far the body of a figure reaches to the front and to the back. What hangs loose on it gives way. */
function bodyOf({ trunk, head, armL, armR, back, loose = [] }) {
  const box = new THREE.Box3();
  const part = new THREE.Box3();
  // The child wears its body one layer deeper than the residents do. A satchel does not count.
  const look = (node, from) => {
    if (node.geometry) box.union(part.setFromBufferAttribute(node.geometry.attributes.position).translate(from));
    for (const next of node.children)
      if (![head, armL, armR, back, ...loose].includes(next)) look(next, from.clone().add(next.position));
  };
  look({ children: trunk.children }, new THREE.Vector3());
  return { front: Math.min(0.36, box.max.z * UNIT), back: Math.min(0.32, -box.min.z * UNIT) };
}

/** What each piece of furniture makes of a sleeper: where the figure is in the frame of the piece, and how. */
const LIES = {
  bett(actor, thing) {
    const [, tone] = DYES[thing.tone] ?? DYES.petrol;
    const { front, back } = bodyOf(actor.figure);
    const y = 0.6 + back * 0.85;
    // The blanket has somebody under it.
    const hill = new Kit()
      .add(ball(0.49, y + front - 0.53, 0.7, 28), tone)
      .add(ball(0.2, 0.2, 0.24, 18), tone, { p: [0.1, 0.02, 0.56] })
      .mesh([0, 0, 0], VEIL);
    hill.position.set(0, 0.6, 0.16);
    return { x: 0, y, z: neckOf(actor.figure) - 0.46, turn: 0, lie: 1, hill, letters: [0, 1, -0.7] };
  },
  sofa: () => ({ x: 0.06, y: 0.56, z: 0.17, turn: 0, seat: 1, doze: 1, letters: [0, 1.5, 0.1] }),
  wanne: (actor) => ({
    x: -0.2,
    y: 0.79 - neckOf(actor.figure) + (actor.figure.sinks ?? SINKS) * UNIT,
    z: 0,
    turn: QUARTER,
    seat: 1,
    doze: 0.5,
    letters: [-0.26, 1.2, 0],
  }),
};

/** How a figure lies in a bed that somebody else may see it in: { x, y, z, hill } in the frame of the bed. hill: the blanket with somebody under it. */
export const inBed = (actor, thing) => LIES.bett(actor, thing);

/** place: { x, y, z, face } on the ground floor, for whoever has nothing to lie on. */
export function asleep({ who, actor, home, place }) {
  const thing = (ON[who] ?? ['bett', 'sofa'])
    .map((what) => home.plan.things.find((one) => one.what === what))
    .find(Boolean);
  const frame = new THREE.Group();
  const lot = home.lot.turn ?? 0;
  let how;
  if (thing) {
    const [x, z] = placeOf(thing);
    frame.position.set(x, thing.j * H, z);
    frame.rotation.y = (thing.turn ?? 0) * QUARTER;
    how = LIES[thing.what](actor, thing);
  } else {
    frame.position.copy(home.group.worldToLocal(met.set(place.x, place.y, place.z)));
    frame.rotation.y = place.face - lot;
    const stands = who === 'pixel';
    how = {
      x: 0,
      y: stands ? 0 : CUSHION,
      z: 0,
      turn: 0,
      seat: stands ? 0 : 1,
      doze: stands ? 0.6 : 1,
      letters: [0, stands ? 1.25 : 1.1, 0],
    };
    if (!stands) how.hill = cushion(new Kit(), TONES[who]).mesh([0, 0, 0], VEIL);
  }
  home.group.add(frame);
  frame.updateWorldMatrix(true, false);
  const { hill } = how;
  const breathes = Boolean(thing) && Boolean(hill);
  if (hill) frame.add(hill);
  const zzz = snore(new THREE.Vector3());
  zzz.group.position.set(...how.letters);
  zzz.group.scale.setScalar(0.27);
  frame.add(zzz.group);

  const turn = lot + frame.rotation.y + how.turn;
  const at = frame.localToWorld(new THREE.Vector3(how.x, how.y, how.z));
  Object.assign(actor, { lie: how.lie ?? 0, seat: how.seat ?? 0, doze: how.doze ?? 0 });
  actor.place(at.x, at.y, at.z, turn);
  const middle = thing ? frame.getWorldPosition(new THREE.Vector3()) : at;
  return {
    level: thing?.j ?? 0,
    x: middle.x,
    z: middle.z,
    face: turn,
    asleep: true,
    /** yaw: from where one looks, so that the letters can be read. */
    move(t, yaw, seen) {
      frame.visible = seen;
      zzz.move(t, 1, yaw - lot - frame.rotation.y);
      if (breathes) hill.scale.y = 1 + 0.055 * Math.sin((t / 4.2) * Math.PI * 2);
    },
    end() {
      frame.removeFromParent();
      hill?.geometry.dispose();
      Object.assign(actor, { lie: 0, seat: 0, doze: 0 });
      actor.figure.root.rotation.x = 0;
      actor.feel('neutral');
    },
  };
}
