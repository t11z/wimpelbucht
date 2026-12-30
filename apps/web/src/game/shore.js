/* The bay as one lives in it: the same beach, bakery and lighthouse as before, with room for everybody's house. */
import * as THREE from 'three';
import * as bay from '../bay.js';
import { content } from '../content.js';
import { Kit, limb, OPEN, plate, SHARED, slab, sweep, turned, VEIL, world } from '../kit.js';
import { BENCH, drape, gardenAt, ground, HOMES, heaven, heightAt, ISLAND, PLACES, PLOTS, sea, YARDS } from '../land.js';
import { fronts, vacancies } from './fronts.js';
import { Gallery, STUDIO } from './gallery.js';
import { greenery } from './greenery.js';
import { stall } from './stall.js';

const [CANVAS, STRIPE, POLE, ROPE, SHEET, BLANKET, STONE, WOOD, CUT, RINGS, FIRE, PAPER, INK] = [
  ['#E98A3A', '#C96F25'],
  ['#FFF3DC', '#E3CFA6'],
  ['#A56B42', '#7E4C2A'],
  ['#F4E6C8', '#D8C296'],
  ['#7A5638', '#5C3D24'],
  ['#5DBB78', '#3D9467'],
  ['#A9ADD0', '#868AB8'],
  ['#8A5633', '#64391C'],
  ['#EBD6B8', '#CDB592'],
  ['#CDA878', '#AE8A5C'],
  ['#FFB52E', '#F08A24', 0, 1],
  ['#FFF8EC', '#E4D9C4'],
  ['#4A4870', '#35335A'],
];
/** Where Flora sleeps for the time being: a tent, a rolled blanket, and a place for a small fire. */
function tent() {
  const kit = new Kit();
  const [wide, high, long] = [1.3, 1.85, 2.7];
  const slope = Math.hypot(wide, high);
  const tilt = (Math.atan2(high, wide) * 180) / Math.PI;
  for (const side of [-1, 1])
    for (let n = 0; n < 5; n += 1)
      kit.add(slab(slope + 0.08, 0.045, long / 5, 0.01, 0.008, 1), n % 2 ? STRIPE : CANVAS, {
        p: [side * (wide / 2), high / 2 + 0.03, (n - 2) * (long / 5)],
        r: [0, 0, -side * tilt],
      });
  for (const z of [-long / 2 + 0.1, long / 2 - 0.1])
    for (const side of [-1, 1])
      kit.add(limb([side * (wide + 0.03), -0.05, z], [-side * 0.12, high + 0.2, z], 0.045, 0.04, 8), POLE);
  kit.add(limb([0, high + 0.03, -long / 2 - 0.1], [0, high + 0.03, long / 2 + 0.1], 0.045, 0.045, 8), POLE);
  // The back is closed, at the front two flaps are tied to the sides.
  kit.add(plate(`M${-wide + 0.1},0.02 L${wide - 0.1},0.02 L0,${-high + 0.12} Z`, 0.03, 0.004), STRIPE, {
    p: [0, 0, -long / 2 + 0.05],
  });
  for (const side of [-1, 1])
    kit.add(plate(`M0,${-high + 0.12} L${side * (wide - 0.1)},0 L${side * (wide - 0.52)},0 Z`, 0.03, 0.004), CANVAS, {
      p: [0, 0.02, long / 2 - 0.04],
      r: [0, side * -7, 0],
    });
  for (const z of [-1, 1]) {
    kit.add(limb([0, high + 0.1, (z * long) / 2], [0, 0, z * (long / 2 + 1.05)], 0.014, 0.014, 5), ROPE);
    kit.add(limb([0, -0.1, z * (long / 2 + 1.12)], [0, 0.2, z * (long / 2 + 1)], 0.03, 0.025, 6), POLE);
  }
  kit.add(slab(wide * 1.7, 0.05, long - 0.3, 0.02, 0.01, 2), SHEET, { p: [0, 0.03, 0] });
  kit.add(slab(0.8, 0.12, 1.7, 0.05, 0.03, 3), BLANKET, { p: [-0.2, 0.1, -0.2] });
  kit.add(
    sweep(
      [
        [-0.6, 0.27, 0.86],
        [0.2, 0.27, 0.86],
      ],
      0.17,
      { rows: 2, seg: 14, caps: true },
    ),
    ['#FFD24A', '#E5AE28'],
  );
  const fire = [1.9, 0, 2.5];
  for (let i = 0; i < 8; i += 1)
    kit.add(
      turned(
        [
          [0.001, 0],
          [0.13, 0.03],
          [0.11, 0.13],
          [0.001, 0.17],
        ],
        8,
      ),
      STONE,
      { p: [fire[0] + 0.46 * Math.sin(i * 0.785), 0, fire[2] + 0.46 * Math.cos(i * 0.785)], r: [0, i * 47, 0] },
    );
  for (const a of [0, 60, 120])
    kit.add(limb([-0.34, 0.06, 0], [0.34, 0.13, 0], 0.055, 0.045, 7), WOOD, { p: fire, r: [0, a, 0] });
  // A log to sit on, sawn off at both ends. It is drawn standing up and then laid down.
  const [lies, tall] = [{ p: [0.9, 0.162, 3.3], r: [0, -28.6, -90] }, 1.26];
  const bark = [
    [0.146, 0],
    [0.17, 0.03],
    [0.164, 0.4],
    [0.174, 0.84],
    [0.166, tall - 0.03],
    [0.142, tall],
  ];
  kit.add(turned(bark, 12), WOOD, lies);
  for (const [r, y] of [bark[0], bark.at(-1)])
    for (const [out, within, tone] of [
      [r, 0.1, CUT],
      [0.1, 0.084, RINGS],
      [0.084, 0.044, CUT],
      [0.044, 0.028, RINGS],
      [0.028, 0, CUT],
    ]) {
      const [from, to] = y ? [out, within] : [within, out];
      kit.add(
        turned(
          [
            [from, y],
            [to, y],
          ],
          12,
        ),
        tone,
        lies,
      );
    }
  const flame = new Kit();
  flame.add(
    turned(
      [
        [0.001, 0],
        [0.13, 0.05],
        [0.15, 0.16],
        [0.06, 0.36],
        [0.001, 0.46],
      ],
      10,
    ),
    FIRE,
    { p: [fire[0], 0.08, fire[2]] },
  );
  // Whoever moves out leaves a note between the poles.
  const note = new Kit();
  const [low, near] = [1.18, long / 2 - 0.02];
  note.add(slab(0.56, 0.4, 0.014, 0.02, 0.005, 2), PAPER, { p: [0, low, near] });
  for (const [n, wide] of [0.4, 0.34, 0.38, 0.2].entries())
    note.add(slab(wide, 0.024, 0.006, 0.01, 0.002, 2), INK, {
      p: [(wide - 0.4) / 2, low + 0.11 - n * 0.074, near + 0.01],
    });
  for (const s of [-1, 1]) note.add(limb([s * 0.2, low + 0.19, near], [s * 0.05, high, near], 0.009, 0.009, 5), ROPE);
  const { x, z, turn } = PLACES.tent;
  const group = new THREE.Group();
  const [mesh, burning, hung] = [kit, flame, note].map((one) => one.mesh([0, 0, 0], VEIL));
  for (const one of [mesh, burning]) drape(one.geometry, PLACES.tent);
  group.add(mesh, burning, hung);
  group.position.set(x, heightAt(x, z), z);
  group.rotation.y = turn;
  const at = (u, v) => ({
    x: x + u * Math.cos(turn) + v * Math.sin(turn),
    z: z - u * Math.sin(turn) + v * Math.cos(turn),
  });
  return {
    group,
    /** Nobody lives there any more: the fire is out, and a note says where they are. */
    leave(gone) {
      burning.visible = !gone;
      hung.visible = gone;
    },
    solid: {
      boxes: [{ place: PLACES.tent, x: 0, z: 0, w: wide, d: long / 2, high: heightAt(x, z) + high }],
      circles: [
        { ...at(fire[0], fire[2]), r: 0.6 },
        { ...at(1.45, 3.6), r: 0.6 },
      ],
    },
  };
}
/** A bench made of what the sea has brought: a thick plank to sit on, two thin ones to lean against. */
function bench() {
  const kit = new Kit();
  const [SEAT, SLAT, LEG] = [
    ['#DDA56A', '#C08450'],
    ['#C98A52', '#A56B42'],
    ['#A56B42', '#7E4C2A'],
  ];
  for (const x of [-0.62, 0.62]) {
    kit
      .add(limb([x, -0.2, 0.17], [x, 0.44, 0.14], 0.065, 0.055, 9), LEG)
      .add(limb([x, -0.2, -0.24], [x, 1.02, -0.36], 0.06, 0.045, 9), LEG);
    kit.add(limb([x, 0.4, -0.27], [x, 0.4, 0.2], 0.045, 0.045, 7), LEG);
  }
  kit
    .add(slab(1.66, 0.085, 0.27, 0.03, 0.02, 3), SEAT, { p: [0, 0.48, 0.1], r: [0, 0.6, 0] })
    .add(slab(1.6, 0.08, 0.22, 0.03, 0.02, 3), SLAT, { p: [0.03, 0.478, -0.165], r: [0, -0.8, 0] });
  kit
    .add(slab(1.62, 0.17, 0.055, 0.03, 0.018, 3), SEAT, { p: [-0.02, 0.72, -0.285], r: [-8, 0, 0.8] })
    .add(slab(1.56, 0.16, 0.055, 0.03, 0.018, 3), SLAT, { p: [0.02, 0.94, -0.315], r: [-8, 0, -1] });
  const group = new THREE.Group();
  group.add(kit.mesh([0, 0, 0], VEIL));
  group.position.set(BENCH.x, heightAt(BENCH.x, BENCH.z), BENCH.z);
  group.rotation.y = BENCH.face;
  return group;
}
/** Where the way from the harbour meets the one that leads over the green. */
const CROSSING = { x: 31.6, z: 13.4 };
/** Where nothing may grow. */
export const CLEAR = [
  { ...PLACES.oven, r: 5.6 },
  { ...PLACES.stall, r: 2.7 },
  { ...PLACES.gate, r: 1 },
  { ...PLACES.tower, r: 4 },
  { ...PLACES.board, r: 2 },
  { ...PLACES.charts, r: 1.9 },
  { ...PLACES.sign, r: 1 },
  { ...CROSSING, r: 1 },
  { ...PLACES.tent, r: 4 },
  { ...PLACES.deck, r: 3.8 },
  { ...PLACES.lime, r: 2.4 },
  ...PLOTS.map(({ x, z, r }) => ({ x, z, r: r + 1 })),
  ...YARDS.map(({ x, z }) => ({ x, z, r: 7.4 })),
  ...YARDS.map(gardenAt).flatMap(({ x, z }) => [-3.4, 0, 3.4].map((off) => ({ x: x + off, z, r: 2.9 }))),
  ...Object.values(HOMES).map(({ x, z, r }) => ({ x, z, r: r + 0.6 })),
  // The gallery, and the sand in front of it.
  ...[-5, -2.5, 0, 2.5, 5, 7.5, 10].map((off) => ({
    x: STUDIO.x + off,
    z: STUDIO.z + 0.6 - Math.max(0, off) * 0.13,
    r: 1.7,
  })),
];

