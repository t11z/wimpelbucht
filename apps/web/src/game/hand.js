/*
 * What one holds in the hand: one of the goods, taken out of the store. It is there wherever one goes, and each thing can
 * do something, most of it for fun. What it does is in uses.js, and how one holds it in held.js. While both hands are
 * needed for something else it is put away for a moment, and comes back by itself. The button in the corner also puts away
 * the can, the basket or the seeds, as long as one goes round with any of them.
 */
import * as THREE from 'three';
import { ease } from '../actors.js';
import { Doings } from './doings.js';
import { held, holdAt, WAYS } from './held.js';
import { sign, ware } from './pictures.js';
import { store } from './store.js';
import { usesOf } from './uses.js';
import { count } from './words.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
/** For so many seconds one can take another one of what one has just eaten. */
const AGAIN = 9;
const $ = (id) => document.getElementById(id);

export class Hand {
  /** Which of the goods is shown, what it can do, and how much of it is there from 0 to 1. */
  shown = null;
  mine = null;
  there = 0;
  /** What goes on with it: { s, long, step, end, still }. */
  act = null;
  /** Other arms than those with which one carries it, first the left one. */
  arms = null;
  /** Where it is instead of in the hand: { at: () => point, k: from 0 to 1 }. And how it is turned, and how large. */
  lift = { at: null, k: 0 };
  tilt = V();
  size = 1;
  squash = 1;
  spin = 0;
  /** What has just been eaten, for a while. */
  again = null;
  /** What one looks at meanwhile. */
  look = null;
  /** How often it has been used since one took it. */
  uses = 0;
  /** Is there somebody to give advice to? */
  tells = true;

