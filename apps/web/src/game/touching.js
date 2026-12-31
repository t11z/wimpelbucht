/*
 * Somebody as large as a house can be stroked, and has a nose that one can tickle. What the child does for that, what comes
 * of it, and what they say to it. Nobody has to wait for the end: whoever walks away takes the hand with them.
 */
import * as THREE from 'three';
import { towards } from '../actors.js';
import { ball, Kit, sweep } from '../kit.js';
import { ITCHES } from '../packs/alive.js';
import { Flurry } from './flurry.js';

/** So many seconds a hand stays on the fur, and so many it wriggles before a nose. */
const [STROKES, TICKLES] = [4.2, 1.5];
/** Dust rises from where one strokes, so often in a second. */
const DUST = 5;
/** Whoever stands before a nose is blown back so many metres, in so many seconds. */
const [BLOWN, FLIES] = [2.6, 0.75];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const [GRASS, SEED] = [
  ['#B4DE6B', '#6FAE4B', 0, 0.25],
  ['#F3E7A8', '#CDB76A', 0, 0.35],
];

/** What one tickles a nose with that is out of reach: a blade of grass with a soft end. It is a metre long, along z. */
function blade() {
  const kit = new Kit();
  const way = [
    [0, 0, -0.14],
    [0, 0.045, 0.3],
    [0, 0.05, 0.62],
    [0, 0.02, 0.86],
  ];
  kit.add(sweep(way, [0.013, 0.012, 0.007], { seg: 6, rows: 10 }), GRASS);
  for (const [z, r] of [
    [0.84, 0.024],
    [0.89, 0.034],
    [0.95, 0.028],
  ])
    kit.add(ball(r, r * 0.8, 0.052, 8), SEED, { p: [0, 0.02 - (z - 0.84) * 0.1, z], r: [6, 0, 0] });
  return kit.mesh();
}

export class Touching {
  /** What goes on: { who, does, s, dust, ... }, or null. */
  now = null;

  constructor(game, { chapter }) {
    Object.assign(this, { game, chapter, flurry: new Flurry(game.scene), blade: null });
  }
  get you() {
    return this.game.actors.you;
  }

  /**
   * who: whom one touches. does: what comes of it, one of FEELS. actor: they themselves. from: what one touches, a place in
   * the world. says(): their answer, in passing.
   */
  begin({ who, does, actor, from, says }) {
    this.end();
    const { noise } = this.game;
    this.now = { who, does, actor, from: V(from.x, from.y, from.z), says, s: 0, dust: 0, burst: false, said: false };
    this.at = { ...this.chapter().walk.at };
    if (does === 'purr') {
      actor.stroke(STROKES);
      noise.purr(STROKES + 0.6);
    }
  }
  /** Has one gone elsewhere? */
  get left() {
    const { at } = this.chapter().walk;
    return Math.hypot(at.x - this.at.x, at.z - this.at.z) > 0.3;
  }
  end() {
    if (!this.now) return;
    this.now = null;
    Object.assign(this.you, { lean: 0, arms: [null, null] });
    this.blade?.removeFromParent();
  }

  /** Both hands go to and fro over the fur, one after the other, and what comes off it are stars. */
  purr(now, dt) {
    const { you } = this;
    you.arms = [Math.PI, 0].map((late) => ({
      x: -1.42 + 0.26 * Math.sin(now.s * 5.2 + late),
      z: 0.05 + 0.2 * Math.sin(now.s * 2.6 + late),
      quick: 16,
    }));
    you.lean = 0.25;
    now.dust += dt * DUST;
    while (now.dust > 1) {
      now.dust -= 1;
      now.left = !now.left;
      const palm = you.palm(now.left);
      this.flurry.burst('star', palm, { many: 1, wide: 0.5, tall: 0.3, up: 0.9, out: 0.35, size: 0.9 });
    }
    if (now.s > 1.4 && !now.said) {
      now.said = true;
      now.says();
    }
    return now.s < STROKES && !this.left;
  }

  /** The blade of grass reaches from the hand to the nose, however far that is, and its end does not keep still. */
  wriggle(now) {
    this.blade ??= blade();
    const { blade: it } = this;
    if (!it.parent) this.game.scene.add(it);
    const palm = this.you.palm();
    const end = now.from.clone();
    end.x += 0.07 * Math.sin(now.s * 31);
    end.y += 0.05 * Math.sin(now.s * 23);
    it.position.copy(palm);
    it.scale.set(1, 1, palm.distanceTo(end));
    it.lookAt(end);
  }

  /** The nose itches, for a while nothing happens, and then all of it happens at once. */
  sneeze(now) {
    const { you, game } = this;
    const { walk } = this.chapter();
    if (now.s < TICKLES) {
      you.arms[1] = { x: -2.1 + 0.1 * Math.sin(now.s * 23), z: 0.3 + 0.12 * Math.sin(now.s * 17), quick: 24 };
      this.wriggle(now);
      if (this.left) return false;
    } else if (!now.itches) {
      now.itches = true;
      you.arms[1] = null;
      this.blade.removeFromParent();
      you.feel('amazed', ITCHES + 1.4);
      now.actor.sneeze();
      game.noise.greatSneeze(ITCHES);
    }
    const since = now.s - TICKLES - ITCHES;
    if (since > 0 && !now.burst) {
      now.burst = true;
      const way = towards(now.from, walk.at);
      const blow = [Math.sin(way) * 5.4, Math.cos(way) * 5.4];
      this.flurry.burst('star', now.from, { many: 46, wide: 0.5, up: 2.6, out: 2.4, way: blow, size: 1.25 });
      const from = { ...walk.at };
      // Only as far as there is something to stand on.
      let far = 0;
      while (
        far < BLOWN &&
        walk.terrain.free(from.x + Math.sin(way) * (far + 0.2), from.z + Math.cos(way) * (far + 0.2))
      )
        far += 0.2;
      now.blown = { from, way, far };
      if (far) you.hop(1);
    }
    if (now.blown && since < FLIES) {
      const { from, way, far } = now.blown;
      const k = 1 - (1 - Math.min(1, since / FLIES)) ** 2;
      walk.put(from.x + Math.sin(way) * far * k, from.z + Math.cos(way) * far * k, way + Math.PI);
    }
    if (since > 1.1 && !now.said) {
      now.said = true;
      you.feel('happy', 3);
      now.says();
    }
    return since < 1.4;
  }

  move(dt) {
    const { now } = this;
    this.flurry.move(dt, this.game.wind);
    if (!now) return;
    now.s += dt;
    if (!this[now.does](now, dt)) this.end();
  }
  clear() {
    this.end();
    this.flurry.clear();
  }
}
