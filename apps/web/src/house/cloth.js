/*
 * The surface of a house. One material draws walls, tiles, floors and wallpaper, so that a whole house
 * is one mesh. Every piece of it (a wall, a floor, a roof) has a row in a small table that says how high
 * it is cut, how far it has grown and whether it is lit up. That opens a house like a doll's house.
 */
import * as THREE from 'three';
import { ink, toon } from '../kit.js';

/** What a surface is made of. The numbers are those of the shader. */
export const WEAVE = {
  none: 0,
  shingle: 1,
  clap: 2,
  plank: 3,
  plaster: 4,
  brick: 5,
  stone: 6,
  tiles: 7,
  boards: 8,
  stripes: 9,
  dots: 10,
  stars: 11,
  plain: 12,
  lawn: 13,
  deck: 14,
  slats: 15,
  knit: 16,
  reed: 17,
};

const vec = (hex) => {
  const c = ink(hex);
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
};

const VERTEX = /* glsl */ `
  uniform highp sampler2D uPieces;
  attribute vec2 weave;
  varying vec3 vSpot; varying vec3 vFacing; varying vec4 vPiece;
`;
const MOVE = /* glsl */ `
  int slot = int(weave.y + 0.5);
  vec4 pieceA = texelFetch(uPieces, ivec2(slot, 0), 0);
  vec4 pieceB = texelFetch(uPieces, ivec2(slot, 1), 0);
  vSpot = position; vFacing = normal;
  transformed = pieceB.xyz + (transformed - pieceB.xyz) * vec3(pieceA.y, pieceA.w, pieceA.y);
  // The leaf of a door turns around its hinge, and the light falls on it from another side then.
  if (pieceB.w != 0.0) {
    float c = cos(pieceB.w); float s = sin(pieceB.w);
    mat3 swing = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
    transformed = pieceB.xyz + swing * (transformed - pieceB.xyz);
    TURNED
  }
  vPiece = vec4(weave.x, pieceA.x, pieceA.z, transformed.y);
`;
const FIRST = /* glsl */ `if (vPiece.w > vPiece.y) discard;`;

