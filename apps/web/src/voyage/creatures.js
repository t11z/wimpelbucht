/* Herrings and splashes. Metres; a herring swims towards +z. */
import * as THREE from 'three';
import { ball, Kit, plate, ring, sweep } from '../kit.js';

const SILVER = ['#E6F1FB', '#B9CCE4', 0.7];
const BLUE = ['#4F9FDC', '#3A7DB8', 0.6];
const FIN = ['#8FC6F5', '#6AA3D6', 0.3];
const WHITE = ['#FFFFFF', '#D9E2F2', 0.4];
const DARK = ['#2B2742', '#201C34', 0.9];

/** A herring, 34 centimetres long. flap() moves its tail. */
export function herring() {
  const group = new THREE.Group();
  const body = new Kit();
  body.add(
    sweep(
      [
        [0, 0, -0.1],
        [0, 0, -0.05],
        [0, 0, 0.02],
        [0, 0.002, 0.09],
        [0, 0.004, 0.15],
        [0, 0.002, 0.178],
      ],
      [0.026, 0.046, 0.06, 0.06, 0.042, 0.014],
      { rows: 34, seg: 26 },
    ),
    (x, y) => (y > 0.012 ? BLUE : SILVER),
    { s: [0.72, 1.1, 1] },
  );
  for (const s of [-1, 1]) {
    body.add(ball(0.0215, 0.0215, 0.0215, 16), WHITE, { p: [s * 0.03, 0.014, 0.118] });
    body.add(ball(0.0125, 0.0125, 0.0125, 12), DARK, { p: [s * 0.0425, 0.016, 0.126] });
    body.add(ball(0.004, 0.004, 0.004, 6), ['#FFFFFF', '#FFFFFF', 0, 0.8], { p: [s * 0.052, 0.022, 0.13] });
    body.add(plate('M0,0 L0.07,0.028 L0.052,-0.022 Z', 0.007, 0.002), FIN, {
      p: [s * 0.036, -0.012, 0.072],
      r: [0, s > 0 ? 118 : 62, s * -24],
    });
    // Three scales, as in a drawing.
    for (const [y, z] of [
      [0.004, 0.05],
      [-0.012, 0.02],
      [0.006, -0.008],
    ])
      body.add(ring(0.013, 0.0022, 10, 5, Math.PI), FIN, {
        p: [s * (0.0425 - Math.abs(z - 0.045) * 0.06), y, z],
        r: [0, s * 90, s * 90],
      });
  }
  body.add(plate('M-0.035,0 L0.012,-0.052 L0.04,-0.008 Z', 0.008, 0.002), FIN, { p: [0, 0.056, 0.01], r: [0, 90, 0] });
  // The mouth is a small, slightly offended O.
  body.add(ring(0.0085, 0.0045, 16, 8), ['#C9788F', '#A85C74'], { p: [0, 0.002, 0.184] });
  const tail = new THREE.Group();
  const fork = new Kit();
  fork.add(plate('M-0.01,-0.012 L-0.095,-0.075 L-0.066,0 L-0.095,0.075 L-0.01,0.012 Z', 0.009, 0.003), FIN, {
    r: [0, -90, 0],
  });
  tail.add(fork.mesh());
  tail.position.set(0, 0, -0.092);
  group.add(body.mesh(), tail);
  return {
    group,
    flap: (t, much = 1) => {
      tail.rotation.y = 0.5 * much * Math.sin(t * 17);
      group.rotation.z = 0.16 * much * Math.sin(t * 17 + 1);
    },
  };
}

/** Drops and rings where something falls into the water. at() starts one, move() plays them all. */
export function splashes(scene) {
  const FOAM = ['#FFFFFF', '#DDF3FB', 0.3, 0.2];
  const make = () => {
    const group = new THREE.Group();
    const kit = new Kit();
    kit.add(ring(0.5, 0.028, 40, 6), FOAM, { r: [90, 0, 0] });
    const hoop = kit.mesh();
    const drops = Array.from({ length: 9 }, (_, i) => {
      const drop = new Kit();
      drop.add(ball(0.05, 0.062, 0.05, 10), FOAM);
      const mesh = drop.mesh();
      const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.3;
      mesh.userData.way = [
        Math.sin(a) * (0.7 + (i % 3) * 0.25),
        2.3 + (i % 4) * 0.5,
        Math.cos(a) * (0.7 + (i % 3) * 0.25),
      ];
      group.add(mesh);
      return mesh;
    });
    group.add(hoop);
    group.traverse((o) => (o.castShadow = false));
    group.visible = false;
    scene.add(group);
    return { group, hoop, drops, from: -9, size: 1 };
  };
  const all = [make(), make(), make()];
  let next = 0;
  let clock = 0;
  return {
    /** y: how high the water is, in a hole in the ice for instance. */
    at(x, z, size = 1, y = 0) {
      const s = all[next++ % all.length];
      Object.assign(s, { from: clock, size });
      s.group.position.set(x, y + 0.05, z);
    },
    shift(dx, dz) {
      for (const { group } of all) {
        group.position.x += dx;
        group.position.z += dz;
      }
    },
    move(t) {
      clock = t;
      for (const { group, hoop, drops, from, size } of all) {
        const k = t - from;
        group.visible = k < 0.95;
        if (!group.visible) continue;
        group.scale.setScalar(size);
        hoop.scale.set(0.3 + k * 1.9, Math.max(0.01, 1 - k), 0.3 + k * 1.9);
        for (const drop of drops) {
          const [x, y, z] = drop.userData.way;
          drop.position.set(x * k, Math.max(-0.2, y * k - 4.6 * k * k), z * k);
          drop.scale.setScalar(Math.max(0.01, 1 - k * 0.8));
        }
      }
    },
  };
}
