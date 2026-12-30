/*
 * One draws a tool over the plants, with the mouse or with a finger. It is taken from its sign (tag.js), and whatever it
 * comes over gets a ring if it needs this tool. The child goes there and does it (tending.js). Nothing else is touched, and
 * only what grows in the garden or on the field where the signs hang. Once the finger is off the page the tool is gone, so
 * nobody ever has to switch anything off. From the moment the signs hang there the camera stands still, until one walks away.
 */
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { Kit, ring, sweep } from '../kit.js';
import { overlook } from './overlook.js';
import { sign, ware } from './pictures.js';
import { content, store } from './store.js';
import { STEEP } from './walk.js';

/** So far a finger moves before it is no tap any more, and so close together one looks where it has been. Pixels. */
const [STARTS, STEP] = [6, 9];
/** A tool floats a little above what holds it, so that one sees what is below. Pixels. */
const ABOVE = { touch: 60, mouse: 26 };
/** How far a bed reaches around its middle and a plant around its stem, in metres, and the least of it on the page. */
const [BED, STEM, LEAST] = [0.56, 0.36, { touch: 22, mouse: 12 }];
/** From one row of beds to the next one. Metres. */
const ROWS = 1.42;
/** How close and how far one can take the camera while it stands still. Metres. */
const FAR = [3.6, 17];
const TONES = {
  can: ['#C6EEFF', '#5DBBE8', 0, 0.9],
  basket: ['#FFE68C', '#FFB62A', 0, 1],
  bag: ['#DDF8B0', '#8CCB5E', 0, 0.9],
};
const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;

/** A frame with round corners, for a row or a whole field. wide, deep: how far it reaches to each side. */
function frame(wide, deep, thick) {
  const r = Math.min(deep, 0.42);
  const points = [];
  const corners = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];
  corners.forEach(([x, z], n) => {
    for (let i = 0; i <= 4; i += 1) {
      const a = ((n * 90 + i * 22.5) * Math.PI) / 180;
      points.push([x * (wide - r) + r * Math.cos(a), 0, z * (deep - r) + r * Math.sin(a)]);
    }
    // The long sides stay straight.
    const [fx, , fz] = points.at(-1);
    const [nx, nz] = corners[(n + 1) % 4];
    const a = ((n + 1) * 90 * Math.PI) / 180;
    const [tx, tz] = [nx * (wide - r) + r * Math.cos(a), nz * (deep - r) + r * Math.sin(a)];
    const parts = Math.floor(Math.hypot(tx - fx, tz - fz) / 0.6);
    for (let i = 1; i < parts; i += 1) points.push([fx + ((tx - fx) * i) / parts, 0, fz + ((tz - fz) * i) / parts]);
  });
  return sweep(points, thick, { closed: true, caps: false, rows: 110, seg: 7 });
}
/** Is a point within a figure with four corners, however that is turned? */
function within(p, corners) {
  let side = 0;
  for (let i = 0; i < corners.length; i += 1) {
    const [a, b] = [corners[i], corners[(i + 1) % corners.length]];
    const s = Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
    if (s && side && s !== side) return false;
    side ||= s;
  }
  return true;
}

export class Strokes {
  /** The tool one draws with: { tool, what, patch, deed, pointer, touch, x, y, from, area, on, out, many, left }. */
  now = null;
  /** The garden or the field whose signs somebody has asked for, see Place.patch in ashore.js. */
  patch = null;
  /** Does the camera stand still? */
  holds = false;
  /** All rings there are, by the tool, the plant and whether it is marked. */
  rings = new Map();
  shapes = new Map();

  /** done(): the signs have done what they were there for. */
  constructor(game, { walk, round, tag, done }) {
    Object.assign(this, { game, walk, round, tag, done });
    this.root = new THREE.Group();
    game.scene.add(this.root);
    this.box = document.createElement('div');
    this.box.className = 'draws';
    this.box.hidden = true;
    document.getElementById('pops').append(this.box);
  }

  /* ---------------------------------------------------------------- the signs hang there */

