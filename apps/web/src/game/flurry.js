/*
 * Small things that fly about for a moment: leaves from a tree, petals after a sneeze, snow, ash, sparks and drops.
 * Each kind and colour is one mesh that many of them share, and it is only made once somebody shakes them loose.
 */
import * as THREE from 'three';
import { ball, grid, Kit, plate, toon } from '../kit.js';

const TAU = Math.PI * 2;
/** So many of a kind can be in the air at once. The oldest make room for new ones. */
const MOST = 72;
/** A leaf is seen from both sides. */
const LEAFY = toon({ side: THREE.DoubleSide });
const PLAIN = toon({});

const leaf = (tone) =>
  new Kit()
    .add(
      grid(
        (u, v) =>
          new THREE.Vector3(
            (u - 0.5) * 0.12 * Math.sin(Math.PI * (0.08 + 0.92 * v) ** 0.8),
            0.022 * Math.sin(v * Math.PI) - 0.03 * (u - 0.5) ** 2,
            (v - 0.5) * 0.17,
          ),
        3,
        5,
      ),
      tone,
    )
    .geometry();
const round = (r) => (tone) => new Kit().add(ball(r, r, r, 7), tone).geometry();
/** Five soft points, a hand wide. */
const STAR = `${Array.from({ length: 10 }, (_, n) => {
  const [a, r] = [(n * Math.PI) / 5, n % 2 ? 0.042 : 0.088];
  return `${n ? 'L' : 'M'}${(Math.sin(a) * r).toFixed(3)},${(-Math.cos(a) * r).toFixed(3)}`;
}).join(' ')} Z`;
/**
 * What each kind is like. pull: how fast it falls, drag: how soon the air stops it, sway: how much it drifts from side to
 * side, spin: turns in a second, seconds: how long it lasts, tone: its colour if nobody names another.
 */
const KINDS = {
  leaf: {
    shape: leaf,
    material: LEAFY,
    pull: 2.2,
    drag: 2.1,
    sway: 0.7,
    spin: 0.7,
    seconds: 3.2,
    tone: ['#76CC8C', '#4FAE6E'],
  },
  petal: {
    shape: (tone) => new Kit().add(ball(0.045, 0.01, 0.034, 7), tone).geometry(),
    material: PLAIN,
    pull: 1.7,
    drag: 2.4,
    sway: 0.6,
    spin: 0.9,
    seconds: 2.8,
    tone: ['#F7A6C4', '#E07FA6'],
  },
  needle: {
    shape: (tone) => new Kit().add(ball(0.008, 0.008, 0.055, 5), tone).geometry(),
    material: PLAIN,
    pull: 3.2,
    drag: 1.6,
    sway: 0.2,
    spin: 1.4,
    seconds: 2,
    tone: ['#4E9E78', '#35795D'],
  },
  snow: {
    shape: round(0.042),
    material: PLAIN,
    pull: 3.6,
    drag: 1.5,
    sway: 0.16,
    spin: 0.3,
    seconds: 2,
    tone: ['#FFFFFF', '#C6D4F2', 0.1],
  },
  ash: {
    shape: round(0.03),
    material: PLAIN,
    pull: -0.35,
    drag: 2.8,
    sway: 0.5,
    spin: 0.4,
    seconds: 2.4,
    tone: ['#A5A3B4', '#7E7C92'],
  },
  spark: {
    shape: round(0.014),
    material: PLAIN,
    pull: -1.1,
    drag: 1.3,
    sway: 0.7,
    spin: 0,
    seconds: 1.5,
    tone: ['#FFC24A', '#FF8A2B', 0, 1],
  },
  /** From the fur of whoever has the whole sky on it. They float, and shine in the dark. */
  star: {
    shape: (tone) => new Kit().add(plate(STAR, 0.02, 0.006, 3), tone).geometry(),
    material: PLAIN,
    pull: 0.34,
    drag: 1.15,
    sway: 0.34,
    spin: 0.35,
    seconds: 3.4,
    tone: ['#FFF3C4', '#FFD98A', 0, 1],
  },
  drop: {
    shape: (tone) => new Kit().add(ball(0.018, 0.026, 0.018, 6), tone).geometry(),
    material: PLAIN,
    pull: 7.5,
    drag: 0.3,
    sway: 0,
    spin: 0,
    seconds: 1.1,
    tone: ['#D6F2FC', '#9BD3EE', 1],
  },
  crumb: {
    shape: round(0.022),
    material: PLAIN,
    pull: 7,
    drag: 0.6,
    sway: 0,
    spin: 1,
    seconds: 1.1,
    tone: ['#F3DDAE', '#D2B47C'],
  },
  note: {
    shape: (tone) =>
      new Kit()
        .add(
          plate(
            'M-0.05,0.035 A0.03,0.022 -20 1 0 0.008,0.03 L0.008,-0.075 L0.045,-0.055 L0.045,-0.085 L-0.006,-0.115 L-0.006,0.01 Z',
            0.014,
            0.003,
            5,
          ),
          tone,
        )
        .geometry(),
    material: PLAIN,
    pull: -0.7,
    drag: 1.4,
    sway: 0.5,
    spin: 0,
    seconds: 1.9,
    tone: ['#4F5FCC', '#3A4390', 0.4],
  },
};

