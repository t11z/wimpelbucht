/*
 * Weather, seasons and the time of day in the picture: drops, flakes and leaves around whoever looks, clouds
 * before the sun, fog, and the light of the hour (sky.js). What the weather is and how late it is, the rules say.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { dress } from '../season.js';
import { calm } from '../stage.js';
import { KINDS, LEAVES, lightAt, lyingOn, showers } from './sky.js';
import { content, store } from './store.js';

/** The sky over a place. */
export class Weather {
  /** The hour as the picture shows it, in minutes. It follows the clock of the rules. */
  shown = 0;
  place = null;
  now = { ...KINDS.sun };
  /** More than 1 while somebody waits for the evening. */
  hurry = 1;
  /** By how many minutes it gets dark earlier tonight, and how far that has come. A feast of lights needs the dark. */
  later = 0;
  ahead = 0;
  /** Shut off where a roof is, or where one looks into a house. */
  open = 1;

  constructor(game, scene) {
    this.game = game;
    Object.assign(this, showers(scene));
    this.mid = new THREE.Vector3();
  }

  /** What it is like over an island, by the rules. */
  over(island, ahead = 0) {
    return rules.skyOver(content, store.world, island, ahead);
  }
  /** How much snow lies on an island. */
  lying(island) {
    return lyingOn(content, store.world, island);
  }

  /** Looks at the world again. The bay gets the look of its day; now: at once, without the hours in between. */
  look({ now = false } = {}) {
    const { season, date } = this.over(content.start.home);
    const look = { season, date, length: content.calendar.season, snow: this.lying(content.start.home) };
    const key = Object.values(look).join();
    if (key !== this.key) {
      this.key = key;
      dress(this.game.shore.plants, look);
    }
    if (now) this.shown = store.clock;
    if (now) this.ahead = this.later;
    this.at(store.me.at, { now });
  }
  /** Over which island one is. */
  at(island, { now = false } = {}) {
    const { season, weather } = this.over(island);
    this.place = island;
    this.want = KINDS[weather];
    this.season = season;
    this.leaves.tint(LEAVES[season]);
    if (now) {
      Object.assign(this.now, this.want);
      for (const one of [this.rain, this.flakes, this.leaves]) one.much = 0;
      this.rain.much = this.want.rain;
      this.flakes.much = this.want.snow;
    }
    this.stale = true;
  }

  move(dt, eye) {
    const { game, now, want } = this;
    if (!want) return;
    // The weather changes slowly, when one sails from one island to another.
    const before = now.grey + now.fog * 3 + now.rain * 7;
    for (const key of Object.keys(now)) now[key] += clamp(want[key] - now[key], -dt * 0.22, dt * 0.22);
    now.wind += (want.wind - now.wind) * Math.min(1, dt * 0.8);
    game.wind = now.wind;
    // The hour follows what is done, quickly at first and slowly at last. The new day begins in the dark.
    const { clock } = store;
    if (clock < this.shown - 1) this.shown = clock;
    this.shown += Math.min(clock - this.shown, dt * Math.max(9, (clock - this.shown) * 0.42) * this.hurry);
    this.ahead += clamp(this.later - this.ahead, -dt * 45, dt * 45);
    // Where the law says so it looks as late as it wants, whatever the clock says.
    const { laws } = game;
    const own = lightAt(this.shown + this.ahead);
    const hour = own + (lightAt(laws.hour * 60) - own) * laws.late;
    // Where the Night sleeps by day it is dark at noon as well.
    const light = game.dark.move(hour, eye.now.at, Boolean(game.outside));
    const { morning } = game.dark;
    const { weather } = game.stage;
    if (
      this.stale ||
      morning !== game.stage.morning ||
      Math.abs(light - (this.light ?? 9)) > 0.004 ||
      Math.abs(before - (now.grey + now.fog * 3 + now.rain * 7)) > 1e-5 ||
      weather.season !== this.season
    ) {
      Object.assign(weather, { grey: now.grey, fog: now.fog, rain: now.rain * this.open, season: this.season });
      this.light = light;
      this.stale = false;
      game.stage.rouse(morning);
      game.daylight(light);
    }
    const outside = Boolean(game.outside);
    this.open = clamp(this.open + (outside ? dt * 1.5 : -dt * 4), 0, 1);
    const lens = eye.stage.camera.position;
    const { at } = eye.now;
    this.mid.set(at.x + (lens.x - at.x) * 0.45, at.y + 5.2, at.z + (lens.z - at.z) * 0.45);
    const blow = [now.wind * 0.8, now.wind * 0.3];
    this.rain.move(dt, now.rain * this.open, blow, this.mid);
    this.flakes.move(dt, Math.max(now.snow, laws.snow) * this.open, blow, this.mid, laws.fall);
    const falling = this.season === 'autumn' ? 0.22 : 0;
    this.leaves.move(
      dt,
      calm ? 0 : Math.max(falling * (this.place === content.start.home ? 1 : 0), now.leaves) * this.open,
      blow,
      this.mid.setY(at.y + 3.6),
    );
    game.sound.weather?.(
      now.rain * (0.35 + 0.65 * this.open),
      clamp((now.wind - 1.2) / 1.3, 0, 1) * (0.3 + 0.7 * this.open),
    );
  }
}