const HEAD = /* glsl */ `
  uniform float uShut;
  uniform float uHome;
  varying vec3 vSpot; varying vec3 vFacing; varying vec4 vPiece;
  float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec2 chance2(vec2 p) { return vec2(chance(p), chance(p + 17.3)); }
  // A drawn line of half width w, soft over one pixel.
  float drawn1(float d, float w, float px) { return 1.0 - smoothstep(w, w + px * 1.3, d); }
  float brickAt(vec2 l, vec2 half_, float px) { vec2 b = abs(l) - half_; return 1.0 - smoothstep(0.0, px * 1.3, length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.014); }
`;
const BODY = /* glsl */ `
  // Snow lies on a house that is shut. Nobody wants it in the rooms.
  cover = uShut;
  // The windows are dark as long as nobody is in who needs a light.
  if (glow < 0.0) glow *= uHome;
  if (!gl_FrontFacing) {
    cover = 0.0;
    // Only a cut shows the inside of a wall: fill it, so that the wall looks solid.
    lightTone = ${vec('#FFFBF2')}; darkTone = ${vec('#EFE4D6')}; lit = 1.0; vec2 none = vec2(0.0);
  } else if (vPiece.x > 0.5) {
    int kind = int(vPiece.x + 0.5);
    vec3 f = normalize(vFacing);
    float steep = length(f.xz);
    vec2 q = steep < 0.3 ? vSpot.xz : vec2(dot(vSpot.xz, vec2(f.z, -f.x)), vSpot.y) / steep;
    vec2 wide = fwidth(q); float px = max(wide.x, wide.y);
    // The room this place belongs to, and the place inside it.
    vec2 home = mod(q + 1.8, 3.6) - 1.8;
    float dark = 0.0; float pale = 0.0; float size = 0.3;
    if (kind == 1) {
      size = 0.4;
      vec2 c = q / vec2(0.46, 0.37); float row = floor(c.y); c.x += mod(row, 2.0) * 0.5;
      vec2 l = vec2(fract(c.x) - 0.5, fract(c.y));
      float arc = 0.46 * (1.0 - sqrt(max(0.0, 1.0 - 3.7 * l.x * l.x)));
      vec2 id = vec2(floor(c.x), row);
      if (l.y < arc) id = vec2(floor(c.x + (mod(row, 2.0) > 0.5 ? -0.5 : 0.5)), row - 1.0);
      dark = drawn1(abs(l.y - arc) * 0.37, 0.012, px);
      // The tile above throws a narrow shade.
      dark = max(dark, 0.45 * (1.0 - smoothstep(0.0, 0.16, arc - l.y)) * step(l.y, arc));
      float r = chance(id); pale = step(0.84, r) * 0.45; dark = max(dark, step(r, 0.13) * 0.4);
    } else if (kind == 2 || kind == 3) {
      size = 0.24;
      vec2 p = kind == 2 ? q : q.yx; float w = kind == 2 ? 0.27 : 0.225;
      float row = floor(p.y / w); float y = fract(p.y / w) * w;
      float x = p.x / 2.7 + chance(vec2(row, 3.0)) * 5.0;
      dark = drawn1(min(y, w - y), 0.007, px);
      if (kind == 2) dark = max(dark, 0.5 * (1.0 - smoothstep(0.0, 0.035, w - y)));
      dark = max(dark, drawn1((0.5 - abs(fract(x) - 0.5)) * 2.7, 0.005, px));
      float r = chance(vec2(row, floor(x))); pale = step(0.8, r) * 0.3; dark = max(dark, step(r, 0.2) * 0.22);
    } else if (kind == 4) {
      size = 0.2;
      // Plaster, with a few bricks looking out of it.
      vec2 c = q / vec2(0.34, 0.165); c.x += mod(floor(c.y), 2.0) * 0.5;
      vec2 id = floor(c); vec2 area = floor(q / vec2(1.55, 1.15)); vec2 mid = (fract(q / vec2(1.55, 1.15)) - 0.5 - (chance2(area) - 0.5) * 0.5) * vec2(1.55, 1.15);
      float shown = step(0.60, chance(area + 5.0)) * step(length(mid * vec2(1.0, 1.4)), 0.36) * step(0.32, chance(id));
      dark = shown * brickAt((fract(c) - 0.5) * vec2(0.34, 0.165), vec2(0.135, 0.052), px) * 0.62;
    } else if (kind == 5) {
      size = 0.18;
      vec2 c = q / vec2(0.36, 0.17); c.x += mod(floor(c.y), 2.0) * 0.5;
      float r = chance(floor(c)); float stone = brickAt((fract(c) - 0.5) * vec2(0.36, 0.17), vec2(0.150, 0.056), px);
      dark = stone * (r < 0.22 ? 0.55 : r < 0.5 ? 0.22 : 0.0); pale = (1.0 - stone) * 0.55 + stone * step(0.86, r) * 0.3;
    } else if (kind == 6) {
      size = 0.3;
      // Round field stones: distance to the border between the two nearest middles.
      vec2 c = q / vec2(0.46, 0.33); vec2 n = floor(c); vec2 l = fract(c); float d1 = 9.0; float d2 = 9.0; vec2 id = vec2(0.0);
      for (int b = -1; b <= 1; b++) for (int a = -1; a <= 1; a++) {
        vec2 g = vec2(float(a), float(b)); vec2 o = g + 0.5 + (chance2(n + g) - 0.5) * 0.62 - l; float d = dot(o, o);
        if (d < d1) { d2 = d1; d1 = d; id = n + g; } else if (d < d2) d2 = d;
      }
      float gap = (sqrt(d2) - sqrt(d1)) * 0.38; float r = chance(id);
      dark = max(1.0 - smoothstep(0.022, 0.022 + px * 1.3, gap), r < 0.25 ? 0.35 : 0.0); pale = step(0.75, r) * 0.4 * step(0.03, gap);
    } else if (kind == 7) {
      size = 0.5;
      vec2 c = home / 0.56; vec2 l = 0.5 - abs(fract(c) - 0.5);
      pale = mod(floor(c.x) + floor(c.y), 2.0) * 0.95; dark = drawn1(min(l.x, l.y) * 0.56, 0.006, px) * 0.5;
    } else if (kind == 8) {
      size = 0.26;
      float row = floor(home.y / 0.28); float y = fract(home.y / 0.28) * 0.28; float room = floor((q.x + 1.8) / 3.6);
      float x = home.x / 1.68 + chance(vec2(row, room)) * 3.0; float r = chance(vec2(row + room * 13.0, floor(x)));
      dark = max(drawn1(min(y, 0.28 - y), 0.007, px), drawn1((0.5 - abs(fract(x) - 0.5)) * 1.68, 0.006, px));
      dark = max(dark, r < 0.3 ? 0.28 : 0.0); pale = step(0.72, r) * 0.28;
    } else if (kind >= 9 && kind <= 12) {
      vec2 p = vec2(home.x, mod(q.y, 2.7));
      if (kind == 9) { size = 0.4; pale = smoothstep(-px, px, abs(fract(p.x / 0.56) - 0.5) * 0.56 - 0.14) * 0.62; }
      if (kind == 10) { size = 0.3; vec2 c = p / vec2(0.42, 0.38); c.x += mod(floor(c.y), 2.0) * 0.5; pale = drawn1(length((fract(c) - 0.5) * vec2(0.42, 0.38)), 0.052, px) * 0.9; }
      if (kind == 11) {
        size = 0.4; vec2 c = p / vec2(0.62, 0.55); c.x += mod(floor(c.y), 2.0) * 0.5; vec2 l = (fract(c) - 0.5) * vec2(0.62, 0.55);
        float a = atan(l.x, l.y); float beam = abs(fract(a * 5.0 / 6.2832 + 0.5) - 0.5) * 2.0;
        pale = drawn1(length(l) - mix(0.105, 0.048, 1.0 - pow(1.0 - beam, 1.3)), 0.0, px) * 0.95;
      }
      // Skirting along the floor.
      float skirt = 1.0 - smoothstep(0.13, 0.13 + px, p.y);
      lightTone = mix(lightTone, ${vec('#FFF8EC')}, skirt); darkTone = mix(darkTone, ${vec('#E2D9E6')}, skirt); pale *= 1.0 - skirt;
      dark = drawn1(abs(p.y - 0.14), 0.008, px) * 0.8;
    } else if (kind == 13) {
      size = 0.3;
      vec2 c = q / vec2(0.42, 0.34); vec2 id = floor(c); vec2 l = (fract(c) - 0.5) - (chance2(id) - 0.5) * 0.5; float r = chance(id + 9.0);
      l.x += l.y * l.y * 1.5 * (r - 0.5); dark = step(0.45, r) * drawn1(abs(abs(l.x) - 0.10 * (l.y + 0.3)) * 0.4, 0.010, px) * step(abs(l.y), 0.24) * 0.9;
    } else if (kind == 14) {
      size = 0.28;
      vec2 p = home; float row = floor(p.y / 0.3); float y = fract(p.y / 0.3) * 0.3; float r = chance(vec2(row, floor((q.x + 1.8) / 3.6)));
      dark = max(drawn1(min(y, 0.3 - y), 0.013, px), r < 0.35 ? 0.25 : 0.0); pale = step(0.75, r) * 0.25;
    } else if (kind == 15) {
      size = 0.1; float y = fract(q.y / 0.1) * 0.1; dark = 0.75 * (1.0 - smoothstep(0.0, 0.045, y));
    } else if (kind == 16) {
      size = 0.4;
      // A knitted cap: broad stripes with a zigzag of stitches between them.
      float a = atan(f.x, f.z) * 9.0; float y = vSpot.y / 0.62 + 0.045 * (abs(fract(a) - 0.5) * 4.0 - 1.0);
      pale = smoothstep(-px, px, abs(fract(y) - 0.5) - 0.25) * 0.9; dark = drawn1(abs(fract(a) - 0.5) * 0.18, 0.006, px) * 0.35;
    } else if (kind == 17) {
      size = 0.09;
      vec2 c = q / vec2(0.09, 0.55); c.y += chance(vec2(floor(c.x), 1.0)); float r = chance(floor(c));
      dark = r < 0.4 ? drawn1(abs(fract(c.x) - 0.5) * 0.09, 0.012, px) * 0.8 : 0.0; pale = step(0.88, r) * 0.35;
      dark = max(dark, 0.55 * (1.0 - smoothstep(0.0, 0.05, abs(fract(q.y / 1.1) - 0.5))) * step(0.3, chance(floor(q / 0.13))));
    }
    // Far away the lines would only flicker.
    float near1 = 1.0 - smoothstep(0.2, 0.55, px / size); dark *= near1; pale *= mix(0.6, 1.0, near1);
    vec3 deep = darkTone;
    lightTone = mix(mix(lightTone, vec3(1.0), pale * 0.6), deep, dark);
    darkTone = mix(mix(darkTone, lightTone, pale * 0.35), deep * 0.80, dark);
  }
  lightTone = mix(lightTone, vec3(1.0, 0.97, 0.82), vPiece.z * 0.42); darkTone = mix(darkTone, lightTone, vPiece.z * 0.6);
`;

