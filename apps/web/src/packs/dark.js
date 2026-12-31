/*
 * There may be an island where the Night sleeps by day. Around it it is dark at noon as well. From far away that is a
 * dome on the sea, with stars in it, and at its rim it is always evening: whoever sails in goes through all of that.
 */
import * as THREE from 'three';
import { BEND_GLSL, ink, world } from '../kit.js';
import { HASH, sky } from '../land.js';
import { ABROAD, SITES, WORLD } from '../voyage/chart.js';
import { art } from './art.js';

/** What the light is like there by day, as Stage.daylight() counts it: not quite as dark as the real night. */
const ASLEEP = 1.86;
/** It gets dark so many metres before one is there, and is as dark as can be so many metres before. */
const [FROM, UNTIL] = [44, 7];
/** From so far away one sees that there is something. */
const SIGHT = 185;
/** And this is what the light is like when the day is over and the moon goes up from there. */
const EVENING = 0.41;

const smooth = (a, b, v) => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** The same place on whichever side of the world it is closer to another one. */
const close = (v, to, size) => v + size * Math.round((to - v) / size);

/** From the outside to the inside: how far a band of the evening reaches, its colour, and how much of it is there. */
const BANDS = [
  [0.02, '#FFD9C2', 0.4],
  [0.055, '#EBA3C6', 0.66],
  [0.1, '#9A7FDC', 0.88],
  [0.16, '#5A58C4', 1],
];

function dome(r) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uFocus: world.uFocus,
      uBend: world.uBend,
      uTime: world.uTime,
      uAir: world.uAir,
      uR: { value: r },
      uThere: { value: 1 },
      uTone: { value: BANDS.map(([, tone]) => ink(tone)) },
      uTop: { value: ink('#121A4A') },
      uBottom: { value: ink('#33429A') },
    },
    vertexShader: /* glsl */ `
      ${BEND_GLSL}
      uniform float uR; varying vec3 vOn; varying vec3 vNormalAt; varying vec3 vAt;
      void main() {
        vOn = position / uR;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vAt = bend(w.xyz);
        // The world is bent under it, and so is the way its skin looks.
        vec2 lean = 2.0 * uBend * (w.xz - uFocus.xz);
        vNormalAt = vec3(vOn.x + vOn.y * lean.x, vOn.y, vOn.z + vOn.y * lean.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uThere; uniform vec3 uTone[4]; uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uAir;
      varying vec3 vOn; varying vec3 vNormalAt; varying vec3 vAt;
      ${HASH}
      float up(float from, float v) { float thin = fwidth(v) + 1e-5; return smoothstep(from - thin, from + thin, v); }
      void main() {
        vec3 look = normalize(cameraPosition - vAt);
        float facing = clamp(dot(normalize(vNormalAt), look), 0.0, 1.0);
        float around = atan(vOn.x, vOn.z);
        // It has a soft edge, like fur, above the water as well.
        float fur = 0.010 * sin(around * 26.0 + vOn.y * 9.0) + 0.007 * sin(around * 61.0 - vOn.y * 34.0 + uTime * 0.25) + 0.006 * sin(vOn.y * 47.0 + uTime * 0.2);
        float in_ = min(1.0 - sqrt(max(0.0, 1.0 - facing * facing)), vOn.y * 0.9) + fur * 0.8;
        vec4 color = vec4(uTone[0], 0.0);
        ${BANDS.map(([from, , much], n) => `color = mix(color, vec4(uTone[${n}], ${much.toFixed(2)}), up(${from.toFixed(3)}, in_));`).join('\n        ')}
        vec3 night = mix(uBottom, uTop, smoothstep(0.05, 0.75, vOn.y));
        vec2 net = vec2(around * 25.0, vOn.y * 32.0); vec2 c = floor(net); vec2 q = fract(net) - 0.5;
        float r = hash(c); q += (vec2(hash(c + 5.0), hash(c + 9.0)) - 0.5) * 0.7;
        float star = step(0.66, r) * (1.0 - smoothstep(0.7, 1.0, length(q * vec2(1.0, 0.8)) / (0.06 + 0.10 * fract(r * 7.0)))) * (0.6 + 0.4 * sin(uTime * 1.6 + r * 50.0));
        night = mix(night, vec3(1.0), star * smoothstep(0.06, 0.2, vOn.y));
        color = mix(color, vec4(night, 1.0), up(0.24, in_));
        // Far away everything is a little like the air.
        color.rgb = mix(color.rgb, uAir, 0.07 * smoothstep(90.0, 230.0, distance(cameraPosition.xz, vAt.xz)));
        gl_FragColor = vec4(color.rgb, color.a * uThere);
        if (gl_FragColor.a < 0.004) discard;
        #include <colorspace_fragment>
      }`,
  });
  // Only what is above the water, and a bit below it, because the sea is bent as well.
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 72, 26, 0, Math.PI * 2, 0, Math.PI / 2 + 0.03), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.visible = false;
  return mesh;
}

export class Dark {
  /** How much of the moon is there and not in the sky, by the island where the Night sleeps: 0 to 1. See land.js. */
  moored = new Map();
  /** How far somebody has pulled up a morning there, by the same, and how much one has of that where one looks: 0 to 1. */
  risen = new Map();
  morning = 0;

  constructor(scene) {
    this.all = ABROAD.filter((id) => art.islands[id].night).map((id) => {
      const { r, moon } = art.islands[id].night;
      const mesh = dome(r);
      scene.add(mesh);
      return { id, r, moon, mesh, x: SITES[id].x, z: SITES[id].z };
    });
  }
  /** Metres from a place to the middle of a night, by the shorter way around the world. */
  far({ x, z }, to) {
    const { left, right, top, bottom } = WORLD;
    return Math.hypot(close(to.x, x, right - left) - x, close(to.z, z, bottom - top) - z);
  }
  /** How much of a night there is at a place, 0 to 1, and whose. */
  at(place) {
    const all = this.all.map((one) => [1 - smooth(one.r + UNTIL, one.r + FROM, this.far(place, one)), one.id]);
    return all.reduce((most, one) => (one[0] > most[0] ? one : most), [0, null]);
  }
  /**
   * What the light of an hour is like at the place that one looks at. In the dark one does not see where it begins, and
   * whoever is indoors sees nothing of it at all.
   */
  move(hour, at, outside) {
    if (!this.all.length) return hour;
    const [much, id] = this.at(at);
    const light = Math.max(hour, hour + (ASLEEP - hour) * much);
    this.morning = much * (this.risen.get(id) ?? 0);
    // As long as the moon hangs there it is not in the sky, whether anybody sees where it is or not.
    const hangs = this.moored.get(id) ?? Number(hour < EVENING && Boolean(this.all.find((one) => one.id === id)?.moon));
    sky.uDisc.value = 1 - much * hangs;
    const there = 1 - smooth(1.25, 1.8, light);
    const { left, right, top, bottom } = WORLD;
    for (const { mesh, r, x, z, ...one } of this.all) {
      mesh.visible = outside && there > 0.01 && this.far(at, { x, z, ...one }) < r + SIGHT;
      if (!mesh.visible) continue;
      mesh.position.set(close(x, at.x, right - left), 0, close(z, at.z, bottom - top));
      mesh.material.uniforms.uThere.value = there;
    }
    return light;
  }
}
