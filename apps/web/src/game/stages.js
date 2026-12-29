/*
 * What the four feasts look like on the beach. Each stage is built once everything for it is there, in the colours
 * of the flowers that were brought, and it is gone the morning after the feast.
 *
 *   group    all that stands there
 *   solid    what one bumps into
 *   place    where one addresses it, and how far away one stops: { x, z, stop }
 *   spot()   where the child goes to join in, as { x, z, face }
 *   view()   how the camera looks at it: { points, middle, yaws, pitch, nearest, drift }
 *   lamp     the light it gives in the evening, if it gives any
 *   later    by how many minutes that evening has to be darker than others
 *   begin(done)  puts everything where it is before or after the child has joined in
 *   run(act)     what happens when it does
 *   end()    the child is free again
 *   move(t, dt, { on, folk, blocked, dusk, wind })
 */
import * as THREE from 'three';
import { ease } from '../actors.js';
import { BEND_GLSL, ball, Kit, OPEN, paint, SHARED, toon, VEIL, world } from '../kit.js';
import { beachAt, heightAt } from '../land.js';
import { beside, CHILD, FLIERS, inRing, inRow, RING, ring } from './crowd.js';
import { baubles, bulbs, fir, floating, KITE, kite, maypole, petal, reel, shared, star, streamer } from './festive.js';
import { FIRE } from './hearth.js';

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (k) => k * k * (3 - 2 * k);
const CLOTH = toon({ side: THREE.DoubleSide, veil: true });
const STRING = ['#F4EAD2', '#D8C8A4'];
const NIL = V();
/** Points around a place, for a camera that has to see all of it. */
export const around = (x, y, z, r, n = 5) =>
  Array.from({ length: n }, (_, i) => [x + r * Math.sin((i / n) * TAU), y, z + r * Math.cos((i / n) * TAU)]);
const floorAt = (x, z) => Math.max(0, heightAt(x, z));

/** A thin strip of cloth or string, laid anew in every picture. */
class Strip {
  constructor(tone, { wide, rows = 12 }) {
    this.mesh = new THREE.Mesh(paint(new THREE.PlaneGeometry(1, 1, 1, rows), tone), CLOTH);
    this.mesh.frustumCulled = false;
    Object.assign(this, {
      wide,
      rows,
      points: Array.from({ length: rows + 1 }, () => V()),
      way: V(),
      side: V(),
      up: V(),
    });
  }
  /** along(v, p): sets p to a point of it, v from 0 to 1. across(v, way, side): sets the direction of its width. */
  lay(along, across) {
    const { points, way, side, up, wide, rows } = this;
    const { position, normal } = this.mesh.geometry.attributes;
    points.forEach((p, i) => along(i / rows, p));
    points.forEach((p, i) => {
      way.subVectors(points[Math.min(rows, i + 1)], points[Math.max(0, i - 1)]).normalize();
      across(i / rows, way, side);
      up.crossVectors(side, way).normalize();
      for (const [k, s] of [
        [0, -1],
        [1, 1],
      ]) {
        position.setXYZ(i * 2 + k, p.x + side.x * wide * s, p.y + side.y * wide * s, p.z + side.z * wide * s);
        normal.setXYZ(i * 2 + k, up.x, up.y, up.z);
      }
    });
    position.needsUpdate = true;
    normal.needsUpdate = true;
  }
}

/* ------------------------------------------------------------------ spring */