const ROWS = 2;
export const SLOTS = 512;

/** The table with one column per piece: [cut, wide, glow, tall] and [pivot x, y, z, 0]. */
export class Table {
  constructor() {
    this.data = new Float32Array(SLOTS * ROWS * 4);
    this.texture = new THREE.DataTexture(this.data, SLOTS, ROWS, THREE.RGBAFormat, THREE.FloatType);
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.magFilter = THREE.NearestFilter;
    for (let n = 0; n < SLOTS; n += 1) this.set(n, { cut: 99, wide: 1, glow: 0, tall: 1, pivot: [0, 0, 0], swing: 0 });
  }
  set(slot, { cut, wide, glow, tall, pivot, swing }) {
    const [a, b] = [slot * 4, (SLOTS + slot) * 4];
    if (cut !== undefined) this.data[a] = cut;
    if (wide !== undefined) this.data[a + 1] = wide;
    if (glow !== undefined) this.data[a + 2] = glow;
    if (tall !== undefined) this.data[a + 3] = tall;
    if (pivot) this.data.set(pivot, b);
    if (swing !== undefined) this.data[b + 3] = swing;
    this.texture.needsUpdate = true;
  }
}

/** The material for a house with this table, and the one that draws its shadow with the same cuts. */
export function cloth(table) {
  const uniforms = { uPieces: { value: table.texture }, uShut: { value: 1 }, uHome: { value: 1 } };
  const material = toon({
    side: THREE.DoubleSide,
    uniforms,
    snow: true,
    tones: {
      key: 'house',
      vertex: VERTEX,
      move: MOVE.replace(
        'TURNED',
        'transformedNormal = normalMatrix * (swing * normal); vNormal = normalize(transformedNormal);',
      ),
      head: HEAD,
      first: FIRST,
      body: BODY,
    },
  });
  material.shadowSide = THREE.DoubleSide;
  const shadow = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  shadow.customProgramCacheKey = () => 'houseshadow';
  shadow.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${MOVE.replace('vFacing = normal;', 'vFacing = vec3(0.0);').replace('TURNED', '')}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vPiece;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n${FIRST}`);
  };
  return { material, shadow, shut: uniforms.uShut, home: uniforms.uHome };
}

/** Collects shapes in the frame of the house and joins them. "at" is [x, y, z, side]: a side turns by quarters. */
export class Pile {
  parts = [];
  slot = 0;
  add(geometry, tone, at, kind = 0) {
    this.parts.push([geometry, tone, at, kind, this.slot]);
    return this;
  }
  geometry() {
    let count = 0;
    let indices = 0;
    for (const [g] of this.parts) {
      const n = g.attributes.position.count;
      count += n;
      indices += g.index ? g.index.count : n;
    }
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const tones = new Float32Array(count * 3);
    const shades = new Float32Array(count * 3);
    const fx = new Float32Array(count * 2);
    const weave = new Float32Array(count * 2);
    const index = new Uint32Array(indices);
    let v = 0;
    let n = 0;
    for (const [g, tone, [x, y, z, side = 2], kind, slot] of this.parts) {
      const p = g.attributes.position.array;
      const q = g.attributes.normal.array;
      const c = g.attributes.position.count;
      // Side 2 looks south like the shapes themselves, 1 east, 0 north, 3 west.
      const [cos, sin] = [
        [-1, 0],
        [0, 1],
        [1, 0],
        [0, -1],
      ][side];
      const [a, b = a, shine = 0, glow = 0] = tone;
      const lit = a.isColor ? a : ink(a);
      const shade = b.isColor ? b : ink(b);
      for (let i = 0; i < c; i += 1) {
        const o = i * 3;
        const t = (v + i) * 3;
        position[t] = p[o] * cos + p[o + 2] * sin + x;
        position[t + 1] = p[o + 1] + y;
        position[t + 2] = p[o + 2] * cos - p[o] * sin + z;
        normal[t] = q[o] * cos + q[o + 2] * sin;
        normal[t + 1] = q[o + 1];
        normal[t + 2] = q[o + 2] * cos - q[o] * sin;
        tones[t] = lit.r;
        tones[t + 1] = lit.g;
        tones[t + 2] = lit.b;
        shades[t] = shade.r;
        shades[t + 1] = shade.g;
        shades[t + 2] = shade.b;
        const w = (v + i) * 2;
        fx[w] = shine;
        fx[w + 1] = glow;
        weave[w] = kind;
        weave[w + 1] = slot;
      }
      if (g.index) {
        const from = g.index.array;
        for (let i = 0; i < from.length; i += 1) index[n + i] = from[i] + v;
        n += from.length;
      } else {
        for (let i = 0; i < c; i += 1) index[n + i] = v + i;
        n += c;
      }
      v += c;
    }
    const out = new THREE.BufferGeometry();
    for (const [name, array, size] of [
      ['position', position, 3],
      ['normal', normal, 3],
      ['tone', tones, 3],
      ['shade', shades, 3],
      ['fx', fx, 2],
      ['weave', weave, 2],
    ])
      out.setAttribute(name, new THREE.BufferAttribute(array, size));
    out.setIndex(new THREE.BufferAttribute(index, 1));
    return out;
  }
}