  /** Somebody has asked what there is to do in a garden or on a field. */
  open(patch, touch) {
    this.patch = patch;
    this.hold(true);
    // Whoever draws has to see everything there is to draw over.
    const all = this.offered(patch.offer()).flatMap(([tool, what]) => this.of(tool, what));
    overlook(this.game, this.walk, { all, area: patch.area, touch });
  }
  close() {
    this.patch = null;
  }
  /** One walks away, or does something else. The camera has some way to go back to the child. */
  loosen() {
    if (!this.holds) return;
    this.hold(false);
    this.walk.slow = 1;
  }
  /** On a small page the plants need the room that the slip of paper takes. */
  hold(on) {
    this.holds = on;
    document.body.classList.toggle('is-tending', on);
  }
  /** As long as it stands still, whoever turns the picture turns it around the plants. */
  drag(dx, dy) {
    const { want } = this.game.eye;
    this.walk.drag(dx, 0);
    want.yaw = this.walk.angle.yaw;
    want.pitch = clamp(want.pitch + dy * 0.004, ...STEEP);
  }
  zoom(k) {
    const { want } = this.game.eye;
    want.dist = clamp(want.dist * k, ...FAR);
  }
  /** The tools among the signs: [[tool, what]]. */
  offered({ buttons = [] } = {}) {
    return buttons.filter(({ tool }) => tool).map(({ tool }) => tool.split(':'));
  }
  /** All that needs this tool in the garden or on the field one has asked about. */
  of(tool, what = null, patch = this.patch?.patch) {
    return this.round.all(tool, what).filter((one) => one.patch === patch);
  }

  /* ---------------------------------------------------------------- a stroke */

