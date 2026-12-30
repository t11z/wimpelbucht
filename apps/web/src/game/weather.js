/*
 * Weather, seasons and the time of day in the picture: drops, flakes and leaves around whoever looks, clouds
 * before the sun, fog, and the light of the hour. What the weather is and how late it is, the rules say.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { ink, world } from '../kit.js';
import { dress } from '../season.js';
import { calm, phone } from '../stage.js';
import { content, store } from './store.js';

/** grey: how thick the clouds are. rain, snow, leaves: how much of it is in the air. */
export const KINDS = {
  sun: { grey: 0, fog: 0, rain: 0, snow: 0, wind: 1, leaves: 0 },
  cloud: { grey: 0.68, fog: 0, rain: 0, snow: 0, wind: 1.1, leaves: 0 },
  rain: { grey: 0.92, fog: 0, rain: 1, snow: 0, wind: 1.3, leaves: 0 },
  wind: { grey: 0.2, fog: 0, rain: 0, snow: 0, wind: 2.5, leaves: 1 },
  fog: { grey: 0.55, fog: 1, rain: 0, snow: 0, wind: 0.45, leaves: 0 },
  snow: { grey: 0.6, fog: 0, rain: 0, snow: 1, wind: 0.8, leaves: 0 },
};
/** What the wind carries along. */
const LEAVES = {
  spring: ['#FFD6E4', '#FFF3F7', '#FFC3D8'],
  summer: ['#7CCB7F', '#5DBB78', '#A5D977'],
  autumn: ['#EA8A35', '#F2B632', '#D9573F'],
  winter: ['#FFFFFF', '#EAF2FF', '#FFFFFF'],
};

/** The light of the hour, for stage.daylight(): minutes since midnight, and what they look like. */
const HOURS = [
  [360, -0.8],
  [520, 0],
  [1020, 0],
  [1165, 1],
  [1290, 2],
];
export function lightAt(minutes) {
  if (minutes <= HOURS[0][0]) return HOURS[0][1];
  for (let n = 1; n < HOURS.length; n += 1) {
    const [[from, a], [to, b]] = [HOURS[n - 1], HOURS[n]];
    if (minutes < to) return a + ((b - a) * (minutes - from)) / (to - from);
  }
  return 2;
}

/* ------------------------------------------------------------------ what falls and flies */

const VERTEX = /* glsl */ `
  attribute vec4 seed; uniform vec3 uBox; uniform vec3 uMoved; uniform vec3 uMid; uniform vec3 uAlong; uniform float uTime;
  varying vec2 vAt; varying float vPick; varying float vFade;
  void main() {
    vec3 p = mod(seed.xyz * uBox + uMoved * (0.82 + 0.36 * seed.w) - uMid, uBox) - 0.5 * uBox;
    vFade = smoothstep(0.5, 0.44, abs(p.x / uBox.x)) * smoothstep(0.5, 0.44, abs(p.z / uBox.z));
    #if KIND > 0
      p.x += sin(uTime * (0.8 + seed.w) + seed.x * 40.0) * 0.35; p.z += cos(uTime * (0.7 + seed.w) + seed.y * 40.0) * 0.35;
    #endif
    vec3 at = uMid + p;
    vec3 look = normalize(cameraPosition - at);
    vFade *= smoothstep(1.2, 3.4, distance(cameraPosition, at));
    #if KIND == 0
      vec3 along = normalize(uAlong); vec3 side = normalize(cross(along, look));
      at += side * position.x * 0.021 + along * position.y * (0.42 + 0.3 * seed.w);
    #elif KIND == 1
      vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), look)); vec3 up = cross(look, side);
      at += (side * position.x + up * position.y) * (0.06 + 0.06 * seed.w);
    #else
      float a = uTime * (1.4 + 2.2 * seed.w) + seed.x * 50.0;
      vec3 side = vec3(cos(a), 0.4 * sin(a * 1.3), sin(a)); vec3 up = normalize(vec3(-sin(a) * 0.7, cos(a * 0.7), cos(a) * 0.7));
      at += (side * position.x + up * position.y) * (0.13 + 0.08 * seed.w);
    #endif
    vAt = position.xy * 2.0; vPick = seed.w;
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }`;
const FRAGMENT = /* glsl */ `
  uniform vec3 uTone[3]; uniform vec3 uLit; uniform float uMuch;
  varying vec2 vAt; varying float vPick; varying float vFade;
  void main() {
    float there = vFade * min(1.0, uMuch * 1.6);
    #if KIND == 0
      vec3 color = uTone[0]; there *= 0.62 * (1.0 - smoothstep(0.6, 1.0, abs(vAt.y)));
    #elif KIND == 1
      vec3 color = uTone[0]; float r = length(vAt); there *= 1.0 - smoothstep(0.72, 1.0, r);
    #else
      vec3 color = vPick < 0.33 ? uTone[0] : vPick < 0.66 ? uTone[1] : uTone[2];
      if (abs(vAt.x) > 0.62 * (1.0 - vAt.y * vAt.y)) discard;
    #endif
    if (there < 0.01) discard;
    gl_FragColor = vec4(color * mix(uLit, vec3(1.0), 0.15), there);
    #include <colorspace_fragment>
  }`;

