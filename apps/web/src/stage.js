/* The stage of every page of Wimpelbucht: renderer, sun, time of day, and a frame rate that holds. */
import * as THREE from 'three';
import { glassy, ink, quality, world } from './kit.js';
import { sky } from './land.js';

export const phone = matchMedia('(pointer: coarse)').matches;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
quality.detail = phone ? 0.68 : 1;

export const TIMES = [
  {
    top: '#6FBFFF',
    bottom: '#D6EFFF',
    sun: '#FFD24A',
    sea: '#58B8E0',
    deep: '#3F9FD0',
    shallow: '#9BE0EC',
    air: '#D3ECFF',
    lit: [1, 1, 1],
    dark: [1, 1, 1],
    lamp: 0,
    stars: 0,
    from: [-14, 26, 20],
    disc: [-0.8, 0.17, -0.573],
  },
  {
    top: '#5A4BA0',
    bottom: '#FFA57A',
    sun: '#FF8A4A',
    sea: '#8377C0',
    deep: '#6359A6',
    shallow: '#C39BC9',
    air: '#D98F98',
    lit: [1, 0.76, 0.64],
    dark: [0.56, 0.45, 0.8],
    lamp: 0.85,
    stars: 0,
    from: [-25, 15, 12],
    disc: [-0.78, 0.075, -0.62],
  },
  {
    top: '#121A4A',
    bottom: '#33429A',
    sun: '#FFF3C4',
    sea: '#24327A',
    deep: '#1A2560',
    shallow: '#4A5CB4',
    air: '#2C3A8C',
    lit: [0.36, 0.44, 0.9],
    dark: [0.17, 0.21, 0.54],
    lamp: 1,
    stars: 1,
    from: [12, 26, 12],
    disc: [-0.45, 0.42, -0.78],
  },
];

/** Early in the morning, when the sun has just come up on the other side. daylight(-1) is this, 0 the full day. */
const DAWN = {
  top: '#7FA6EC',
  bottom: '#FFD9BE',
  sun: '#FFE08A',
  sea: '#78B4DA',
  deep: '#5B97CC',
  shallow: '#BFE3E8',
  air: '#F2DAD2',
  lit: [1, 0.93, 0.85],
  dark: [0.86, 0.82, 0.99],
  lamp: 0.3,
  stars: 0,
  from: [20, 17, 15],
  disc: [0.86, 0.13, -0.5],
};
/** By day the seasons have a sky of their own. */
const SKIES = {
  spring: { top: '#7AC8FF', bottom: '#E4F5FF', sea: '#5FBEDF' },
  summer: {},
  autumn: { top: '#6DB4F0', bottom: '#E3F0F8', air: '#D9E8F2', sea: '#5CABCB', deep: '#4592BE' },
  winter: { top: '#9BC3EC', bottom: '#ECF3FC', air: '#DFEAF8', sea: '#74AFD0', deep: '#5E99C2', shallow: '#BCDFEA' },
};