export class Flurry {
  pools = new Map();
  constructor(parent) {
    this.parent = parent;
  }
  pool(kind, tone) {
    const key = `${kind} ${tone}`;
    let pool = this.pools.get(key);
    if (pool) return pool;
    const about = KINDS[kind];
    const mesh = new THREE.InstancedMesh(about.shape(tone), about.material, MOST);
    Object.assign(mesh, { count: 0, frustumCulled: false, castShadow: false, receiveShadow: false });
    this.parent.add(mesh);
    pool = { mesh, about, all: [] };
    this.pools.set(key, pool);
    return pool;
  }
  /**
   * Lets some of them loose. at: { x, y, z }. wide: how far around it they begin. up, out: how fast they set out, upwards and to
   * all sides. way: [x, z] in metres per second, if they are blown somewhere. floor: where they come to rest. size: how big.
   */
  burst(
    kind,
    { x, y, z },
    {
      tone = KINDS[kind].tone,
      many = 12,
      wide = 0.2,
      tall = wide,
      up = 1,
      out = 0.8,
      way = [0, 0],
      floor = -1e3,
      size = 1,
      over = 0,
    } = {},
  ) {
    const { all, about } = this.pool(kind, tone);
    for (let i = 0; i < many; i += 1) {
      const a = Math.random() * TAU;
      const far = Math.sqrt(Math.random());
      const fast = out * (0.35 + 0.65 * Math.random());
      all.push({
        p: [x + Math.sin(a) * far * wide, y + (Math.random() * 2 - 1) * tall, z + Math.cos(a) * far * wide],
        v: [
          Math.sin(a) * fast + way[0] * (0.6 + 0.6 * Math.random()),
          up * (0.4 + 0.8 * Math.random()),
          Math.cos(a) * fast + way[1] * (0.6 + 0.6 * Math.random()),
        ],
        turn: [Math.random() * TAU, Math.random() * TAU, Math.random() * TAU],
        from: Math.random() * TAU,
        size: size * (0.7 + 0.6 * Math.random()),
        floor,
        age: -over * Math.random(),
        life: about.seconds * (0.75 + 0.5 * Math.random()),
      });
    }
    if (all.length > MOST) all.splice(0, all.length - MOST);
  }
  /** One of them flies from here to there, in so many seconds, and is gone soon after it has landed. from, to: { x, y, z }. */
  send(kind, from, to, { tone = KINDS[kind].tone, seconds = 0.35, size = 1, stays = 0.18, over = 0 } = {}) {
    const { all, about } = this.pool(kind, tone);
    // The air holds it back a little on the way, so it sets out that much faster.
    const slow = about.drag ? (1 - Math.exp(-about.drag * seconds)) / about.drag : seconds;
    const fall = about.drag ? (about.pull * (seconds - slow)) / about.drag : (about.pull * seconds * seconds) / 2;
    all.push({
      p: [from.x, from.y, from.z],
      v: [(to.x - from.x) / slow, (to.y - from.y + fall) / slow, (to.z - from.z) / slow],
      turn: [0, Math.random() * TAU, 0],
      from: 0,
      size: size * (0.75 + 0.5 * Math.random()),
      floor: to.y,
      age: -over,
      life: seconds + stays,
      straight: true,
    });
    if (all.length > MOST) all.splice(0, all.length - MOST);
  }
  move(dt, wind = 0) {
    for (const { mesh, about, all } of this.pools.values()) {
      if (!all.length && !mesh.count) continue;
      for (let i = all.length - 1; i >= 0; i -= 1) {
        const one = all[i];
        one.age += dt;
        if (one.age >= one.life) {
          all.splice(i, 1);
          continue;
        }
        if (one.age < 0 || one.lies) continue;
        const { p, v, turn } = one;
        const slow = Math.exp(-about.drag * dt);
        v[1] = v[1] * slow - about.pull * dt;
        v[0] = v[0] * slow + (one.straight ? 0 : wind * about.sway * 0.5 * dt);
        v[2] *= slow;
        const drift = one.straight ? 0 : about.sway * Math.sin(one.age * 4.2 + one.from);
        p[0] += (v[0] + drift) * dt;
        p[1] += v[1] * dt;
        p[2] += (v[2] + drift * 0.6) * dt;
        for (let n = 0; n < 3; n += 1) turn[n] += about.spin * TAU * dt * (0.4 + 0.6 * Math.sin(one.from + n * 2));
        if (p[1] > one.floor) continue;
        // Whatever has landed lies flat for the rest of its time.
        p[1] = one.floor;
        turn[0] = 0;
        turn[2] = 0;
        one.lies = true;
      }
      all.forEach((one, i) => {
        const left = one.life - one.age;
        const size = one.age < 0 ? 0 : one.size * Math.min(1, left / 0.45, 0.3 + one.age * 7);
        O.position.set(...one.p);
        O.rotation.set(...one.turn);
        O.scale.setScalar(Math.max(1e-4, size));
        O.updateMatrix();
        mesh.setMatrixAt(i, O.matrix);
      });
      mesh.count = all.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  clear() {
    for (const { mesh, all } of this.pools.values()) {
      all.length = 0;
      mesh.count = 0;
    }
  }
}
const O = new THREE.Object3D();