/** Builds the bay. step(text) says what is being built and lets the page breathe. */
export async function shore(scene, step) {
  await step('Sand und Meer');
  const [above, water] = [heaven(), sea()];
  scene.add(above, water);
  /** All that stays behind when the boat is out at sea. */
  const land = new THREE.Group();
  scene.add(land);
  land.add(ground());
  await step('Backhaus und Steg');
  const bakery = bay.bakery();
  const jetty = bay.jetty();
  land.add(bakery.group, jetty.group, bay.cutter());
  await step('Leuchtturm');
  const tower = bay.tower();
  const snore = bay.snore(tower.light);
  const sign = bay.signpost();
  const cross = bay.signpost(CROSSING, [
    ['Oktos Galerie', STUDIO],
    ['Steg', PLACES.jetty],
    ['Alte Linde', PLACES.lime],
  ]);
  const board = bay.notice(['Schwarzes Brett', 'Haus gesucht!', '1 Schraube gefunden', 'Nachbarn auch gesucht']);
  const gate = bay.gate();
  land.add(tower.group, gate.group, sign.group, cross.group, board.group, snore.group, bay.buoy());
  await step('Bäume und Wimpel');
  const gardens = fronts();
  const vacant = vacancies();
  const plants = greenery([
    ...CLEAR,
    ...gardens.solid.circles.map((c) => ({ ...c, r: c.r + 0.5 })),
    ...gardens.solid.boxes.map(({ place, x, z, w }) => ({ x: place.x + x, z: place.z + z, r: w + 0.4 })),
    { ...CROSSING, r: 1.2 },
  ]);
  const camp = tent();
  const stand = stall(content.garden);
  const gallery = new Gallery();
  const poles = [
    bay.pole(0.3, 9.6, 3.6),
    bay.pole(0.5, -1.2, 3.8),
    bay.pole(0.4, -12.6, 3.8),
    bay.pole(-2.4, -23.6, 3.8),
    bay.pole(-8, -29.2, 3.8),
  ];
  const high = (p, y) => [p.x, heightAt(p.x, p.z) + y, p.z];
  const chains = bay.pennants([
    { from: poles[0].top, to: poles[1].top, sag: 0.8 },
    { from: poles[1].top, to: poles[2].top, sag: 0.85 },
    { from: poles[2].top, to: high({ x: -1.1, z: -17.2 }, 4.15), sag: 0.45 },
    { from: high({ x: -1.1, z: -17.2 }, 4.15), to: poles[3].top, sag: 0.6 },
    { from: poles[3].top, to: poles[4].top, sag: 0.7 },
    { from: poles[4].top, to: high({ x: -13.36, z: -36.4 }, 3.2), sag: 0.6 },
  ]);
  const gulls = bay.gulls();
  const clouds = bay.clouds();
  const smoke = bay.smoke(bakery.group.localToWorld(bakery.smoke.clone()));
  /** After dark the lighthouse is awake, and its light shows the way home. */
  const fan = bay.beam(tower.light);
  land.add(
    plants.group,
    gardens.group,
    vacant.group,
    camp.group,
    stand.group,
    gallery.group,
    bench(),
    ...poles.map((p) => p.group),
    chains.group,
    gulls.group,
    smoke.group,
    fan,
  );
  // What flies or hangs on a line does not have to reach the ground: check/schritte/stand.cjs leaves it out.
  for (const { group } of [chains, gulls, smoke, snore]) group.userData.aloft = true;
  fan.userData.aloft = true;
  // Whatever stands between the camera and whom it looks at turns to glass, and in winter it snows on all that has no roof.
  land.traverse((o) => {
    if (o.userData.dry) return;
    if (o.material === SHARED || o.material === VEIL) o.material = OPEN;
  });
  const face = tower.group.children.filter((o) => o.material !== OPEN);
  scene.add(clouds.group);
  bakery.group.updateMatrixWorld(true);
  /** Six lamps in all. The first belongs to the boat once it sails, the fifth to the own house. */
  const lamps = [
    [jetty.lantern, 4.2],
    [bakery.group.localToWorld(bakery.lamps[0].clone()), 4.4],
    [bakery.group.localToWorld(bakery.lamps[1].clone()), 4],
    [new THREE.Vector3(PLACES.gate.x, 3.4, PLACES.gate.z), 6.5],
    [new THREE.Vector3(YARDS[0].x, 2, YARDS[0].z + 5), 5],
    [new THREE.Vector3(PLACES.tower.x + 1.4, heightAt(PLACES.tower.x, PLACES.tower.z) + 1.4, PLACES.tower.z + 2), 6],
  ];
  const lamp = (i, at, reach) => world.uLamps.value[i].set(at.x, at.y, at.z, reach);
  const lampsHome = () => lamps.forEach(([at, reach], i) => lamp(i, at, reach));
  lampsHome();
  /** Says where the own house stands. Its lamp burns in front of it. */
  const lives = ({ x, z }) => {
    lamps[4][0].set(x, 2, z + 5);
    lamp(4, ...lamps[4]);
  };
  const [, , second] = lamps;
  /** Lends the second lamp of the bakery to the fire on the beach, or takes it back with null. */
  const lend = (at) => {
    const next = at ? [new THREE.Vector3(at.x, at.y, at.z), 0.4] : second;
    if (lamps[2][0].equals(next[0])) return;
    // Whoever is inside a house has all the lamps. They come back once one steps out.
    const { value } = world.uLamps;
    const home = value[2].x === lamps[2][0].x && value[2].z === lamps[2][0].z;
    lamps[2] = next;
    if (home) lamp(2, ...next);
  };
  const [own] = lamps.slice(5);
  /** The one at the foot of the lighthouse burns for a lantern somewhere else, or comes back with null. */
  const spare = (light) => {
    const next = light ? [new THREE.Vector3(light.x, light.y, light.z), light.reach] : own;
    const { value } = world.uLamps;
    const home = value[5].x === lamps[5][0].x && value[5].z === lamps[5][0].z;
    lamps[5] = next;
    if (home) lamp(5, ...next);
  };
  /** The rim of the island, as x and z. As long as none of it can be in the picture, nothing is drawn. */
  const rim = [
    [ISLAND.x, ISLAND.z],
    [-13, -38],
    [-10, -8],
  ];
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * Math.PI * 2;
    rim.push([ISLAND.x + Math.sin(a) * ISLAND.rx * 0.94, ISLAND.z + Math.cos(a) * ISLAND.rz * 0.94]);
  }

  let frames = 0;
  let drift = 0;
  let gust = 0;
  let awake = 0;
  return {
    /** Sky and sea are not to be seen from a room that lies somewhere else. */
    set open(on) {
      for (const one of [above, water, clouds.group]) one.visible = on;
    },
    land,
    water,
    clouds: clouds.group,
    homes: [],
    lamp,
    lampsHome,
    lives,
    lend,
    spare,
    /** What burns in somebody's hand and has got one of the lamps, for whoever hands out the lamps on another island. */
    get spared() {
      return lamps[5] === own ? null : { at: lamps[5][0], r: lamps[5][1] };
    },
    bakery,
    jetty,
    tower,
    plants,
    stand,
    gallery,
    camp,
    vacant,
    /** What one bumps into, as terrain.js wants it. */
    solid: {
      circles: [
        { x: PLACES.tower.x, z: PLACES.tower.z, r: 2 },
        ...plants.solid,
        ...poles.map((p) => p.solid),
        ...gate.solid,
        sign.solid,
        cross.solid,
        board.solid,
        ...gardens.solid.circles,
        ...camp.solid.circles,
        ...gallery.solid.circles,
      ],
      boxes: [
        ...bakery.solid.map(([x, z, w, d]) => ({
          place: PLACES.oven,
          x,
          z,
          w,
          d,
          high: heightAt(PLACES.oven.x, PLACES.oven.z) + 3,
        })),
        ...camp.solid.boxes,
        ...gardens.solid.boxes,
        ...stand.solid.boxes,
        ...gallery.solid.boxes,
      ],
    },
    /** How late it is, from 0 by day to 2 at night. */
    dusk: 0,
    /** How late it is, in minutes since midnight. */
    hour: 0,
    /** at: where the picture is. Water and clouds go along, and the bay sinks below the horizon. */
    move(t, dt, wind, eye) {
      const { at } = eye.now;
      drift += dt * (0.25 + wind * 0.35);
      gust += dt * (0.6 + wind * 0.55);
      // The net of the water moves in steps of its own width, so that nothing swims in the bend.
      const net = 260 / 84;
      water.position.set(Math.round(at.x / net) * net, 0.02, Math.round(at.z / net) * net);
      clouds.move(drift);
      clouds.group.position.set(at.x, 0, at.z + 10);
      const { seen } = eye;
      const off = Math.hypot((at.x - ISLAND.x) / ISLAND.rx, (at.z - ISLAND.z) / ISLAND.rz);
      land.visible =
        off < 1.2 || (Math.hypot(at.x - ISLAND.x, at.z - ISLAND.z) < 205 && rim.some(([x, z]) => seen(x, z)));
      if (!land.visible) return;
      frames += 1;
      bakery.tell(this.hour);
      if (frames % 5 === 1) plants.show(at, seen);
      chains.move(gust * 1.2, wind);
      gulls.move(t);
      gallery.move(t, wind, at);
      smoke.group.visible = eye.stage.camera.position.distanceToSquared(smoke.group.position) > 60;
      if (smoke.group.visible) smoke.move(t, wind);
      const night = this.dusk > 0.42;
      awake += ((night ? 1 : 0) - awake) * Math.min(1, dt * 0.8);
      snore.group.visible = !night;
      if (!night) snore.move(t, 1, eye.now.yaw);
      tower.look(t, { awake: night });
      const lens = eye.stage.camera.position;
      const close = Math.hypot(lens.x - PLACES.tower.x, lens.z - PLACES.tower.z) < 9;
      for (const o of face) o.visible = !close;
      fan.visible = awake > 0.02;
      fan.material.uniforms.uPower.value = awake * Math.min(1, this.dusk * 1.2);
      fan.rotation.y = 0.9 + t * 0.38;
    },
  };
}