export class Stage {
  /** reach: half the width of the ground that gets shadows. */
  constructor(canvas, { reach = 21, fov = 44, upright = 54 } = {}) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(fov, 1, 0.2, 400);
    this.fov = [fov, upright];
    glassy(this.renderer, this.scene);
    const sun = new THREE.DirectionalLight(0xffffff, Math.PI);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(phone ? 1536 : 2048);
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 90 });
    // As little as possible: with more of it the shadow of a small thing begins beside it, and the thing seems to hover.
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = phone ? 0.026 : 0.02;
    Object.assign(this, { reach, bias: sun.shadow.normalBias });
    this.sun = sun;
    this.sunFrom = new THREE.Vector3();
    this.scene.add(sun, sun.target);
    world.uBend.value = 0.0022;
    this.ratio = Math.min(devicePixelRatio || 1, phone ? 1.75 : 2);
    this.slow = 0;
    this.daylight(0);
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.size = [w, h];
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Upright screens see less to the sides, so the camera opens a little.
    this.camera.fov = w < h ? this.fov[1] : this.fov[0];
    this.frame(this.hidden);
  }
  /** Moves the middle of the picture away from what covers the page: pixels at the right and at the bottom. */
  frame([right, bottom] = [0, 0]) {
    this.hidden = [right, bottom];
    const [w, h] = this.size;
    if (right || bottom) this.camera.setViewOffset(w, h, right / 2, bottom / 2, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  /** What white looks like outside right now, wherever one is. */
  out = new THREE.Color();
  /** The room one is in, if it has a light of its own, else null. See packs/room.js. */
  room = null;
  /** What the weather makes of the light: clouds before the sun, and fog. season: whose sky it is. */
  weather = { grey: 0, fog: 0, rain: 0, season: 'summer' };
  /** How much of a morning there is that somebody has pulled up where it is always night, 0 to 1. See packs/dark.js. */
  morning = 0;
  /** -1 is the early morning, 0 day, 1 dusk, 2 night. */
  daylight(k) {
    this.time = k;
    const { morning } = this;
    const { grey, fog, rain, season } = this.weather;
    const day = { ...TIMES[0], ...SKIES[season] };
    const between = (time) =>
      time < 0
        ? [day, DAWN, Math.min(1, -time)]
        : time < 1
          ? [day, TIMES[1], time]
          : [TIMES[1], TIMES[2], Math.min(1, time - 1)];
    // Such a morning first takes away the night, by way of the same colours in which that has come.
    const night = Math.max(0, k - 1);
    const early = night / 2;
    const [a, b, t] = between(night ? k - night * Math.min(1, morning / early) : k);
    const clear = Math.max(0, (morning - early) / (1 - early));
    const cloud = new THREE.Color();
    const color = (target, key, much = 0) => {
      target.copy(ink(a[key])).lerp(ink(b[key]), t);
      if (clear) target.lerp(ink(DAWN[key]), clear);
      if (!grey || !much) return;
      // Under clouds a colour keeps how bright it is, and loses most of what it is.
      const light = target.r * 0.2126 + target.g * 0.7152 + target.b * 0.0722;
      target.lerp(cloud.setRGB(light * 0.92, light * 0.99, light * 1.12), grey * much);
    };
    const mix = (v, to, much) => v + (to - v) * much;
    const number = (key) => mix(mix(a[key], b[key], t), DAWN[key], clear);
    const three = (key) => a[key].map((v, n) => mix(mix(v, b[key][n], t), DAWN[key][n], clear));
    color(sky.uTop.value, 'top', 0.86);
    color(sky.uBottom.value, 'bottom', 0.8);
    color(sky.uSun.value, 'sun');
    color(sky.uSea.value, 'sea', 0.5);
    color(sky.uDeep.value, 'deep', 0.5);
    color(sky.uShallow.value, 'shallow', 0.4);
    color(world.uAir.value, 'air', 0.8);
    const dim = 1 - 0.13 * grey - 0.05 * rain;
    const [lit, dark] = [three('lit'), three('dark')];
    world.uLit.value.setRGB(lit[0] * dim * (1 - 0.05 * grey), lit[1] * dim * (1 - 0.015 * grey), lit[2] * dim);
    world.uDark.value.setRGB(dark[0] * (1 - 0.05 * grey), dark[1] * (1 - 0.03 * grey), dark[2]);
    world.uGrey.value = grey * 0.82;
    // Whoever lives here lights a lamp when it gets gloomy.
    world.uLampOn.value = Math.max(number('lamp'), 0.45 * Math.max(grey - 0.55, fog * 0.6));
    world.uAirFrom.value = 40 + (7 - 40) * fog;
    world.uAirTo.value = 150 + (46 - 150) * fog - 30 * grey * (1 - fog);
    sky.uStars.value = number('stars');
    sky.uCover.value = Math.min(1, grey * 1.5);
    sky.uFog.value = fog;
    sky.uRain.value = rain;
    sky.uSunAt.value.set(...three('disc')).normalize();
    this.out.copy(world.uLit.value);
    if (this.room) this.close();
    this.sunFrom.set(...(this.from ?? this.shines(between(k))));
    this.shade();
  }
  /** Where the light comes from. A morning that is pulled up sends the shadows straight over to the other side. */
  shines([a, b, t]) {
    return a.from.map((v, n) => {
      const own = v + (b.from[n] - v) * t;
      return own + (DAWN.from[n] - own) * this.morning;
    });
  }
  /** Somebody pulls the morning up, or it goes down again. */
  rouse(k) {
    if (k === this.morning) return;
    this.morning = k;
    this.shone = null;
  }
  /** Between walls that have a light of their own there are no clouds, and nothing is far away. */
  close() {
    const { lit, dark, lamps } = this.room.light(this.time);
    world.uLit.value.copy(lit);
    world.uDark.value.copy(dark);
    world.uLampOn.value = lamps;
    world.uGrey.value = 0;
    world.uAirFrom.value = 300;
    world.uAirTo.value = 400;
  }
  /** Goes into a room that has a light of its own, or comes out again with null. */
  enter(room = null) {
    this.room = room;
    this.scene.background = room?.around ?? null;
    this.shadows(room?.reach ?? this.reach);
    this.shineFrom(room?.from ?? null);
  }
  /** Half the width of what gets shadows. The less it is, the finer they are. */
  shadows(reach) {
    const { shadow } = this.sun;
    if (shadow.camera.right === reach) return;
    Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias = (this.bias * reach) / this.reach;
  }
  /** Lets the sun shine from another side, or from its own again. */
  shineFrom(from = null) {
    this.from = from;
    this.shone = null;
    this.daylight(this.time);
  }
  /** Shadows are drawn anew only when something has moved. */
  shade() {
    this.renderer.shadowMap.needsUpdate = true;
  }
  aim(at) {
    world.uFocus.value.copy(at);
    // Steps of whole shadow pixels, so that the borders do not crawl.
    const step = 0.5;
    const to = this.sun.target.position;
    const [x, z] = [Math.round(at.x / step) * step, Math.round(at.z / step) * step];
    if (to.x !== x || to.z !== z || this.shone !== this.time) {
      to.set(x, this.room?.high ?? 0, z);
      this.sun.position.copy(to).add(this.sunFrom);
      this.sun.target.updateMatrixWorld();
      this.shone = this.time;
      this.shade();
    }
  }

  /** Draws one picture. If the device cannot keep up, the picture gets coarser. */
  draw(dt) {
    this.renderer.render(this.scene, this.camera);
    if (dt > 0.034) this.slow += 1;
    else this.slow = Math.max(0, this.slow - 0.5);
    if (this.slow > 60 && this.ratio > 0.8) {
      this.ratio = Math.max(0.75, this.ratio * 0.8);
      this.slow = 0;
      this.resize();
    }
  }
}

/**
 * How far away the camera has to be to get all points into a free part of the screen, w to h pixels,
 * and how much the picture has to move for that. "per" is what one pixel sees at a distance of one metre.
 */
export function fit(points, at, { yaw, pitch }, [w, h], per, nearest) {
  const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  const seen = points.map(([x, y, z]) => {
    const [dx, dy, dz] = [x - at.x, y - at.y, z - at.z];
    const near = dx * sy + dz * cy;
    return [dx * cy - dz * sy, dy * cp - near * sp, near * cp + dy * sp];
  });
  const range = (d, n) => {
    const all = seen.map((p) => p[n] / (d - p[2]) / per);
    return [Math.min(...all), Math.max(...all)];
  };
  let low = Math.max(nearest, ...seen.map((p) => p[2] + 2));
  let high = 140;
  const fits = (d) =>
    [w, h].every((size, n) => {
      const [a, b] = range(d, n);
      return b - a <= size;
    });
  if (fits(low)) high = low;
  for (let n = 0; n < 18 && high - low > 0.02; n += 1) {
    const d = (low + high) / 2;
    if (fits(d)) high = d;
    else low = d;
  }
  return {
    dist: high,
    shift: [0, 1].map((n) => {
      const [a, b] = range(high, n);
      return (a + b) / 2;
    }),
  };
}