  /** A finger comes down on the sign of a tool. */
  press(button, { clientX: x, clientY: y, pointerId, pointerType }) {
    const patch = this.tag.one?.patch;
    if (this.now || !patch) return false;
    const [tool, what = null] = button.dataset.tool.split(':');
    const touch = pointerType !== 'mouse';
    const { left, right, top, bottom } = button.getBoundingClientRect();
    this.now = {
      tool,
      what,
      patch,
      deed: button.dataset.do,
      touch,
      pointer: pointerId,
      x,
      y,
      from: [x, y],
      area: { left, right, top, bottom },
      on: false,
      out: false,
      many: 0,
      left: this.has(tool, what),
    };
    return true;
  }
  /** How many plants there is something for in the bag. For a whole field there is always enough. */
  has(tool, what) {
    if (tool !== 'bag' || content.crops[what]) return Infinity;
    return store.reach[what] - this.round.list.filter((mark) => mark.tool === tool && mark.what === what).length;
  }
  /** The finger moves, and in one step it may have come over several of them. */
  draw({ clientX: x, clientY: y, pointerId }) {
    const { now } = this;
    if (now?.pointer !== pointerId) return;
    if (!now.on) {
      if (Math.hypot(x - now.from[0], y - now.from[1]) < STARTS) return;
      now.on = true;
      this.tag.box.classList.add('is-drawn');
      this.icon();
      this.game.noise.tick();
    }
    const [dx, dy] = [x - now.x, y - now.y];
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / STEP));
    for (let i = 1; i <= steps; i += 1) this.pass(now.x + (dx * i) / steps, now.y + (dy * i) / steps);
    Object.assign(now, { x, y });
    this.box.style.transform = `translate(${x.toFixed(1)}px, ${(y - ABOVE[now.touch ? 'touch' : 'mouse']).toFixed(1)}px)`;
  }
  /** What one has in the hand, as a picture on the page. */
  icon() {
    const { tool, what, left } = this.now;
    const good = content.goods[what] ? what : Object.keys(content.crops[what]?.gives ?? {})[0];
    const picture = good ? ware(good) : sign(tool);
    this.box.className = `draws is-${tool}`;
    this.box.innerHTML = `<i>${picture}</i>${left < Infinity ? `<b>${left}</b>` : ''}`;
    this.box.hidden = false;
  }
  pass(x, y) {
    const { now, game } = this;
    const { left, right, top, bottom } = now.area;
    // What lies below the sign itself is not meant, unless one comes back to it.
    now.out ||= x < left || x > right || y < top || y > bottom;
    if (!now.out || !now.left) return;
    const one = this.under(x, y);
    if (!one || !this.round.add(now.tool, one.id, now.what)) return;
    now.many += 1;
    now.left -= 1;
    one.nod?.();
    game.noise.mark(now.many - 1);
    game.lessons.knows('draw');
    if (now.left < Infinity) this.box.querySelector('b').textContent = now.left;
    this.box.classList.remove('is-hit');
    void this.box.offsetWidth;
    this.box.classList.add('is-hit');
  }
  /** What lies below the finger, of all that needs this tool. What stands in front goes before what it hides. */
  under(x, y) {
    const { now, game } = this;
    const { eye } = game;
    const { yaw, pitch } = eye.now;
    const [rx, rz] = [Math.cos(yaw), -Math.sin(yaw)];
    const least = LEAST[now.touch ? 'touch' : 'mouse'];
    let best = null;
    for (const one of this.of(now.tool, now.what, now.patch)) {
      if (one.wide) {
        const high = one.low + 0.45 * one.tall;
        const corners = [
          [1, 1],
          [1, -1],
          [-1, -1],
          [-1, 1],
        ].map(([u, v]) =>
          eye.project({
            x: one.x + u * one.wide[0] + v * one.deep[0],
            y: high,
            z: one.z + u * one.wide[1] + v * one.deep[1],
          }),
        );
        if (!corners.some(({ behind }) => behind) && within({ x, y }, corners)) return one;
        continue;
      }
      const foot = eye.project({ x: one.x, y: one.low, z: one.z });
      if (foot.behind) continue;
      const aside = eye.project({ x: one.x + rx, y: one.low, z: one.z + rz });
      const metre = Math.hypot(aside.x - foot.x, aside.y - foot.y);
      const top = foot.y - one.tall * metre * Math.cos(pitch);
      const flat = metre * Math.sin(pitch);
      const [wide, low] = [Math.max(least, BED * metre), Math.max(least, BED * flat)];
      const high = one.tall > 0.3 ? Math.max(least, STEM * metre) : low;
      const off = Math.hypot((x - foot.x) / wide, y > foot.y ? (y - foot.y) / low : y < top ? (top - y) / high : 0);
      if (off >= 1) continue;
      const rank = off - (0.3 * (foot.y - y)) / Math.max(1, ROWS * flat);
      if (!best || rank < best.rank) best = { one, rank };
    }
    return best?.one ?? null;
  }
  /** The finger is off the page, or something has come between. */
  lift({ pointerId, type }) {
    const { now, game } = this;
    if (now?.pointer !== pointerId) return;
    this.drop();
    if (!now.on && type === 'pointerup') {
      // Whoever only touches the tool wants it for the one plant that is meant.
      game.act(...now.deed.split(':'));
      game.lessons.touched(now.tool, now.what);
      return;
    }
    // Nothing was marked, so the signs come back.
    if (now.many) this.done();
  }
  drop() {
    this.now = null;
    this.box.hidden = true;
    this.tag.box.classList.remove('is-drawn');
  }

  /* ---------------------------------------------------------------- every picture */

  move(dt, t) {
    if (this.now && this.game.chapter.busy) this.drop();
    for (const one of this.rings.values()) one.on = false;
    const { list } = this.round;
    for (const key of new Set(list.map(({ tool, what }) => `${tool}:${what ?? ''}`))) {
      const [tool, what] = key.split(':');
      const marked = new Set(list.filter((mark) => mark.tool === tool).map(({ id }) => id));
      for (const one of this.round.all(tool, what || null)) if (marked.has(one.id)) this.ring(tool, one, true);
    }
    // As long as the signs hang there one sees which plant asks for which of them.
    const { now, patch } = this;
    const asks = now ? [[now.tool, now.what, now.patch]] : patch ? this.offered(this.tag.offer ?? {}) : [];
    const seen = new Set();
    for (const [tool, what, where] of asks) {
      if (seen.has(tool)) continue;
      seen.add(tool);
      for (const one of this.of(tool, what, where)) if (!this.round.has(tool, one.id)) this.ring(tool, one, false);
    }
    for (const [key, one] of this.rings) {
      one.k = clamp(one.k + dt * (one.on ? 6 : -5), 0, 1);
      if (!one.k && !one.on) {
        one.mesh.removeFromParent();
        this.rings.delete(key);
        continue;
      }
      const beat = one.bold ? 1 + 0.03 * Math.sin(t * 7 + one.n) : 1;
      const size = Math.max(0.01, one.on ? back(one.k) : one.k) * beat;
      one.mesh.scale.set(size, one.bold ? size : 1, size);
    }
  }
  /** Something wears its ring in this picture. bold: it is marked. */
  ring(tool, one, bold) {
    const key = `${tool} ${one.id} ${bold}`;
    const old = this.rings.get(key);
    if (old) {
      old.on = true;
      return;
    }
    const mesh = new THREE.Mesh(...this.shape(tool, one, bold));
    mesh.position.set(one.x, one.low + (bold ? 0.035 : 0.02), one.z);
    mesh.rotation.y = one.turn ?? 0;
    this.root.add(mesh);
    this.rings.set(key, { mesh, bold, k: 0, on: true, n: this.rings.size });
  }
  shape(tool, { wide, deep }, bold) {
    const size = wide ? [wide, deep].map(([x, z]) => Math.hypot(x, z).toFixed(2)) : [];
    const key = [tool, bold, ...size].join();
    if (!this.shapes.has(key)) {
      const thick = bold ? 0.042 : 0.017;
      const line = wide ? frame(...size.map(Number), thick) : ring(0.47, thick, 44, 7).rotateX(-Math.PI / 2);
      const { geometry, material } = new Kit().add(line.scale(1, 0.4, wide ? 1 : 0.94), TONES[tool]).mesh();
      this.shapes.set(key, [geometry, material]);
    }
    return this.shapes.get(key);
  }
  /** One goes somewhere else. */
  clear() {
    if (this.now) this.drop();
    this.close();
    this.hold(false);
    this.root.clear();
    this.rings.clear();
  }
}