  /** box: where the button goes, or null for a hand without one. */
  constructor(game, box = $('hand')) {
    this.game = game;
    this.doings = new Doings(game, () => game.chapter);
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.root.visible = false;
    game.scene.add(this.root);
    this.box = box;
    this.box?.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (!button) return;
      game.sound.unlock();
      if (button.dataset.do === 'stow') this.stow();
      else this.use();
    });
  }
  get you() {
    return this.game.actors.you;
  }
  get id() {
    return store.me?.hand ?? null;
  }
  get flurry() {
    return this.doings.flurry;
  }
  /** The can, the basket or the seeds, while one goes round with them. */
  get tool() {
    return this.game.chapter?.round?.tool ?? null;
  }
  /** On foot, and nothing else to do. */
  get isHere() {
    return Boolean(this.game.chapter?.walk);
  }

  /* ---------------------------------------------------------------- what the buttons do */

  /** Takes something out of the store. What was in the hand goes back there. */
  take(good) {
    this.stop();
    const { ok } = this.game.chapter.attempt({ do: 'carry', good });
    if (!ok) return false;
    this.game.noise.pick();
    this.again = null;
    return true;
  }
  stow() {
    if (this.tool) {
      this.game.chapter.round.stop();
      this.game.noise.put();
      return;
    }
    if (!this.id) return;
    this.stop();
    if (this.game.chapter.attempt({ do: 'carry', good: null }).ok) this.game.noise.put();
    this.again = null;
  }
  /** What one can do with it. With an empty hand one looks for something in the store. */
  use() {
    const { game } = this;
    if (this.tool) {
      this.stow();
      return;
    }
    if (!this.isHere || !this.free) return;
    if (!this.id) {
      if (this.again) this.take(this.again.id);
      else game.chapter.act('store');
      return;
    }
    if (this.act && !this.mine.stops) return;
    if (this.mine.use() !== false) this.uses += 1;
  }
  /** What the others have to know about it: 1 as long as it is on, or how often it has been used. */
  get used() {
    const { mine } = this;
    if (!mine || this.shown !== this.id) return 0;
    return 'on' in mine ? Number(mine.on) : this.uses;
  }
  /** Goes on for so many seconds: step(s, k, dt), with k from 0 to 1. end(done) comes in any case. still: walking ends it. */
  play(long, step, end = () => {}, { still = false } = {}) {
    this.stop();
    this.act = { s: 0, long, step, end, still };
  }
  stop(done = false) {
    const { act } = this;
    if (!act) return;
    this.act = null;
    act.end(done);
    this.rest();
  }
  /** Back to how one carries it. */
  rest() {
    this.arms = null;
    this.lift.at = null;
    this.tilt.set(0, 0, 0);
    this.size = 1;
    this.look = null;
  }
  /** Shakes from head to toe for a moment. */
  shiver(seconds) {
    const { you } = this;
    this.doings.run(
      (s) => {
        you.twist = s < seconds ? 0.1 * Math.sin(s * 44) * (1 - s / seconds) : 0;
        return s < seconds;
      },
      () => (you.twist = 0),
    );
  }
  /** It has been eaten. */
  gone() {
    const { id } = this;
    if (!store.act({ do: 'eat' }).ok) return;
    this.there = 0;
    if ((store.reach[id] ?? 0) > 0) this.again = { id, until: this.game.clock + AGAIN };
  }

  /* ---------------------------------------------------------------- places */

  /** A point as the child sees it: to its right hand, upwards from its feet, and to the front. */
  from(side, up, front) {
    const { at, turn, twist, rise } = this.you;
    const [s, c] = [Math.sin(turn + twist), Math.cos(turn + twist)];
    return V(at.x + side * c + front * s, at.y + rise + up, at.z - side * s + front * c);
  }
  /** In front of the mouth. The faces are not all the same size. */
  get mouth() {
    return this.from(0, this.you.figure.height * 0.7, 0.36);
  }
  get head() {
    return this.from(0, this.you.figure.height + 0.02, 0);
  }

  /* ---------------------------------------------------------------- every picture */

  /** Another thing in the hand. */
  change(id) {
    this.stop();
    this.mine?.clear?.();
    this.rest();
    Object.assign(this, { squash: 1, spin: 0 });
    this.uses = 0;
    this.lift.k = 0;
    this.root.rotation.set(0, 0, 0);
    this.root.clear();
    this.shown = id;
    this.mine = null;
    this.model = null;
    if (!id) return;
    this.mine = usesOf(id, this);
    this.model = this.mine.model ?? held(id);
    this.root.add(this.model.group);
  }
  /** The arms it needs, first the left one. */
  get wants() {
    return this.arms ?? this.mine?.arms?.() ?? WAYS[this.mine?.how ?? this.model?.how];
  }
  /** Are the hands free for it? */
  get free() {
    const { you, game } = this;
    const { chapter } = game;
    const { walk, reaper, busy } = chapter;
    if (
      walk.away ||
      busy === 'talk' ||
      busy === 'night' ||
      busy === 'play' ||
      chapter.jobs?.on ||
      game.guide?.map?.open
    )
      return false;
    if (
      you.load ||
      you.keys ||
      you.leap ||
      you.lie ||
      you.give ||
      you.stir ||
      you.aim !== null ||
      you.peerFrom >= 0 ||
      you.rollFrom > you.t - 1.2
    )
      return false;
    // The basket hangs from the left arm, and everything else needs the right one too.
    const { tool } = this;
    if (tool && (tool !== reaper?.basket || tool.busy)) return false;
    return !(reaper?.basket.there > 0 && this.wants?.[0]);
  }
  move(dt) {
    const { game } = this;
    const here = this.isHere;
    if (this.again && (this.again.until < game.clock || this.id)) this.again = null;
    const id = here ? this.id : null;
    if (id !== this.shown) {
      // The old thing goes away first, then the new one comes.
      if (this.shown && this.there > 0 && here) this.there = Math.max(0, this.there - dt * 9);
      else {
        this.there = 0;
        if (this.owns) this.leave();
        this.change(id);
      }
    }
    if (!here) {
      this.root.visible = false;
      if (this.box) this.box.hidden = true;
      return;
    }
    this.doings.move(dt);
    const free = this.free;
    const stays = this.shown && this.shown === id && free;
    if (!free && this.act) this.stop();
    if (stays) this.there = clamp(this.there + dt * 6);
    else if (this.shown) this.there = clamp(this.there - dt * 8);
    this.root.visible = this.there > 0 && Boolean(this.model);
    this.paint(free);
    if (!this.root.visible) {
      this.mine?.hide?.();
      if (this.owns) this.leave();
      return;
    }
    const { act } = this;
    if (act) {
      act.s += dt;
      if (act.still && game.chapter.walk.speed > 0.6) this.stop();
      else {
        act.step(act.s, clamp(act.s / act.long), dt);
        if (act.s >= act.long && this.act === act) this.stop(true);
      }
    }
    if (this.shown !== this.id) return;
    this.mine.move?.(dt);
    this.hold(dt);
  }
  /** The arms are ours only as long as we hold something, and nobody else gets to keep them that way. */
  leave() {
    this.owns = false;
    // Whoever has a tool by now has got their arms from that.
    Object.assign(this.you, { arms: this.tool ? this.you.arms : [null, null], twist: 0, rise: 0 });
  }
  hold(dt) {
    const { you, model, mine } = this;
    const how = mine.how ?? model.how;
    const [left, right] = this.wants;
    this.owns = true;
    you.arms[0] = this.there > 0.3 ? left : null;
    you.arms[1] = this.there > 0.3 ? right : null;
    const at = holdAt(you, { ...model, how });
    const { lift } = this;
    lift.k += ((lift.at ? 1 : 0) - lift.k) * ease(lift.at ? 14 : 9, dt);
    if (lift.at) lift.last = lift.at();
    if (lift.k > 0.002 && lift.last) at.lerp(lift.last, lift.k);
    this.root.position.copy(at);
    const { root } = this;
    root.rotation.y = you.turn + you.twist + this.spin;
    root.rotation.x += (this.tilt.x + 0.06 * you.stride * Math.sin(you.phase) - root.rotation.x) * ease(14, dt);
    root.rotation.z += (this.tilt.z - root.rotation.z) * ease(14, dt);
    const s = Math.max(0.01, back(this.there)) * this.size;
    root.scale.setScalar(s);
    root.scale.y *= this.squash;
  }
  /* ---------------------------------------------------------------- the button in the corner */

  paint(free) {
    const { box, id, mine, again, game } = this;
    if (!box) return;
    const { busy } = game.chapter;
    const show = !['talk', 'night', 'play'].includes(busy) && !document.body.classList.contains('is-telling');
    box.hidden = !show;
    if (!show) return;
    const { tool } = this;
    const label = id && mine && this.shown === id ? mine.label() : again ? 'Noch eins' : '';
    const key = tool ? tool.name : [id, label, again?.id, free && !(this.act && !mine?.stops)].join();
    if (key === this.painted) return;
    this.painted = key;
    const off = free && !(this.act && !mine?.stops) ? '' : ' aria-disabled="true"';
    const name = (good) => count(good, 1).replace(/^1 /, '');
    if (tool)
      box.innerHTML = `<button type="button" class="use-it is-tool" data-do="stow" aria-label="${tool.name} weglegen (Taste Q)" title="${tool.name} weglegen (Q)">${sign(tool.icon)}<b>Weglegen</b></button>`;
    else if (id)
      box.innerHTML = `<button type="button" class="use-it" data-do="use"${off} aria-label="${name(id)}: ${label} (Taste F)" title="${name(id)}: ${label} (F)">${ware(id)}<b>${label}</b></button><button type="button" class="put-away" data-do="stow" aria-label="Wegstecken (Taste Q)" title="Wegstecken (Q)">${sign('shut')}</button>`;
    else if (again)
      box.innerHTML = `<button type="button" class="use-it" data-do="use" aria-label="${name(again.id)}: noch eins (Taste F)" title="Noch eins (F)">${ware(again.id)}<b>Noch eins</b></button>`;
    else
      box.innerHTML = `<button type="button" class="use-it is-empty" data-do="use" aria-label="Etwas in die Hand nehmen (Taste F)" title="Etwas in die Hand nehmen (F)">${sign('hand')}</button>`;
  }
  /** One goes somewhere else. */
  clear() {
    this.stop();
    this.mine?.clear?.();
    this.doings.clear();
    this.there = 0;
    this.root.visible = false;
    if (this.owns) this.leave();
    this.change(null);
    if (this.box) this.box.hidden = true;
    this.painted = '';
  }
}