function blossom({ game, colours }) {
  const HIGH = 3.45;
  const WREATH = 0.46;
  /** How high the wreath hangs. */
  const TIED = HIGH - 0.23 * (WREATH / 0.21);
  const tones = shared(colours, 8).map(petal);
  const group = new THREE.Group();
  const floor = heightAt(FIRE.x, FIRE.z);
  group.position.set(FIRE.x, floor, FIRE.z);
  const kit = new Kit();
  maypole(kit, { tones: tones.slice(0, 6), high: HIGH, loose: false, thick: 0.078, wreath: WREATH });
  const pole = kit.mesh([0, 0, 0], OPEN);
  group.add(pole);
  const ribbons = tones.map((tone, n) => {
    const strip = new Strip(tone, { wide: 0.04, rows: 15 });
    group.add(strip.mesh);
    return { strip, held: 0, hand: V(), n };
  });
  const skips = new Map();
  const [from, to, flat, over] = [V(), V(), V(), V()];
  let joins = false;

  function lay({ strip, held, hand, n }, a, t, wind) {
    from.set(WREATH * Math.sin(a), TIED - 0.02, WREATH * Math.cos(a));
    // Nobody has it: it hangs down and strokes the sand.
    const sway = 0.06 * wind * Math.sin(t * 1.3 + n * 1.9);
    to.set(
      (0.62 + sway) * Math.sin(a + 0.06 * Math.sin(t * 0.9 + n)),
      0.3,
      (0.62 + sway) * Math.cos(a + 0.06 * Math.sin(t * 0.9 + n)),
    ).lerp(hand, smooth(held));
    const [cos, sin] = [Math.cos(a), -Math.sin(a)];
    strip.lay(
      (v, p) => {
        const belly = 4 * v * (1 - v);
        const wave = belly * (0.035 + 0.03 * wind) * Math.sin(v * 9 - t * 4.2 + n * 1.7);
        p.lerpVectors(from, to, v);
        p.y -= belly * 0.3 * held;
        p.x += wave * cos;
        p.z += wave * sin;
      },
      (v, way, side) => {
        flat.set(way.z, 0, -way.x);
        if (flat.lengthSq() < 1e-4) flat.set(cos, 0, sin);
        flat.normalize();
        over.crossVectors(flat, way);
        const twist = 0.75 * Math.sin(v * 6.5 + t * 1.6 + n * 2.1) * smooth(Math.min(1, v * 3));
        side.copy(flat).multiplyScalar(Math.cos(twist)).addScaledVector(over, Math.sin(twist));
      },
    );
  }

  return {
    group,
    solid: [],
    place: { ...FIRE, stop: 2.45, r: 3.2, tall: 3.4, wide: 0.7 },
    lamp: { ...FIRE, y: floor + 2.1, reach: 6.2 },
    holds: 'give',
    spot: () => inRing(CHILD),
    view: () => ({
      points: [
        ...around(FIRE.x, floor + HIGH + 0.35, FIRE.z, 0.3, 4),
        ...around(FIRE.x, floor, FIRE.z, RING + 0.4, 8),
        ...around(FIRE.x, floor + 1.4, FIRE.z, RING + 0.4, 8),
      ],
      middle: V(FIRE.x, floor + 1.6, FIRE.z),
      yaws: [-0.8, -1.1, -0.5],
      pitch: 0.2,
      nearest: 5,
      drift: 0.045,
    }),
    begin() {},
    async run({ wait }) {
      joins = true;
      await wait(10.5);
    },
    end() {
      joins = false;
    },
    move(t, dt, { on, folk, blocked, wind, child, holding }) {
      const { you } = game.actors;
      const all = on ? ring.who.length + 1 : ribbons.length;
      pole.rotation.y = ring.angle;
      const free = !blocked && on;
      ribbons.forEach((ribbon, n) => {
        const who = on ? (n < ring.who.length ? ring.who[n] : n === ring.who.length ? CHILD : null) : null;
        const one = who === CHILD ? (joins ? {} : null) : folk.here.get(who);
        const holds = Boolean(one) && !one.track;
        ribbon.strip.mesh.visible = n < all;
        if (holds) {
          holding(who);
          ribbon.hand.copy(game.actors[who].palm()).sub(group.position);
        }
        ribbon.held = clamp(ribbon.held + (holds ? dt : -dt) * 2.2, 0, 1);
        if (n < all) lay(ribbon, ring.angle + (n / all) * TAU, t, wind);
        // Nobody can walk past a tune like that.
        if (!holds || ring.speed < 0.7) return;
        skips.set(who, (skips.get(who) ?? 0.13 * n) - dt);
        if (skips.get(who) > 0) return;
        skips.set(who, 0.94);
        game.actors[who].hop(1);
        game.actors[who].feel('happy', 3);
      });
      ring.speed += ((free ? 1.2 : 0) - ring.speed) * ease(free ? 1.8 : 6, dt);
      if (ring.speed < 0.02) ring.speed = 0;
      ring.angle -= (ring.speed / RING) * dt;
      if (!joins) return;
      const { x, z, face } = inRing(CHILD);
      child.at.x = x;
      child.at.z = z;
      child.at.y = floorAt(x, z);
      Object.assign(child, { speed: ring.speed, turnTo: face, heading: face });
      you.at.copy(child.at);
    },
  };
}