class Shower {
  moved = new THREE.Vector3();
  much = 0;
  constructor(scene, kind, { many, box, speed }) {
    this.many = Math.round(many * (phone ? 0.55 : 1) * (calm ? 0.4 : 1));
    this.speed = speed;
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3),
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    let s = 1234 + kind * 77;
    const roll = () => (s = (s * 16807) % 2147483647) / 2147483647;
    geometry.setAttribute(
      'seed',
      new THREE.InstancedBufferAttribute(Float32Array.from({ length: this.many * 4 }, roll), 4),
    );
    this.uniforms = {
      uBox: { value: new THREE.Vector3(...box) },
      uMoved: { value: this.moved },
      uMid: { value: new THREE.Vector3() },
      uAlong: { value: new THREE.Vector3(0, -1, 0) },
      uTone: { value: [0, 1, 2].map(() => new THREE.Color('#FFFFFF')) },
      uMuch: { value: 0 },
      uTime: world.uTime,
      uLit: world.uLit,
    };
    const material = new THREE.ShaderMaterial({
      defines: { KIND: kind },
      uniforms: this.uniforms,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  tint(tones) {
    this.uniforms.uTone.value.forEach((color, n) => color.copy(ink(tones[n % tones.length])));
  }
  /** want: how much is to be there now, 0 to 1. wind: in metres per second, as [x, z]. down: −1 if it falls upwards. */
  move(dt, want, [wx, wz], mid, down = 1) {
    this.much += clamp(want - this.much, -dt * 0.9, dt * 0.5);
    this.mesh.visible = this.much > 0.01;
    if (!this.mesh.visible) return;
    this.uniforms.uMuch.value = this.much;
    this.mesh.geometry.instanceCount = Math.max(1, Math.round(this.many * Math.min(1, this.much)));
    const [side, fall] = this.speed;
    const along = this.uniforms.uAlong.value.set(wx * side, -fall * down, wz * side);
    this.moved.addScaledVector(along, dt);
    this.uniforms.uMid.value.copy(mid);
  }
}

/* ------------------------------------------------------------------ the sky over a place */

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
    this.rain = new Shower(scene, 0, { many: 1500, box: [30, 13, 30], speed: [2.6, 15] });
    this.rain.tint(['#E4F2FF']);
    this.flakes = new Shower(scene, 1, { many: 1100, box: [28, 13, 28], speed: [0.9, 1.35] });
    this.flakes.tint(['#FFFFFF']);
    this.leaves = new Shower(scene, 2, { many: 170, box: [30, 9, 30], speed: [3.4, 0.55] });
    this.mid = new THREE.Vector3();
  }

  /** What it is like over an island, by the rules. */
  over(island, ahead = 0) {
    return rules.skyOver(content, store.world, island, ahead);
  }
  /** How much snow lies on an island. It grows with every snowy day and shrinks in the sun, and never quite goes away in winter. */
  lying(island) {
    const { season, date, weather } = this.over(island);
    if (season !== 'winter') return 0;
    let much = 0.5;
    for (
      let ahead = Math.max(1 - Math.min(date, content.calendar.season), 1 - store.world.day);
      ahead <= 0;
      ahead += 1
    ) {
      const kind = this.over(island, ahead).weather;
      much = clamp(much + (kind === 'snow' ? 0.45 : kind === 'sun' ? -0.07 : 0), 0.46, 1);
    }
    return weather === 'snow' ? Math.max(much, 0.85) : much;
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
    const light = own + (lightAt(laws.hour * 60) - own) * laws.late;
    const { weather } = game.stage;
    if (
      this.stale ||
      Math.abs(light - (this.light ?? 9)) > 0.004 ||
      Math.abs(before - (now.grey + now.fog * 3 + now.rain * 7)) > 1e-5 ||
      weather.season !== this.season
    ) {
      Object.assign(weather, { grey: now.grey, fog: now.fog, rain: now.rain * this.open, season: this.season });
      this.light = light;
      this.stale = false;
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
