/*
 * Colours that can be changed at any time. A figure of the player is painted with numbers: every
 * vertex knows its slot ("fur", "light", "mark" ...), and the material looks the slot up. A new
 * colour or pattern is a new uniform, no shape has to be built again.
 */
import * as THREE from 'three';
import { Cut } from './cut.js';
import { ink, put, toon } from './kit.js';

/* ------------------------------------------------------------------ shade tones */

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

function toLch(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    Math.hypot(a, bb),
    (Math.atan2(bb, a) * 180) / Math.PI,
  ];
}

function toHex([L, C, h]) {
  for (let c = C; ; c *= 0.94) {
    const a = c * Math.cos((h * Math.PI) / 180);
    const b = c * Math.sin((h * Math.PI) / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    if (c < 0.002 || rgb.every((v) => v > -0.002 && v < 1.002))
      return `#${rgb
        .map((v) =>
          Math.round(gam(Math.min(1, Math.max(0, v))) * 255)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')}`;
  }
}

/**
 * The shade that belongs to a light tone. The rule is read off the 117 pairs in which the figures
 * of Plauderkiste are drawn: a little darker, light tones a little stronger, white turns bluish.
 */
export function deep(hex, times = 1) {
  let [L, C, h] = toLch(hex);
  for (let i = 0; i < times; i += 1) {
    if (C < 0.012 && L > 0.8) [C, h] = [0.03, 280];
    else C = C * (0.88 + 0.2 * L) + Math.max(0, L - 0.85) * 0.14;
    L -= 0.045 + 0.055 * L;
    if (h > 40 && h < 110) h -= 3;
  }
  return toHex([L, C, h]);
}

export function mix(a, b, t) {
  const [x, y] = [toLch(a), toLch(b)];
  const [ax, ay, bx, by] = [
    x[1] * Math.cos((x[2] * Math.PI) / 180),
    x[1] * Math.sin((x[2] * Math.PI) / 180),
    y[1] * Math.cos((y[2] * Math.PI) / 180),
    y[1] * Math.sin((y[2] * Math.PI) / 180),
  ];
  const [u, v] = [ax + (bx - ax) * t, ay + (by - ay) * t];
  return toHex([x[0] + (y[0] - x[0]) * t, Math.hypot(u, v), (Math.atan2(v, u) * 180) / Math.PI]);
}
export const lightness = (hex) => toLch(hex)[0];
/** Red cheeks. On green or blue fur a see-through red turns grey, so there it is mixed by hand. */
export function blushOn(hex) {
  const [L, C, h] = toLch(hex);
  if (C > 0.045 && h > 105 && h < 320) return [toHex([Math.min(0.86, Math.max(0.5, L * 0.93)), 0.13, 8]), 0.85];
  return [L < 0.42 ? '#C2545F' : '#F2657F', 0.5];
}

/* ------------------------------------------------------------------ slots */

export const SLOTS = 8;
/** What a painted place belongs to: patterns run differently over a head than along an arm. */
export const KIND = { plain: 0, torso: 1, head: 2, limb: 3, tail: 4, ear: 5, hair: 6, lock: 7 };

/**
 * Paints a shape with a slot. "along" is how far a place lies towards the end of a limb, 0 to 1. What
 * is to carry a print is laid out by "cut", see cut.js; everything else keeps its place on the resting figure.
 */
export function slot(geometry, index, { kind = 0, along = 0, cut = null, shine = 0.15 } = {}, book = null) {
  const position = geometry.attributes.position;
  const { count } = position;
  const tone = new Float32Array(count * 3);
  const rest = new Float32Array(count * 3);
  const fx = new Float32Array(count * 2);
  const laid = cut ? book.lay(geometry, cut) : null;
  for (let i = 0; i < count; i += 1) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    if (laid) tone.set([index, laid.high[i], laid.id + 1], i * 3);
    else tone.set([index, kind, typeof along === 'function' ? along(x, y, z) : along], i * 3);
    if (!laid) rest.set([x, y, z], i * 3);
    fx.set([shine, 0], i * 2);
  }
  if (laid) rest.set(laid.at);
  geometry.setAttribute('tone', new THREE.BufferAttribute(tone, 3));
  geometry.setAttribute('shade', new THREE.BufferAttribute(rest, 3));
  geometry.setAttribute('fx', new THREE.BufferAttribute(fx, 2));
  return geometry;
}

/**
 * Collects shapes with slots and joins them, like Kit does for shapes with fixed tones. All that is
 * dyed with one material shares a book, in which it stands how its print is laid out.
 */