/* ------------------------------------------------------------------ summer */

/** Light that lies on the water in the colour of the lantern above it: two flat patches with a restless rim. */
function gleam(tone) {
  const { r, g, b } = tone[0].isColor ? tone[0] : new THREE.Color(tone[0]);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5, 4, 4).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...world, uInk: { value: V(r, g, b) }, uPower: { value: 0 } },
      vertexShader: `${BEND_GLSL} varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; vec4 w = modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(bend(w.xyz), 1.0); }`,
      fragmentShader: `uniform float uTime; uniform float uPower; uniform vec3 uInk; varying vec2 vAt;
      void main() {
        float a = atan(vAt.y, vAt.x); float d = length(vAt) + 0.035 * sin(a * 5.0 + uTime * 1.7) + 0.02 * sin(a * 9.0 - uTime * 2.3);
        float e = fwidth(d) + 0.01;
        float inner = 1.0 - smoothstep(0.52 - e, 0.52 + e, d);
        float much = 0.4 * (1.0 - smoothstep(0.92 - e, 0.92 + e, d)) + 0.32 * inner;
        gl_FragColor = vec4(mix(uInk, vec3(1.0, 0.74, 0.3), 0.42 + 0.26 * inner), much * uPower);
        #include <colorspace_fragment>
      }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

function lanterns({ game, colours }) {
  const SIZE = 1.35;
  const group = new THREE.Group();
  const all = shared(colours, 8).map((id, n) => {
    const kit = new Kit();
    floating(kit, petal(id), 0.21);
    // Nothing here ever hides the child, so none of it has to give way to the camera.
    const mesh = kit.mesh([0, 0, 0], SHARED);
    mesh.scale.setScalar(SIZE);
    const light = gleam(petal(id));
    group.add(mesh, light);
    const z = -2.35 + n * 0.79;
    const rest = beachAt({ z }, 0.36);
    // Those in the middle go furthest, and none of them ends up behind another one.
    const out = beachAt({ z }, -(1.5 + [0.2, 2.5, 1.1, 3.7, 0.4, 3, 1.5, 0][n]));
    const goal = { x: out.x, z: -3.6 + n * 1.18 };
    return { mesh, light, n, rest, goal, k: 0, gone: false };
  });
  const [middle] = [V(-3.3, 0.7, 0.4)];

  return {
    group,
    solid: [],
    place: { ...inRow('lanterns', CHILD), stop: 0.25, r: 4.4, tall: 0.9, wide: 1 },
    later: 85,
    spot: () => inRow('lanterns', CHILD),
    view: () => ({
      points: [
        ...all.map(({ goal }) => [goal.x, 0, goal.z]),
        ...[-2.6, 0.2, 3.3].flatMap((z) => [
          [-1.2, 0.1, z],
          [-1.2, 1.55, z],
        ]),
      ],
      middle,
      yaws: [-1.7, -1.5, -1.25],
      pitch: 0.16,
      nearest: 7,
      drift: 0.022,
    }),
    begin(done) {
      for (const one of all) Object.assign(one, { k: done ? 1 : 0, gone: done });
    },
    async run({ wait, noise, crowd }) {
      // Once more: they have come home in the meantime.
      this.begin(false);
      await wait(0.6);
      const near = ['pixel', 'fluffi', CHILD, 'okto', 'mimi', 'hugo'];
      for (const [i, n] of [3, 1, 5, 0, 7, 2, 6, 4].entries()) {
        const one = all[n];
        crowd.find(({ who }) => who === near[Math.round((n / 7) * 5)])?.actor.knock();
        if (!i) game.actors.you.knock();
        await wait(0.16);
        one.gone = true;
        noise.water();
        await wait(0.52);
      }
      await wait(6.4);
    },
    end() {},
    move(t, dt, { dusk, wind }) {
      for (const one of all) {
        const { mesh, light, rest, goal, n } = one;
        one.k = clamp(one.k + (one.gone ? dt / (6.2 + (n % 3)) : 0), 0, 1);
        // First quickly over the wet sand, then ever more slowly.
        const s = 1 - (1 - one.k) ** 1.9;
        const swim = smooth(clamp(s * 5, 0, 1));
        const x = rest.x + (goal.x - rest.x) * s + swim * 0.24 * Math.sin(t * 0.31 + n * 2.2);
        const z = rest.z + (goal.z - rest.z) * s ** 1.4 + swim * 0.3 * Math.sin(t * 0.23 + n);
        const wave = 0.022 * Math.sin(t * 1.25 + n * 1.7);
        mesh.position.set(x, Math.max(heightAt(x, z) + 0.004, -0.03 + wave), z);
        mesh.rotation.set(
          swim * 0.045 * Math.cos(t * 1.1 + n),
          n * 0.8 + swim * 0.25 * Math.sin(t * 0.3 + n),
          swim * (0.03 + 0.02 * wind) * Math.sin(t * 1.25 + n * 1.7 + 0.8),
        );
        light.position.set(x, 0.022, z);
        const power = smooth(clamp((s - 0.16) * 4, 0, 1)) * Math.min(1, dusk * 1.3);
        light.visible = power > 0.02;
        light.material.uniforms.uPower.value = power * (0.92 + 0.08 * Math.sin(t * 3 + n));
      }
    },
  };
}

/* ------------------------------------------------------------------ autumn */

function kites({ game, colours }) {
  const SIZE = 1.3;
  const group = new THREE.Group();
  const eye = game.stage.camera.position;
  const tones = shared(colours, FLIERS.length).map(petal);
  const all = FLIERS.map((who, n) => {
    const spot = inRow('kites', who);
    const kit = new Kit();
    kite(kit, tones[n], { s: SIZE });
    const mesh = kit.mesh([0, 0, 0], VEIL);
    const tail = new Kit();
    streamer(tail, [tones[n], tones[(n + 2) % tones.length], tones[(n + 4) % tones.length]], { s: SIZE });
    const bow = tail.mesh([0, 0, 0], VEIL);
    bow.position.set(0, -KITE.down * SIZE, -0.02);
    mesh.add(bow);
    const line = new Strip(STRING, { wide: 0.008, rows: 10 });
    group.add(mesh, line.mesh);
    // On the ground it lies in front of whoever flies it, face up, so that nobody steps on it.
    const flat = beachAt({ z: spot.z + 0.05 }, 0.42 + (n % 2) * 0.35);
    const high = V(
      spot.x - 4.3 - (n % 3) * 0.75,
      3.5 + [0.4, 2.5, 1.5, 3.2, 0.9, 2.1][n],
      spot.z + [-0.9, -0.3, 0, 0.3, 0.7, 1.2][n],
    );
    return {
      who,
      n,
      mesh,
      bow,
      line,
      spot,
      flat: V(flat.x, floorAt(flat.x, flat.z) + 0.05, flat.z),
      high,
      hand: V(spot.x, 0.9, spot.z),
      k: 0,
      up: false,
    };
  });
  const mine = all.find(({ who }) => who === CHILD);
  // The string of the child is wound up on a stick once nobody holds it.
  const stick = new Kit();
  reel(stick, { stake: true });
  const post = stick.mesh([0, 0, 0], OPEN);
  const foot = { x: mine.spot.x - 0.35, z: mine.spot.z - 0.5 };
  post.position.set(foot.x, floorAt(foot.x, foot.z), foot.z);
  group.add(post);
  const lying = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.12, 0, 0));
  const [p, back, facing, side] = [V(), V(), new THREE.Quaternion(), V()];
  const turn = new THREE.Matrix4();
  const up = V(0, 1, 0);
  let [joins, gusts] = [false, 0];

  return {
    group,
    solid: [{ ...foot, r: 0.12 }],
    place: { ...inRow('kites', CHILD), stop: 0.25, r: 4.4, tall: 0.9, wide: 1 },
    holds: 'give',
    spot: () => mine.spot,
    view: () => ({
      points: [
        ...all.flatMap(({ high }) => around(high.x, high.y, high.z, 0.8, 4)),
        ...all.flatMap(({ spot }) => [
          [spot.x, 0, spot.z],
          [spot.x, 1.4, spot.z],
        ]),
      ],
      middle: V(-3.4, 2.7, 0.5),
      yaws: [1.05, 1.3, 0.8, 1.55],
      pitch: 0.06,
      nearest: 8,
      drift: -0.02,
    }),
    begin(done) {
      for (const one of all) Object.assign(one, { k: done ? 1 : 0, up: done });
    },
    async run({ wait, noise, word }) {
      this.begin(false);
      joins = true;
      await wait(0.7);
      for (const n of [2, 0, 4, 1, 5, 3]) {
        all[n].up = true;
        noise.swish();
        await wait(0.45);
      }
      await wait(2.2);
      // A gust, and whoever weighs little goes along.
      gusts = 1;
      noise.swish();
      const funki = game.actors.funki.at;
      word('Hui', { x: funki.x, y: funki.y + 2.1, z: funki.z });
      await wait(4.2);
      gusts = 0;
      await wait(1.6);
    },
    end() {
      joins = false;
      gusts = 0;
    },
    move(t, dt, { on, folk, wind, holding }) {
      for (const one of all) {
        const { who, n, mesh, bow, line, flat, high, hand } = one;
        const there = who === CHILD ? joins : on && folk.here.get(who) && !folk.here.get(who).track;
        one.k = clamp(one.k + (one.up ? dt : -dt) / 2.9, 0, 1);
        const k = smooth(one.k);
        if (there && one.k > 0.01) holding(who);
        if (there) hand.copy(game.actors[who].palm());
        else if (who === CHILD) hand.set(foot.x, post.position.y + 0.3, foot.z);
        const air = 1 + 0.5 * gusts;
        p.set(
          high.x + 0.35 * Math.sin(t * 0.7 + n * 1.3),
          high.y + air * 0.4 * Math.sin(t * 0.93 + n * 2.1),
          high.z + air * 0.55 * Math.sin(t * 0.57 + n * 1.7),
        );
        mesh.position.lerpVectors(flat, p, k);
        mesh.position.y += Math.sin(k * Math.PI) * 0.7;
        // Its face looks down along the string.
        back.subVectors(hand, mesh.position).normalize();
        turn.lookAt(back, NIL, up);
        facing.setFromRotationMatrix(turn);
        mesh.quaternion.slerpQuaternions(lying, facing, smooth(clamp(k * 2.4, 0, 1)));
        mesh.rotateZ(k * (0.16 + 0.1 * gusts) * Math.sin(t * 1.4 + n * 2));
        bow.rotation.set(
          k * (0.55 + 0.12 * Math.sin(t * 2.3 + n)),
          0,
          k * 0.28 * Math.sin(t * 1.9 + n * 1.4) - (1 - k) * 0.5 * Math.sin(n * 2.6),
        );
        line.mesh.visible = one.k > 0.02 && (there || who === CHILD);
        if (!line.mesh.visible) continue;
        const slack = 0.5 * (1 - 0.6 * gusts) + (1 - k) * 0.3;
        line.lay(
          (v, q) => {
            q.lerpVectors(hand, mesh.position, v);
            q.y -= 4 * v * (1 - v) * slack * (0.6 + 0.2 * wind);
          },
          (v, way, out) => out.crossVectors(way, side.subVectors(eye, mesh.position)).normalize(),
        );
      }
      const funki = folk.here.get('funki');
      if (!on || !funki || funki.track) return;
      const [place] = funki.plan.places;
      const want =
        gusts * (0.95 + 0.1 * Math.sin(t * 2.2)) + (all[3].k > 0.9 && !gusts ? 0.05 + 0.05 * Math.sin(t * 3) : 0);
      place.lift = (place.lift ?? 0) + (want - (place.lift ?? 0)) * ease(1.9, dt);
      if (gusts) funki.actor.feel('amazed', 1.5);
    },
  };
}

/* ------------------------------------------------------------------ winter */

function stars({ game, colours }) {
  const SIZE = { high: 3.05, foot: 0.24 };
  const GROUPS = 9;
  const group = new THREE.Group();
  const floor = heightAt(FIRE.x, FIRE.z);
  group.position.set(FIRE.x, floor, FIRE.z);
  const kit = new Kit();
  fir(kit, SIZE);
  baubles(kit, shared(colours, 6).map(petal), { ...SIZE, many: 26, size: 0.088 });
  // It has stood under a roof until today, so there is no snow on it.
  group.add(kit.mesh([0, 0, 0], VEIL));
  const spots = bulbs({ ...SIZE, many: 63, turns: 6 });
  const dull = new Kit();
  for (const p of spots) dull.add(ball(0.03, 0.036, 0.03, 6), ['#D9C9A0', '#A99A78', 0.4], { p });
  const tip = [0, SIZE.high + 0.17, 0];
  star(dull, { r: 0.27, p: tip });
  group.add(dull.mesh([0, 0, 0], VEIL));
  const SHINE = [
    ['#FFE27E', '#FFC24E'],
    ['#FF8E7A', '#F2604E'],
    ['#FFE9A0', '#FFCB5C'],
    ['#7FE0FF', '#3FB4E8'],
    ['#FFE27E', '#FFC24E'],
    ['#FF9CCB', '#EE639F'],
  ];
  /** The same ones once more, bigger and shining, in groups from the bottom to the top. The star is the last. */
  const lit = Array.from({ length: GROUPS + 1 }, (_, g) => {
    const one = new Kit();
    if (g === GROUPS) star(one, { r: 0.285, p: tip, lit: 1 });
    else
      for (const [i, p] of spots.entries())
        if (Math.floor((i / spots.length) * GROUPS) === g)
          one.add(ball(0.052, 0.06, 0.052, 8), [...SHINE[i % SHINE.length], 0, 1], { p });
    const mesh = one.mesh([0, 0, 0], VEIL);
    mesh.castShadow = false;
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  });
  const lamp = { ...FIRE, y: floor + 1.7, reach: 0.4 };
  const light = (n) => lit.forEach((mesh, g) => (mesh.visible = g < n));
  const shining = () => lit.filter(({ visible }) => visible).length / lit.length;

  return {
    group,
    solid: [{ ...FIRE, r: 1.12 }],
    place: { ...FIRE, stop: 2.95, r: 3.9, tall: 3.3, wide: 1.2 },
    lamp,
    later: 110,
    spot: () => beside(CHILD),
    view: () => ({
      points: [
        ...around(FIRE.x, floor + SIZE.high + 0.5, FIRE.z, 0.3, 4),
        ...around(FIRE.x, floor, FIRE.z, 2.35, 8),
        ...around(FIRE.x, floor + 1.45, FIRE.z, 2.35, 8),
      ],
      middle: V(FIRE.x, floor + 1.6, FIRE.z),
      yaws: [-1.1, -1.32, -0.75],
      pitch: 0.14,
      nearest: 5,
      drift: 0.02,
    }),
    begin(done) {
      light(done ? lit.length : 0);
    },
    async run({ wait, noise, sound, crowd }) {
      light(0);
      await wait(0.9);
      // At the first try only the lowest ones think about it.
      noise.tick();
      light(1);
      await wait(0.22);
      light(0);
      await wait(0.12);
      light(1);
      await wait(0.1);
      light(0);
      noise.no();
      for (const { actor } of crowd) actor.feel('thinking', 1.3);
      await wait(1.5);
      noise.knock();
      if (game.actors.hugo) game.actors.hugo.knock();
      await wait(0.6);
      for (let g = 1; g <= GROUPS; g += 1) {
        light(g);
        sound.bell(392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][g - 1] / 12), 0, 0.05);
        await wait(0.3);
      }
      await wait(0.35);
      light(lit.length);
      noise.star();
      for (const { actor } of [...crowd, { actor: game.actors.you }]) actor.feel('amazed', 2.6);
      await wait(4);
    },
    end() {},
    move(t, dt, { on }) {
      const k = shining();
      lamp.reach += ((on ? 0.4 + 6.4 * k : 0.4) - lamp.reach) * ease(4, dt);
      for (const [g, mesh] of lit.entries())
        if (mesh.visible && g < GROUPS) mesh.scale.setScalar(1 + 0.0025 * Math.sin(t * 2.6 + g * 1.9));
      lit.at(-1).position.y = 0.012 * Math.sin(t * 1.4);
    },
  };
}

export const STAGES = { blossom, lanterns, kites, stars };
/** Takes a stage down again. */
export function strike({ group }) {
  group.removeFromParent();
  group.traverse((o) => {
    o.geometry?.dispose();
    if (o.material?.isShaderMaterial) o.material.dispose();
  });
}
