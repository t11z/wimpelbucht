/*
 * The bay behind the title: the weather and the hour that it has right now, and on the beach everybody who lives there.
 * It is the same picture the game goes on with.
 */
import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { Actor, clamp } from '../actors.js';
import { Avatar } from '../avatar.js';
import { content } from '../content.js';
import { recipeOf } from '../game/about.js';
import { KINDS, LEAVES, lightAt, lyingOn, showers } from '../game/sky.js';
import { world } from '../kit.js';
import { heightAt } from '../land.js';
import { eye, stage } from '../scenery.js';
import { dress } from '../season.js';
import { calm, phone } from '../stage.js';
import { dressed } from '../voyage/choices.js';

/** The very first morning in a bay in which nobody has ever been. It is always a sunny one. */
const FIRST = { seed: 1, day: 1, time: 440 };
/** Where they stand together, at the end of the jetty: the first one in front. */
const SPOTS = [
  { x: 1.7, z: -5.2 },
  { x: 0.5, z: -6.5 },
  { x: 3, z: -6.4 },
  { x: 1.7, z: -7.7 },
];
/** The feet of the one in front, and the pixels that stay free below them. */
const FEET = new THREE.Vector3(SPOTS[0].x, heightAt(SPOTS[0].x, SPOTS[0].z), SPOTS[0].z + 0.3);
const FREE = 14;
/** What one looks at, and from where: over the jetty to the lighthouse, on an upright page a little closer. */
const LOOKS = {
  wide: { at: new THREE.Vector3(-1.2, 1.9, -13), yaw: 0.35, pitch: 0.1, dist: 19 },
  upright: { at: new THREE.Vector3(-1.5, 2.6, -13), yaw: 0.3, pitch: 0.12, dist: 21 },
};

export class View {
  runs = false;
  #last = 0;
  #clock = 0;
  #frames = 0;
  #figures = new Map();
  #falls = null;
  #sky = null;
  #mid = new THREE.Vector3();
  /** Pixels at the right and at the bottom that lie under the page. */
  #covered = [0, 0];

  constructor(shore) {
    this.shore = shore;
    this.group = new THREE.Group();
    stage.scene.add(this.group);
    addEventListener('resize', () => this.runs && this.#look());
  }

  sky(now) {
    const { seed, day, time } = now ?? FIRST;
    const key = [seed, day, time].join();
    if (key === this.#sky?.key) return;
    const { shore } = this;
    const { home } = content.start;
    const { season, date, weather } = rules.skyOver(content, { seed, day }, home);
    dress(shore.plants, {
      season,
      date,
      length: content.calendar.season,
      snow: lyingOn(content, { seed, day }, home),
    });
    const kind = KINDS[weather];
    this.#falls ??= showers(this.group);
    this.#falls.leaves.tint(LEAVES[season]);
    const { grey, fog, rain } = kind;
    Object.assign(stage.weather, { grey, fog, rain, season });
    const light = lightAt(time);
    Object.assign(shore, { dusk: Math.max(0, light), hour: time });
    stage.daylight(light);
    this.#sky = { key, kind, season };
  }

  /** Everybody who has been to the sewing room, as they look now. */
  async people(players) {
    const there = players.filter(({ about }) => about).slice(0, SPOTS.length);
    for (const [id, { avatar }] of this.#figures)
      if (!there.some((player) => player.id === id)) {
        avatar.root.removeFromParent();
        this.#figures.delete(id);
      }
    for (const [n, { id, about }] of there.entries()) {
      const spot = SPOTS[n];
      let figure = this.#figures.get(id);
      if (!figure) {
        const avatar = new Avatar();
        figure = { avatar, actor: new Actor(avatar), look: null };
        this.#figures.set(id, figure);
      }
      if (figure.look !== about.look) {
        figure.look = about.look;
        await figure.avatar.set(dressed(recipeOf(about)));
        this.group.add(figure.avatar.root);
      }
      // They look at whoever stands in front of the picture, each of them a little differently.
      figure.actor.place(spot.x, heightAt(spot.x, spot.z), spot.z, this.#way.yaw + (n % 2 ? -0.16 : 0.12));
    }
  }
  greet(id) {
    const actor = this.#figures.get(id)?.actor;
    if (!actor || actor.waveFrom >= 0) return;
    actor.wave(1.9);
    actor.feel('happy', 2.4);
  }

  get #way() {
    const [w, h] = stage.size;
    return w < h ? LOOKS.upright : LOOKS.wide;
  }
  cover(right, bottom) {
    this.#covered = [right, bottom];
  }
  /**
   * Stands in front of it, and drifts a little, as if one were at anchor. Nobody stands behind what one can tap: the
   * picture moves up until the feet of the one in front are to be seen.
   */
  #look() {
    const { at, yaw, pitch, dist } = this.#way;
    const drift = calm ? 0 : Math.sin(this.#clock * 0.11) * 0.045;
    const [right, bottom] = this.#covered;
    const { y, h } = eye.project(FEET);
    const under = bottom + FREE - (h - y - eye.now.frame[1] / 2);
    eye.stand(at, { yaw: yaw + drift, pitch, dist, frame: [right, 2 * Math.max(0, under)], pace: 2.2 });
  }

  run() {
    if (this.runs) return;
    this.runs = true;
    // Only somebody who already stands there sees what is covered.
    for (let n = 0; n < 2; n += 1) {
      this.#look();
      eye.jump();
    }
    this.#frame(0);
    const next = (t) => {
      if (!this.runs) return;
      requestAnimationFrame(next);
      const dt = clamp((t - this.#last) / 1000, 0.001, 0.05);
      this.#last = t;
      if (!document.hidden) this.#frame(dt);
    };
    requestAnimationFrame(next);
  }
  stop() {
    this.runs = false;
  }
  #frame(dt) {
    this.#clock += dt;
    this.#frames += 1;
    const { wind, rain, snow, leaves } = this.#sky.kind;
    const [t, blows] = [this.#clock, calm ? 0.4 : wind];
    world.uTime.value = t;
    world.uWind.value = blows;
    for (const { actor } of this.#figures.values()) actor.update(dt, { look: stage.camera.position, wind: blows });
    this.shore.move(t, dt, blows, eye);
    this.#look();
    eye.move(dt);
    const lens = stage.camera.position;
    const { at } = eye.now;
    this.#mid.set(lens.x + (at.x - lens.x) * 0.55, at.y + 5.2, lens.z + (at.z - lens.z) * 0.55);
    const blow = [wind * 0.8, wind * 0.3];
    // What falls has been falling for a while when one opens the page.
    const first = dt === 0 ? 9 : dt;
    this.#falls.rain.move(first, rain, blow, this.#mid);
    this.#falls.flakes.move(first, snow, blow, this.#mid);
    this.#falls.leaves.move(
      first,
      calm ? 0 : Math.max(this.#sky.season === 'autumn' ? 0.22 : 0, leaves),
      blow,
      this.#mid,
    );
    if (this.#frames % (phone ? 3 : 2) === 0) stage.shade();
    stage.draw(dt);
  }
  /** Takes everything away that the game brings along itself. */
  clear() {
    this.stop();
    this.group.removeFromParent();
    this.group.traverse((o) => o.geometry?.dispose());
    this.#figures.clear();
  }
}