export class Pieces {
  parts = [];
  constructor(book = new Cut()) {
    this.book = book;
  }
  add(geometry, index, how = {}, place = null) {
    if (place) put(geometry, place);
    Object.assign(geometry.userData, { aside: how.aside, over: how.over });
    this.parts.push(slot(geometry, index, how, this.book));
    return this;
  }
  get empty() {
    return !this.parts.length;
  }
  mesh(pivot, material) {
    let count = 0;
    let indices = 0;
    for (const g of this.parts) {
      count += g.attributes.position.count;
      indices += g.index ? g.index.count : g.attributes.position.count;
    }
    const geometry = new THREE.BufferGeometry();
    const names = [
      ['position', 3],
      ['normal', 3],
      ['tone', 3],
      ['shade', 3],
      ['fx', 2],
    ];
    const arrays = names.map(([, size]) => new Float32Array(count * size));
    const index = new Uint32Array(indices);
    let v = 0;
    let n = 0;
    for (const g of this.parts) {
      names.forEach(([name, size], i) => arrays[i].set(g.attributes[name].array, v * size));
      const c = g.index ? g.index.count : g.attributes.position.count;
      for (let i = 0; i < c; i += 1) index[n + i] = (g.index ? g.index.array[i] : i) + v;
      n += c;
      v += g.attributes.position.count;
      g.dispose();
    }
    names.forEach(([name, size], i) => geometry.setAttribute(name, new THREE.BufferAttribute(arrays[i], size)));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    geometry.translate(-pivot[0], -pivot[1], -pivot[2]);
    const { uRows } = material.userData.uniforms;
    if (uRows && this.book.count && uRows.value !== this.book.texture) {
      uRows.value?.dispose();
      uRows.value = this.book.texture;
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/* ------------------------------------------------------------------ materials */

const COMMON = /* glsl */ `
  uniform vec3 uDye[${SLOTS}]; uniform vec3 uDeep[${SLOTS}];
  float hash1(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float crisp(float d) { float w = max(fwidth(d), 1e-4); return smoothstep(-w, w, d); }
`;

/** Fur, scales and skin: uMarks = [pattern, drawing of the face, tips, 1 for a light belly and 2 for a human]. */
const FUR = {
  key: 'fur',
  aloof: '(vTone.y > 1.5 && vTone.y < 2.5) || vTone.y > 4.5 ? 1.0 : 0.0',
  head: /* glsl */ `${COMMON}
    uniform vec4 uMarks; uniform vec4 uMuzzle; uniform vec4 uEyes;
    float tri(float v) { return abs(fract(v) - 0.5) * 2.0; }
    float noise3(vec3 p) {
      vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
      float a = mix(mix(hash1(i), hash1(i + vec3(1,0,0)), f.x), mix(hash1(i + vec3(0,1,0)), hash1(i + vec3(1,1,0)), f.x), f.y);
      float b = mix(mix(hash1(i + vec3(0,0,1)), hash1(i + vec3(1,0,1)), f.x), mix(hash1(i + vec3(0,1,1)), hash1(i + vec3(1,1,1)), f.x), f.y);
      return mix(a, b, f.z);
    }
    // How deep a place lies inside one of many scattered spots.
    float spots(vec3 p, float jitter, float lo, float hi) {
      vec3 i = floor(p); vec3 f = fract(p); float best = -1.0;
      for (int k = 0; k < 27; k++) {
        vec3 o = vec3(float(k % 3), float((k / 3) % 3), float(k / 9)) - 1.0;
        vec3 c = i + o; float h = hash1(c + 0.7);
        vec3 q = o + 0.5 + jitter * (vec3(hash1(c), hash1(c + 5.1), hash1(c + 9.3)) - 0.5) - f;
        best = max(best, mix(lo, hi, h) - length(q));
      }
      return best;
    }
    float markOf(vec3 at, float kind, float along) {
      int p = int(uMarks.x + 0.5); vec3 moved = at + uEyes.w * vec3(37.0, 19.0, 53.0);
      if (p == 1) return crisp(spots(moved / 44.0, 0.7, 0.16, 0.40));
      if (p == 2) { // tiger: bands that come from the back and run out towards the front
        float round = atan(at.x, at.z);
        float s = kind > 2.5 && kind < 4.5 ? along * 5.2 : at.y / 31.0;
        float front = kind > 2.5 ? 0.16 : smoothstep(0.25, 1.5, abs(round));
        return crisp(sin(s * 6.283 + 0.9 * sin(round * 2.0)) - 1.02 + 0.92 * front);
      }
      if (p == 3) return crisp(spots(at / 34.0, 0.12, 0.23, 0.23));
      if (p == 4) return crisp(noise3(moved / 52.0 + 3.7) - 0.56);
      if (p == 5) return crisp(sin((kind > 2.5 && kind < 4.5 ? along * 4.0 : at.y / 40.0) * 6.283 + 0.6) - 0.05);
      if (p == 6) return crisp(at.x);
      if (p == 7) return smoothstep(250.0, 60.0, at.y);
      return 0.0;
    }
    // The light parts of the drawing: belly, muzzle, mask, blaze.
    float lightOf(vec3 at, float kind) {
      if (kind > 0.5 && kind < 1.5) {
        vec2 q = vec2(at.x / 50.0, (at.y - 150.0) / 66.0);
        return at.z > 0.0 && uMarks.w < 1.5 ? uMarks.w * crisp(1.0 - length(q)) : 0.0;
      }
      if (kind > 1.5 && kind < 2.5 && at.z > 0.0) {
        int f = int(uMarks.y + 0.5);
        vec2 q = (at.xy - uMuzzle.xy) / uMuzzle.zw;
        float muzzle = 1.0 - length(q);
        if (f == 1) return crisp(muzzle);
        if (f == 2) { // the lower half, drawn up into two arches under the eyes
          float x = abs(at.x) / uEyes.x;
          float top = uEyes.y - uEyes.z * (0.55 + 0.95 * pow(abs(x - 1.05), 1.6)) - 3.0;
          return crisp(max(muzzle * 60.0, top - at.y));
        }
        if (f == 3) return crisp(max(muzzle * 40.0, (9.0 + 0.13 * max(0.0, at.y - uEyes.y)) - abs(at.x) - 0.0 * at.y));
      }
      return 0.0;
    }
    // The dark parts of a face: patches or a band around the eyes.
    float darkOf(vec3 at, float kind) {
      if (kind < 1.5 || kind > 2.5 || at.z < 0.0) return 0.0;
      int f = int(uMarks.y + 0.5);
      vec2 e = vec2(abs(at.x) - uEyes.x, at.y - uEyes.y);
      if (f == 4) { vec2 q = mat2(0.87, 0.5, -0.5, 0.87) * (e + vec2(-3.0, 4.0)); return crisp(1.0 - length(q / vec2(uEyes.z * 1.38, uEyes.z * 1.72))); }
      if (f == 5) return crisp(uEyes.z * 1.18 - 0.10 * abs(at.x) - abs(at.y - uEyes.y + 0.10 * abs(at.x) - 5.0));
      return 0.0;
    }
  `,
  body: /* glsl */ `
    int which = int(vTone.x + 0.5); float kind = floor(vTone.y + 0.5);
    lightTone = uDye[which] * drawn.rgb; darkTone = uDeep[which] * drawn.rgb;
    if (which == 0) {
      float m = markOf(vShade, kind, vTone.z);
      lightTone = mix(lightTone, uDye[2], m); darkTone = mix(darkTone, uDeep[2], m);
      float l = lightOf(vShade, kind);
      lightTone = mix(lightTone, uDye[1], l); darkTone = mix(darkTone, uDeep[1], l);
      float d = darkOf(vShade, kind);
      lightTone = mix(lightTone, uDye[2], d); darkTone = mix(darkTone, uDeep[2], d);
      int t = int(uMarks.z + 0.5);
      if (t > 0 && kind > 2.5) {
        float jag = 0.07 * tri(atan(vShade.x - 78.0 * sign(vShade.x), vShade.z) * 1.6);
        float e = crisp(vTone.z - (kind > 4.5 ? 0.58 : 0.64) - jag);
        lightTone = mix(lightTone, uDye[t == 1 ? 2 : 1], e); darkTone = mix(darkTone, uDeep[t == 1 ? 2 : 1], e);
      }
    }
    if (kind > 5.5) { // a band of light around the crown, frayed by the strands
      float round = atan(vShade.x, vShade.z);
      float high = atan(vShade.y - uEyes.y, length(vShade.xz)) - 0.03 * sin(round * 11.0) - 0.022 * sin(round * 27.0 + 1.0);
      lightTone = mix(lightTone, lightTone * 1.34 + 0.006, step(1.5, uMarks.w) * crisp(0.05 - abs(high - 0.8)));
    }
    if (kind > 5.5 && kind < 6.5) { // strands
      float s = crisp(sin(atan(vShade.x, vShade.z) * 22.0 + 1.6 * sin(vShade.y * 0.045)) - 0.86);
      lightTone = mix(lightTone, uDeep[which], s * 0.8); darkTone = mix(darkTone, darkTone * 0.9, s);
    }
  `,
};

/**
 * Cloth. uPrint says which print, uRows how it is laid out: cut.js explains the net. A corner knows its
 * share of the way around, its row, the girth there and the height of a row, both in motifs.
 */
const CLOTH = {
  key: 'cloth',
  head: /* glsl */ `${COMMON}
    uniform float uPrint; uniform highp sampler2D uRows;
    float star(vec2 p, float r) {
      const vec2 k1 = vec2(0.809016994375, -0.587785252292); const vec2 k2 = vec2(-k1.x, k1.y);
      p.x = abs(p.x); p -= 2.0 * max(dot(k1, p), 0.0) * k1; p -= 2.0 * max(dot(k2, p), 0.0) * k2;
      p.x = abs(p.x); p.y -= r; vec2 ba = 0.45 * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
      float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
      return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
    }
    float heart(vec2 p) {
      p.x = abs(p.x); p.y += 0.55;
      if (p.y + p.x > 1.0) return length(p - vec2(0.25, 0.75)) - 0.3535;
      return sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
    }
    float bars(float v) { return crisp(abs(fract(v) - 0.5) - 0.25); }
    float printOf(vec3 at, float high, int piece) {
      int p = int(uPrint + 0.5); int row = int(floor(at.y));
      vec4 one = texelFetch(uRows, ivec2(row, piece * 2), 0);
      vec4 two = texelFetch(uRows, ivec2(row, piece * 2 + 1), 0);
      float up = at.y - float(row) - 0.5;
      if (p == 1) return crisp(0.25 - abs(up));
      bool pole = one.x < 0.5;
      if (p == 3) {
        // Checks: straight panels of cloth, or squares that follow the shape.
        float across = pole ? 0.0 : two.x > 0.5 ? (fract(at.x * two.x + 0.5) - 0.5) / two.x * at.z / two.z : at.x * two.y;
        return 0.5 * crisp(0.25 - abs(up)) + (pole ? 0.25 : 0.5 * bars(across));
      }
      float g = at.x * one.x + one.y;
      if (p == 6) return pole ? crisp(0.22 - abs(up)) : crisp(abs(fract(up + 0.5 + 0.22 * abs(fract(g) - 0.5) * 2.0) - 0.5) - 0.27);
      // Where a place lies within its motif, as if this bit of cloth lay flat on the table.
      vec2 c; float room = high;
      if (pole) c = abs(up) * high * vec2(sin(at.x * 6.2831853), -cos(at.x * 6.2831853));
      else {
        float aside = (fract(g) - 0.5) / one.x;
        room = min(high, at.z / one.x);
        if (abs(one.w) < 0.05) c = vec2(aside * at.z, up * high);
        else { float r = at.z / one.w; c = vec2(r * sin(aside * one.w), up * high + r * (cos(aside * one.w) - 1.0)); }
      }
      if (abs(one.z) > 0.5) c = vec2(c.y, c.x * one.z);
      c /= min(1.0, room);
      if (p == 2) return crisp(0.21 - length(c));
      if (p == 4) return crisp(-star(c, 0.41));
      if (p == 5) return crisp(-heart(c * 1.9));
      return 0.0;
    }
  `,
  body: /* glsl */ `
    int which = int(vTone.x + 0.5);
    lightTone = uDye[which] * drawn.rgb; darkTone = uDeep[which] * drawn.rgb;
    if (which == 0 && uPrint > 0.5 && vTone.z > 0.5) {
      float m = printOf(vShade, vTone.y, int(vTone.z + 0.5) - 1);
      lightTone = mix(lightTone, uDye[1], m); darkTone = mix(darkTone, uDeep[1], m);
    }
  `,
};

function palette() {
  return {
    uDye: { value: Array.from({ length: SLOTS }, () => new THREE.Color(1, 1, 1)) },
    uDeep: { value: Array.from({ length: SLOTS }, () => new THREE.Color(0.8, 0.8, 0.9)) },
  };
}

/** Sets a list of colours. A colour may come with its own shade as a pair. */
export function dyeWith(material, colours) {
  const { uDye, uDeep } = material.userData.uniforms;
  colours.forEach((colour, i) => {
    if (!colour) return;
    const [light, dark] = Array.isArray(colour) ? colour : [colour, deep(colour)];
    uDye.value[i].copy(ink(light));
    uDeep.value[i].copy(ink(dark));
  });
}

function dyed(tones, extra) {
  const uniforms = { ...palette(), ...extra };
  const material = toon({ tones, uniforms, side: tones === CLOTH ? THREE.DoubleSide : THREE.FrontSide });
  material.userData.uniforms = uniforms;
  return material;
}
export const furMaterial = () =>
  dyed(FUR, {
    uMarks: { value: new THREE.Vector4() },
    uMuzzle: { value: new THREE.Vector4(0, 280, 40, 30) },
    uEyes: { value: new THREE.Vector4(40, 326, 20, 0) },
  });
export const clothMaterial = () => dyed(CLOTH, { uPrint: { value: 0 }, uRows: { value: null } });
