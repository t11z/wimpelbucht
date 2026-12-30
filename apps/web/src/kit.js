/*
 * The building kit of the style sample: a two-tone shader and a few soft shapes.
 *
 * In Plauderkiste every surface is drawn in pairs, a tone for the light and one for the shade.
 * The shader keeps that: light never computes a colour, it only chooses between the two drawn ones.
 */
import { through } from '@wimpelbucht/packs/rock';
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';

/* ------------------------------------------------------------------ what all materials share */

export const world = {
  /** Tints of the time of day, multiplied onto the light and the shade tone. */
  uLit: { value: new THREE.Color(1, 1, 1) },
  uDark: { value: new THREE.Color(1, 1, 1) },
  /** The world falls away with the distance from this point, like a small planet. */
  uFocus: { value: new THREE.Vector3() },
  uBend: { value: 0 },
  uTime: { value: 0 },
  /** 1 is a breeze. */
  uWind: { value: 1 },
  /** Warm lights after dusk: position and reach. */
  uLamps: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -100, 0, 1)) },
  uLampOn: { value: 0 },
  /** How far 30 centimetres reach in the depth of the shadow picture: 0.3 / (far - near). */
  uAloof: { value: 0.3 / 89 },
  /** Colour of the air far away. */
  uAir: { value: new THREE.Color('#CFEAFF') },
  uAirFrom: { value: 40 },
  uAirTo: { value: 150 },
  /** What stands nearer to the camera than this dissolves, so that it never hides the player. */
  uNear: { value: 0 },
  /** It dissolves around the middle of the picture: fully within the first radius, not at all beyond the second. */
  uVeil: { value: new THREE.Vector2(1.2, 2.2) },
  /** 1: near things dissolve in dots. 0: like glass, see glassy(). */
  uGrainy: { value: 1 },
  /** Clouds before the sun: the two tones come closer to each other, and shadows get soft. */
  uGrey: { value: 0 },
  /** How much snow lies: 0 none, 1 on everything that looks up. */
  uSnow: { value: 0 },
  /** How far the leaves are turned, and how pale they are from the frost. */
  uFall: { value: 0 },
  uFrost: { value: 0 },
  /** The light green of new leaves. */
  uYoung: { value: 0 },
  /** What hangs in the trees: blossoms, green or ripe fruit. */
  uFruit: { value: new THREE.Color('#E5483F') },
  uFruitDark: { value: new THREE.Color('#C22F36') },
  uFruitSize: { value: 1 },
  /** How far two colours have changed places, and which two they are: red is [1, 0, 0]. See game/laws.js. */
  uSwap: { value: 0 },
  uSwapOne: { value: new THREE.Vector3(1, 0, 0) },
  uSwapTwo: { value: new THREE.Vector3(0, 1, 0) },
};
const glsl = (hex) => {
  const { r, g, b } = new THREE.Color(hex);
  return `vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`;
};
/** Every tree has an autumn of its own: some turn yellow, some orange and some red. */
const LEAVES = /* glsl */ `
  float lot = 0.3;
  #ifdef USE_INSTANCING
    lot = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
  #endif
  vec3 fall = lot < 0.4 ? ${glsl('#F8C746')} : lot < 0.74 ? ${glsl('#F2973F')} : ${glsl('#E5654B')};
  vec3 fallDark = lot < 0.4 ? ${glsl('#D99B30')} : lot < 0.74 ? ${glsl('#CC7032')} : ${glsl('#B7463D')};
  float bright = clamp(tone.g / ${new THREE.Color('#5DBB78').g.toFixed(4)}, 0.72, 1.32);
  vec3 young = mix(vec3(1.0), vec3(1.42, 1.12, 0.92), uYoung);
  float warm = mix(1.0, bright, 0.42);
  // One tree turns early and another late, and each of them goes through yellow. Straight from green to red is brown.
  float turn = 2.0 * clamp(uFall * 1.7 - 0.7 * fract(lot * 7.0), 0.0, 1.0);
  vec3 first = mix(tone * young, ${glsl('#E6CE55')} * warm, min(1.0, turn));
  vec3 firstDark = mix(shade * young, ${glsl('#B9A03E')} * warm, min(1.0, turn));
  vTone = mix(mix(first, min(vec3(1.0), fall * warm), max(0.0, turn - 1.0)), ${glsl('#A9CFC4')} * bright, uFrost);
  vShade = mix(mix(firstDark, fallDark * warm, max(0.0, turn - 1.0)), ${glsl('#7FA9AC')} * bright, uFrost);
`;
/** Two colours change places, but only in what is painted in one of them. Skin, wood and ice have some of every colour in them. */
const SWAP = /* glsl */ `
  if (uSwap > 0.0) {
    float one = dot(lightTone, uSwapOne); float two = dot(lightTone, uSwapTwo);
    float most = max(one, two); float third = dot(lightTone, vec3(1.0) - uSwapOne - uSwapTwo);
    float swapped = uSwap * step(third, most) * smoothstep(0.70, 0.78, abs(one - two) / max(most, 0.001));
    lightTone += swapped * (two - one) * (uSwapOne - uSwapTwo);
    darkTone += swapped * dot(darkTone, uSwapTwo - uSwapOne) * (uSwapOne - uSwapTwo);
  }`;
/** Snow lies on whatever looks up. Its border is a little uneven, as if somebody had cut it out of paper. */
const SNOW = /* glsl */ `
  vec2 drift = vec2(vWorld.x * 1.5 + 1.9 * sin(vWorld.z * 0.9 + vWorld.y * 1.3), vWorld.z * 1.2 + vWorld.y * 1.7 + 1.6 * sin(vWorld.x * 1.1 - vWorld.y * 0.6));
  float up = dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) + 0.05 * (sin(drift.x) + sin(drift.y)) + 0.018 * sin(drift.x * 2.7 + drift.y * 1.9);
  float deep = uSnow * cover;
  float lies = step(0.01, deep) * smoothstep(1.04 - 0.62 * deep, 1.09 - 0.62 * deep, up);
  lightTone = mix(lightTone, vec3(1.0), lies); darkTone = mix(darkTone, ${glsl('#C3D2F2')}, lies);
`;

const veils = new Set();
/** Does what is drawn with this turn to glass right before the camera? See Walk.glass for how far. */
export const dissolves = (material) => veils.has(material);
/** Something long and thin that comes closer to the camera than so many metres grows no thicker any more. */
const SLIMS = 6;
let glass = false;
/**
 * Lets near things dissolve like glass instead of in dots: every pixel has several samples, and a share of
 * them stays free. Works only on a canvas with samples; returns whether it does.
 */
export function glassy(renderer, scene) {
  const gl = renderer.getContext();
  if (!gl.getContextAttributes()?.antialias) return false;
  glass = true;
  world.uGrainy.value = 0;
  for (const material of veils) {
    material.alphaToCoverage = true;
    material.needsUpdate = true;
  }
  // The share is written as opacity. The picture itself must stay opaque, or the page would shine through.
  scene.onAfterRender = () => {
    if (renderer.getRenderTarget()) return;
    // By way of three, which remembers what it clears with. Behind its back every other picture had black around a room.
    renderer.state.buffers.color.setClear(0, 0, 0, 1);
    gl.colorMask(false, false, false, true);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.colorMask(true, true, true, true);
  };
  return true;
}

/*
 * Shadows with a drawn edge. three softens them with a pattern that turns from pixel to pixel, and where the
 * light is cut into two tones such an edge looks frayed. Nine fixed taps, which together weigh five by five
 * shadow pixels like a tent, give an even slope instead. The cut through it is a smooth line.
 */
const TENT = /* glsl */ `
  vec2 cell = shadowCoord.xy * shadowMapSize + 0.5;
  vec2 base = floor(cell);
  vec2 s = cell - base;
  base = (base - 0.5) / shadowMapSize;
  vec3 wx = vec3(4.0 - 3.0 * s.x, 7.0, 1.0 + 3.0 * s.x);
  vec3 wy = vec3(4.0 - 3.0 * s.y, 7.0, 1.0 + 3.0 * s.y);
  vec3 dx = (vec3(3.0 - 2.0 * s.x, 3.0 + s.x, s.x) / wx + vec3(-2.0, 0.0, 2.0)) / shadowMapSize.x;
  vec3 dy = (vec3(3.0 - 2.0 * s.y, 3.0 + s.y, s.y) / wy + vec3(-2.0, 0.0, 2.0)) / shadowMapSize.y;
  shadow = 0.0;
  for (int j = 0; j < 3; j ++) for (int i = 0; i < 3; i ++) shadow += wx[i] * wy[j] * texture(shadowMap, vec3(base + vec2(dx[i], dy[j]), shadowCoord.z));
  shadow /= 144.0;
`;
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  /vec2 texelSize = vec2\( 1\.0 \) \/ shadowMapSize;[\s\S]*?\) \* 0\.2;/,
  TENT,
);

export const BEND_GLSL = /* glsl */ `
  uniform vec3 uFocus; uniform float uBend;
  vec3 bend(vec3 p) { vec2 d = p.xz - uFocus.xz; p.y -= uBend * dot(d, d); return p; }
`;

/**
 * Two tones per vertex: "color" in the light, "shade" in the shadow. "fx" holds how much the
 * surface shines and how much it glows by itself. "tones" adds code of a material that draws more:
 * vertex and move for the vertices, head, first (may discard) and body (may change both tones) for the pixels.
 * snow: snow lies on it in winter. leaf: it turns with the seasons. fruit: it is a blossom first and an apple later.
 * rooted: many things in one shape, and the attribute "foot" says for each of them how high the ground is on which it sways.
 */
export function toon({
  map = null,
  transparent = false,
  side = THREE.FrontSide,
  decal = 0,
  cut = 0,
  wave = 0,
  rooted = false,
  veil = false,
  snow = false,
  leaf = false,
  fruit = false,
  thin = 0,
  tones = '',
  aloof = tones ? (tones.aloof ?? '') : '',
  uniforms = {},
} = {}) {
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, map, transparent, side });
  if (decal) {
    material.polygonOffset = true;
    material.polygonOffsetFactor = -decal;
    material.polygonOffsetUnits = -decal * 2;
    material.depthWrite = false;
  }
  if (cut) material.alphaTest = cut;
  if (veil && !transparent) {
    veils.add(material);
    material.addEventListener('dispose', () => veils.delete(material));
    material.alphaToCoverage = glass;
  }
  material.customProgramCacheKey = () =>
    `toon${wave ? `w${wave}` : ''}${rooted ? 'r' : ''}${veil ? 'v' : ''}${map ? 'm' : ''}${snow ? 's' : ''}${leaf ? 'l' : ''}${fruit ? 'f' : ''}${thin ? `t${thin}` : ''}${tones ? tones.key : aloof ? 'a' : ''}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, world, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        ${BEND_GLSL}
        uniform float uTime; uniform float uWind; uniform float uFall; uniform float uFrost; uniform float uYoung;
        uniform vec3 uFruit; uniform vec3 uFruitDark; uniform float uFruitSize;
        attribute vec3 tone; attribute vec3 shade; attribute vec2 fx;
        ${rooted ? 'attribute float foot;' : ''}
        varying vec3 vTone; varying vec3 vShade; varying vec2 vFx; varying vec3 vWorld;
        ${tones ? (tones.vertex ?? '') : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTone = tone; vShade = shade; vFx = fx;
        ${leaf ? LEAVES : ''}
        ${fruit ? 'vTone = uFruit; vShade = uFruitDark; transformed += normal * 0.115 * (uFruitSize - 1.0);' : ''}
        ${thin ? `transformed -= normal * ${thin.toFixed(4)} * (1.0 - min(1.0, distance((modelMatrix * vec4(transformed, 1.0)).xyz, cameraPosition) / ${SLIMS.toFixed(1)}));` : ''}
        ${tones ? (tones.move ?? '') : ''}`,
      )
      .replace(
        '#include <project_vertex>',
        `vec4 wPos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wPos = instanceMatrix * wPos;
        #endif
        wPos = modelMatrix * wPos;
        ${wave ? 'wPos.xz += sin(uTime * 1.7 + wPos.x * 0.9 + wPos.z * 0.7) * 0.05 * uWind * max(0.0, transformed.y - FOOT) * float(WAVE);' : ''}
        vWorld = wPos.xyz;
        vec4 mvPosition = viewMatrix * vec4(bend(wPos.xyz), 1.0);
        gl_Position = projectionMatrix * mvPosition;`,
      );
    if (wave)
      shader.vertexShader = `#define WAVE ${wave.toFixed(2)}\n#define FOOT ${rooted ? 'foot' : '0.0'}\n${shader.vertexShader}`;
    if (aloof) {
      // A head takes no shadow from what is as near to it as its own hat, or faces look stained.
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\n        uniform float uAloof;')
        .replace(
          '#include <lights_fragment_begin>',
          `float aloof = uAloof * (${aloof});\n        #define shadowBias shadowBias - aloof\n        #include <lights_fragment_begin>\n        #undef shadowBias`,
        );
    }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uLit; uniform vec3 uDark; uniform vec4 uLamps[6]; uniform float uLampOn;
        uniform vec3 uAir; uniform float uAirFrom; uniform float uAirTo; uniform vec3 uFocus; uniform float uTime; uniform float uNear;
        uniform vec2 uVeil; uniform float uGrainy; uniform float uGrey; uniform float uSnow;
        uniform float uSwap; uniform vec3 uSwapOne; uniform vec3 uSwapTwo;
        ${tones ? (tones.head ?? '') : ''}
        varying vec3 vTone; varying vec3 vShade; varying vec2 vFx; varying vec3 vWorld;`,
      )
      .replace(
        '#include <map_fragment>',
        `${
          veil
            ? `float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        // Only what lies between the camera and the player, who stands in the middle of the picture.
        float gone = (1.0 - smoothstep(uNear - 1.5, uNear, vViewPosition.z)) * (1.0 - smoothstep(uVeil.x, uVeil.y, length(vViewPosition.xy)));
        // Between two steps of the glass a little grain softens the border.
        float keep = 1.0 - gone + (grain - 0.5) * 0.24 * step(0.001, gone);
        if (uGrainy > 0.5 ? gone > grain : keep < 0.12) discard;
        if (uGrainy < 0.5) diffuseColor.a *= clamp(keep, 0.0, 1.0);`
            : ''
        }
        ${tones ? (tones.first ?? '') : ''}
        vec4 drawn = vec4(1.0);
        #ifdef USE_MAP
          drawn = texture2D(map, vMapUv);
          diffuseColor.a *= drawn.a;
        #endif`,
      )
      .replace(
        'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;',
        `// One white sun of strength PI: what arrives here is N.L times the shadow, nothing else.
        float sun = reflectedLight.directDiffuse.r;
        vec3 toEye = normalize(vViewPosition);
        float rim = 1.0 - saturate(dot(normal, toEye));
        // The border between the tones is crisp, as in the drawings, and just soft enough not to flicker.
        float lit = smoothstep(0.30, 0.40, sun);
        // Towards its outline a round thing turns into its shade tone. That keeps an arm apart from the belly behind it.
        lit *= 1.0 - 0.55 * smoothstep(0.70, 0.98, rim);
        vec3 lightTone = vTone * drawn.rgb;
        vec3 darkTone = vShade * drawn.rgb;
        ${snow ? 'float cover = 1.0;' : ''}
        float glow = vFx.y;
        ${tones ? tones.body : ''}
        #ifndef USE_MAP
          ${SWAP}
        #endif
        ${snow ? SNOW : ''}
        // Under clouds there is no crisp shadow.
        lit = mix(lit, 0.42 + 0.5 * lit, uGrey);
        // The light ellipses of the drawings: one soft patch where the surface looks towards sun and eye.
        #if NUM_DIR_LIGHTS > 0
          vec3 halfway = normalize(directionalLights[0].direction + toEye);
          float gleam = smoothstep(0.968, 0.978, dot(normal, halfway)) * vFx.x * lit;
          lightTone = mix(lightTone, min(vec3(1.0), lightTone * 1.32 + 0.07), min(1.0, gleam));
          lightTone = mix(lightTone, vec3(1.0), clamp(gleam - 1.0, 0.0, 1.0) * 0.8);
        #endif
        vec3 outgoingLight = mix(darkTone * uDark, lightTone * uLit, lit);
        // Lamps after dusk bring the light tone back, a little warmer.
        float warm = 0.0;
        for (int i = 0; i < 6; i++) {
          float d = distance(vWorld, uLamps[i].xyz) / uLamps[i].w;
          warm = max(warm, 1.0 - smoothstep(0.35, 1.0, d));
        }
        outgoingLight = mix(outgoingLight, lightTone * vec3(1.0, 0.80, 0.52), warm * uLampOn * 0.8);
        // Positive: glows always. Negative: a window or a lamp, dark by day and yellow after dusk. At −2 it is paper, which keeps its colour.
        outgoingLight = mix(outgoingLight, lightTone, max(0.0, glow));
        vec3 shine = glow < -1.5 ? min(vec3(1.0), lightTone * vec3(1.14, 1.04, 0.92) + 0.03) : vec3(1.0, 0.65, 0.07);
        outgoingLight = mix(outgoingLight, shine, clamp(-glow, 0.0, 1.0) * uLampOn);
        float air = smoothstep(uAirFrom, uAirTo, distance(vWorld.xz, uFocus.xz));
        outgoingLight = mix(outgoingLight, uAir, air * 0.62 * (1.0 - clamp(abs(glow), 0.0, 1.0) * uLampOn));`,
      );
  };
  return material;
}

/* ------------------------------------------------------------------ tones */

const parsed = new Map();
/** A drawn colour as the renderer wants it. */
export function ink(hex) {
  let color = parsed.get(hex);
  if (!color) {
    color = new THREE.Color(hex);
    parsed.set(hex, color);
  }
  return color;
}

/** A tone is [light, shade, shine, glow]. A tone may also be a function of the place on the surface. */
export function paint(geometry, tone) {
  const count = geometry.attributes.position.count;
  const light = new Float32Array(count * 3);
  const dark = new Float32Array(count * 3);
  const fx = new Float32Array(count * 2);
  const at = geometry.attributes.position;
  for (let i = 0; i < count; i += 1) {
    const [a, b = a, shine = 0, glow = 0] =
      typeof tone === 'function' ? tone(at.getX(i), at.getY(i), at.getZ(i)) : tone;
    const lit = a.isColor ? a : ink(a);
    const shade = b.isColor ? b : ink(b);
    light.set([lit.r, lit.g, lit.b], i * 3);
    dark.set([shade.r, shade.g, shade.b], i * 3);
    fx.set([shine, glow], i * 2);
  }
  geometry.setAttribute('tone', new THREE.BufferAttribute(light, 3));
  geometry.setAttribute('shade', new THREE.BufferAttribute(dark, 3));
  geometry.setAttribute('fx', new THREE.BufferAttribute(fx, 2));
  return geometry;
}

/**
 * Cuts all faces that lie on both sides of a border along an axis. A face is a list of corners, as many as it needs, so it
 * is not cut up any more than that. at, out: the places and the normals of all corners, which grow with it.
 */
function cut(at, out, faces, axis, border) {
  const sides = Array.from({ length: at.length / 3 }, (_, i) => {
    const far = at[i * 3 + axis] - border;
    return Math.abs(far) < 1e-6 ? 0 : Math.sign(far);
  });
  const made = new Map();
  /** The corner where the edge from a to b crosses the border. Both faces beside it share it. */
  const between = (a, b) => {
    const key = a < b ? `${a} ${b}` : `${b} ${a}`;
    if (!made.has(key)) {
      const [p, q] = [at[a * 3 + axis], at[b * 3 + axis]];
      const t = (border - p) / (q - p);
      const mix = (list, k) => list[a * 3 + k] + (list[b * 3 + k] - list[a * 3 + k]) * t;
      const normal = [0, 1, 2].map((k) => mix(out, k));
      const long = Math.hypot(...normal) || 1;
      made.set(key, at.length / 3);
      at.push(...[0, 1, 2].map((k) => (k === axis ? border : mix(at, k))));
      out.push(...normal.map((v) => v / long));
    }
    return made.get(key);
  };
  return faces.flatMap((face) => {
    if (!face.some((i) => sides[i] > 0) || !face.some((i) => sides[i] < 0)) return [face];
    return [1, -1].map((half) =>
      face.flatMap((i, k) => {
        const next = face[(k + 1) % face.length];
        return [...(sides[i] === -half ? [] : [i]), ...(sides[i] * sides[next] < 0 ? [between(i, next)] : [])];
      }),
    );
  });
}

/**
 * Paints a shape in several tones, each of which begins exactly where another one ends, whatever corners it has: it is cut
 * there first. borders: where that is along an axis, between two places on it. tone: a function of the place, which gives
 * the same list for the same tone.
 */
export function tile(geometry, borders, tone) {
  const at = [...geometry.attributes.position.array];
  const out = [...geometry.attributes.normal.array];
  const given = geometry.index?.array ?? Array.from({ length: at.length / 3 }, (_, i) => i);
  let faces = Array.from({ length: given.length / 3 }, (_, n) => [...given.slice(n * 3, n * 3 + 3)]);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  for (const axis of [0, 1, 2])
    for (const border of borders(axis, min.getComponent(axis), max.getComponent(axis)))
      faces = cut(at, out, faces, axis, border);

  // A corner on a border belongs to the tones on both of its sides, so there is one of it for each.
  const [index, corners, inks, known] = [[], [], [], new Map()];
  for (const face of faces) {
    // Asked a hair below the surface. Otherwise a side that lies on a border would not know what it belongs to.
    const middle = [0, 1, 2].map(
      (k) => face.reduce((sum, i) => sum + at[i * 3 + k] - out[i * 3 + k] * 1e-4, 0) / face.length,
    );
    const ink = tone(...middle);
    if (!known.has(ink)) known.set(ink, new Map());
    const mine = known.get(ink);
    const own = face.map((i) => {
      if (!mine.has(i)) {
        mine.set(i, corners.length);
        corners.push(i);
        inks.push(ink);
      }
      return mine.get(i);
    });
    for (let k = 2; k < own.length; k += 1) index.push(own[0], own[k - 1], own[k]);
  }
  const tiled = new THREE.BufferGeometry();
  const listed = (list) =>
    new THREE.Float32BufferAttribute(
      corners.flatMap((i) => list.slice(i * 3, i * 3 + 3)),
      3,
    );
  tiled.setAttribute('position', listed(at));
  tiled.setAttribute('normal', listed(out));
  tiled.setIndex(index);
  // One corner after the other gets its tone.
  const next = inks.values();
  return paint(tiled, () => next.next().value);
}

export const blend = (a, b, t) => ink(a).clone().lerp(ink(b), t);

/** Moves, turns (degrees) and scales a geometry. */
export function put(geometry, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  const scale = typeof s === 'number' ? [s, s, s] : s;
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r.map((v) => (v * Math.PI) / 180))),
    new THREE.Vector3(...scale),
  );
  geometry.applyMatrix4(matrix);
  if (scale[0] * scale[1] * scale[2] < 0) flip(geometry);
  return geometry;
}

function flip(geometry) {
  const index = geometry.index;
  if (index) {
    const a = index.array;
    for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]];
  } else {
    for (const name of Object.keys(geometry.attributes)) {
      const { array, itemSize } = geometry.attributes[name];
      for (let i = 0; i < array.length; i += itemSize * 3)
        for (let k = 0; k < itemSize; k += 1)
          [array[i + k], array[i + itemSize + k]] = [array[i + itemSize + k], array[i + k]];
    }
  }
}

export const SHARED = toon();
/** For everything that can come between the camera and the player. */
export const VEIL = toon({ veil: true });
/** The same, but out in the open, where it snows in winter. */
export const OPEN = toon({ veil: true, snow: true });

/** Collects painted shapes and joins them into one mesh, so that a figure costs few draw calls. */
export class Kit {
  parts = [];
  /** Adds a shape with its tone. The same shape can be placed at once. */
  add(geometry, tone, place) {
    if (place) put(geometry, place);
    paint(geometry, tone);
    this.parts.push(geometry);
    return this;
  }
  /** The same on both sides: mirrored at x = 0. */
  pair(make, tone, place = {}, toneRight = tone) {
    const { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = place;
    const scale = typeof s === 'number' ? [s, s, s] : s;
    this.add(make(), tone, { p, r, s: scale });
    this.add(make(), toneRight, {
      p: [-p[0], p[1], p[2]],
      r: [r[0], -r[1], -r[2]],
      s: [-scale[0], scale[1], scale[2]],
    });
    return this;
  }
  geometry() {
    let count = 0;
    let indices = 0;
    for (const g of this.parts) {
      count += g.attributes.position.count;
      indices += g.index ? g.index.count : g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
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
      const c = g.attributes.position.count;
      if (g.index) for (let i = 0; i < g.index.count; i += 1) index[n + i] = g.index.array[i] + v;
      else for (let i = 0; i < c; i += 1) index[n + i] = i + v;
      n += g.index ? g.index.count : c;
      v += c;
    }
    names.forEach(([name, size], i) => out.setAttribute(name, new THREE.BufferAttribute(arrays[i], size)));
    out.setIndex(new THREE.BufferAttribute(index, 1));
    return out;
  }
  /** One mesh whose own origin is the pivot, given in the coordinates of the drawing. */
  mesh(pivot = [0, 0, 0], material = SHARED) {
    const geometry = this.geometry();
    geometry.translate(-pivot[0], -pivot[1], -pivot[2]);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/* ------------------------------------------------------------------ curves */

export { through };

const EPS = 1e-3;

/** How finely round things are divided. Phones get by with fewer triangles. */
export const quality = { detail: 1 };
const fine = (n) => (n > 8 ? Math.max(8, Math.round(n * quality.detail)) : n);

/** A grid over a surface S(u, v) -> Vector3 with u, v in 0..1. Normals come from the surface itself. */
export function grid(surface, columns, rows, { uv = false, inside = false, exact = false } = {}) {
  const nu = exact ? columns : fine(columns);
  const nv = exact ? rows : fine(rows);
  const position = [];
  const normal = [];
  const uvs = [];
  const index = [];
  const du = new THREE.Vector3();
  const dv = new THREE.Vector3();
  for (let j = 0; j <= nv; j += 1) {
    for (let i = 0; i <= nu; i += 1) {
      const u = i / nu;
      const v = j / nv;
      const p = surface(u, v);
      const u0 = Math.max(0, u - EPS);
      const u1 = Math.min(1, u + EPS);
      const v0 = Math.max(0, v - EPS);
      const v1 = Math.min(1, v + EPS);
      // At a pole the ring has no width: step a little inwards for the direction around it.
      const vv = v < EPS ? EPS * 4 : v > 1 - EPS ? 1 - EPS * 4 : v;
      du.subVectors(surface(u1, vv), surface(u0, vv));
      dv.subVectors(surface(u, v1), surface(u, v0));
      const n = du.cross(dv).normalize();
      if (inside) n.negate();
      position.push(p.x, p.y, p.z);
      normal.push(n.x, n.y, n.z);
      if (uv) uvs.push(u, v);
      if (i < nu && j < nv) {
        const a = j * (nu + 1) + i;
        const b = a + 1;
        const c = a + nu + 1;
        const e = c + 1;
        if (inside) index.push(a, c, b, b, c, e);
        else index.push(a, b, c, b, e, c);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  if (uv) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.userData.net = { columns: nu, rows: nv };
  return geometry;
}

/* ------------------------------------------------------------------ shapes */

export function ball(rx, ry = rx, rz = rx, seg = 28) {
  const [columns, rows] = [fine(seg), Math.round(fine(seg) * 0.7)];
  const geometry = new THREE.SphereGeometry(1, columns, rows);
  geometry.userData.net = { columns, rows };
  geometry.deleteAttribute('uv');
  const p = geometry.attributes.position;
  const n = geometry.attributes.normal;
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    p.setXYZ(i, x * rx, y * ry, z * rz);
    const l = Math.hypot(x / rx, y / ry, z / rz);
    n.setXYZ(i, x / rx / l, y / ry / l, z / rz / l);
  }
  return geometry;
}

/**
 * A body from rings, bottom to top: [y, half width, half depth, x, z]. u runs around it and
 * starts at the front, v runs up.
 */
export class Body {
  constructor(rings, { square = 2 } = {}) {
    let length = 0;
    const ts = rings.map((ring, i) => {
      if (i) length += Math.hypot(ring[0] - rings[i - 1][0], ring[1] - rings[i - 1][1]) + 1e-3;
      return length;
    });
    const t = ts.map((v) => v / length);
    this.y = through(
      t,
      rings.map((r) => r[0]),
    );
    this.rx = through(
      t,
      rings.map((r) => r[1]),
    );
    this.rz = through(
      t,
      rings.map((r) => r[2]),
    );
    this.x = through(
      t,
      rings.map((r) => r[3] ?? 0),
    );
    this.z = through(
      t,
      rings.map((r) => r[4] ?? 0),
    );
    this.square = square;
    this.bottom = rings[0][0];
    this.top = rings[rings.length - 1][0];
  }
  /** A point at height share v and angle a (0 = front, positive to the viewer's right). */
  point(v, a, out = 0) {
    const e = 2 / this.square;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const sx = Math.sign(s) * Math.abs(s) ** e;
    const sz = Math.sign(c) * Math.abs(c) ** e;
    const rx = this.rx(v) + out;
    const rz = this.rz(v) + out;
    return new THREE.Vector3(this.x(v) + rx * sx, this.y(v), this.z(v) + rz * sz);
  }
  /** The height share at which the body reaches the height y. */
  at(y) {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 26; i += 1) {
      const mid = (lo + hi) / 2;
      if (this.y(mid) < y) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }
  skin(seg = 40, rows = 36) {
    return grid((u, v) => this.point(v, u * Math.PI * 2), seg, rows);
  }
  /** A layer of cloth over part of the body: between two heights and, per height, two angles. */
  cloth({ y0, y1, a0, a1, out = 4, seg = 40, rows = 20 }) {
    const v0 = this.at(y0);
    const v1 = this.at(y1);
    return grid(
      (u, v) => {
        const h = v0 + (v1 - v0) * v;
        const from = typeof a0 === 'function' ? a0(v) : a0;
        const to = typeof a1 === 'function' ? a1(v) : a1;
        return this.point(h, from + (to - from) * u, typeof out === 'function' ? out(v, u) : out);
      },
      seg,
      rows,
    );
  }
  /** The front of the body as seen in the drawing, for a drawn layer: x and y are those of the drawing. */
  front([x0, y0, x1, y1], out = 3, nu = 44, nv = 36) {
    return grid(
      (u, w) => {
        const y = Math.min(this.top - 0.5, Math.max(this.bottom + 0.5, y0 + (y1 - y0) * w));
        const v = this.at(y);
        const x = x0 + (x1 - x0) * u;
        const share = Math.max(-0.998, Math.min(0.998, (x - this.x(v)) / (this.rx(v) + out)));
        return this.point(v, Math.asin(share), out);
      },
      nu,
      nv,
      { uv: true },
    );
  }
}

/** The outline of a drawn path as distances from a centre, by angle: 0 points right, a quarter turn up. */
export function outlineOf(d, [cx, cy], grow = 0) {
  const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`);
  const points = paths[0].subPaths[0].getPoints(24).map((p) => [p.x - cx, -p.y - cy]);
  const steps = 1440;
  const table = new Float32Array(steps + 1);
  for (let k = 0; k <= steps; k += 1) {
    const a = (k / steps) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (let i = 0; i < points.length; i += 1) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[(i + 1) % points.length];
      // Where the ray from the centre crosses this side of the outline.
      const e0 = x0 * s - y0 * c;
      const e1 = x1 * s - y1 * c;
      if (e0 * e1 > 0 || e0 === e1) continue;
      const t = e0 / (e0 - e1);
      const far = (x0 + (x1 - x0) * t) * c + (y0 + (y1 - y0) * t) * s;
      if (far > table[k]) table[k] = far;
    }
    table[k] += grow;
  }
  return (a) => {
    const f = ((((a / (Math.PI * 2)) % 1) + 1) % 1) * steps;
    const i = Math.floor(f);
    return table[i] + (table[i + 1] - table[i]) * (f - i);
  };
}

/** Faces look a little further up than they are, so that the shade stays below the mouth. */
export function lifted(geometry, much = 0.34) {
  const { position, normal } = geometry.attributes;
  const n = new THREE.Vector3();
  for (let i = 0; i < normal.count; i += 1) {
    const front = Math.min(1, Math.max(0, (position.getZ(i) + 16) / 40));
    n.fromBufferAttribute(normal, i);
    n.x -= 0.2 * much * front;
    n.y += 0.72 * much * front;
    n.z += 0.66 * much * front;
    n.normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return geometry;
}

/**
 * A cushion, as if a drawing had been blown up: from the front its outline is exactly the drawn
 * one, towards the middle it rounds off to an ellipsoid. "bump" lets the front swell, for a snout.
 * With a region the front half becomes a layer that carries the drawing.
 */
export function pillow({
  centre: [cx, cy, cz],
  outline,
  core = outline,
  front,
  back,
  bump,
  region,
  out = 0,
  nu = 96,
  nv = 44,
  keen = 0.62,
}) {
  const surface = (u, v) => {
    const a = u * Math.PI * 2;
    const f = (region ? 0.5 + v * 0.5 : v) * Math.PI;
    const share = Math.sin(f);
    const depth = -Math.cos(f);
    const k = Math.min(1, Math.max(0, (share - keen) / (1 - keen)));
    const inner = core(a);
    const r = share * (inner + (outline(a) - inner) * k * k * (3 - 2 * k)) + out * share;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    let z = depth * (depth > 0 ? front : back) + out * depth;
    if (bump && depth > 0) z += bump(cx + x, cy + y) * Math.min(1, depth * 5);
    return new THREE.Vector3(cx + x, cy + y, cz + z);
  };
  const geometry = grid(surface, nu, region ? Math.round(nv / 2) : nv);
  if (region) {
    const [x0, y0, x1, y1] = region;
    const at = geometry.attributes.position;
    const uv = new Float32Array(at.count * 2);
    for (let i = 0; i < at.count; i += 1) uv.set([(at.getX(i) - x0) / (x1 - x0), (at.getY(i) + y1) / (y1 - y0)], i * 2);
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  return geometry;
}

/** A tube along points with a radius that may change: r is a number, a list or a function of t. */
export function sweep(
  points,
  r,
  { from = 0, to = 1, seg = 18, rows = 24, caps = true, flat = 1, closed = false } = {},
) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))),
    closed,
    'centripetal',
  );
  const radius =
    typeof r === 'function'
      ? r
      : Array.isArray(r)
        ? through(
            r.map((_, i) => i / (r.length - 1)),
            r,
          )
        : () => r;
  const steps = 60;
  const frames = curve.computeFrenetFrames(steps, closed);
  const frameAt = (t) => {
    const f = Math.min(steps - 1e-4, Math.max(0, t * steps));
    const i = Math.floor(f);
    const k = f - i;
    return {
      n: frames.normals[i]
        .clone()
        .lerp(frames.normals[i + 1], k)
        .normalize(),
      b: frames.binormals[i]
        .clone()
        .lerp(frames.binormals[i + 1], k)
        .normalize(),
    };
  };
  const capRows = caps ? 5 : 0;
  const total = rows + capRows * 2;
  return grid(
    (u, v) => {
      const row = v * total;
      let t = from + ((to - from) * (row - capRows)) / rows;
      let shrink = 1;
      let push = 0;
      if (row < capRows) {
        const a = ((capRows - row) / capRows) * (Math.PI / 2);
        t = from;
        shrink = Math.cos(a);
        push = -Math.sin(a);
      } else if (row > total - capRows) {
        const a = ((row - (total - capRows)) / capRows) * (Math.PI / 2);
        t = to;
        shrink = Math.cos(a);
        push = Math.sin(a);
      }
      t = Math.min(1, Math.max(0, t));
      const rad = radius(t);
      const c = curve.getPointAt(t);
      const { n, b } = frameAt(t);
      const a = u * Math.PI * 2;
      const out = c
        .addScaledVector(n, Math.cos(a) * rad * shrink * flat)
        .addScaledVector(b, Math.sin(a) * rad * shrink);
      if (push) out.addScaledVector(curve.getTangentAt(t), push * rad);
      return out;
    },
    seg,
    total,
  );
}

/** A straight limb with round ends. */
export const limb = (a, b, ra, rb = ra, seg = 18) =>
  sweep([a, a.map((v, i) => (v + b[i]) / 2), b], [ra, (ra + rb) / 2, rb], { seg, rows: 6 });

/** The outline of a rounded rectangle, counter-clockwise, with the direction outwards at each point. */
function roundRect(w, h, r, seg) {
  const points = [];
  const corners = [
    [w / 2 - r, h / 2 - r, 0],
    [-w / 2 + r, h / 2 - r, 90],
    [-w / 2 + r, -h / 2 + r, 180],
    [w / 2 - r, -h / 2 + r, 270],
  ];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= seg; i += 1) {
      const a = ((start + (i / seg) * 90) * Math.PI) / 180;
      points.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a) });
    }
  }
  return points;
}

/**
 * Closes the seams of a flat shape. Cutting it into triangles can leave a corner in the middle of the edge of
 * its neighbour. Single pixels fall through there and glitter, so the neighbour is cut at that corner as well.
 * Takes and returns a shape without an index.
 */
export function mend(geometry) {
  const p = geometry.attributes.position.array;
  const corners = new Map();
  for (let i = 0; i < p.length; i += 3)
    corners.set(`${p[i].toFixed(5)},${p[i + 1].toFixed(5)},${p[i + 2].toFixed(5)}`, [p[i], p[i + 1], p[i + 2]]);
  const names = Object.keys(geometry.attributes);
  const read = (i) =>
    names.map((name) =>
      Array.from(
        geometry.attributes[name].array.subarray(
          i * geometry.attributes[name].itemSize,
          (i + 1) * geometry.attributes[name].itemSize,
        ),
      ),
    );
  const at = names.indexOf('position');
  const open = [];
  for (let i = 0; i < p.length / 3; i += 3) open.push([read(i), read(i + 1), read(i + 2)]);
  const done = [];
  while (open.length) {
    const tri = open.pop();
    let cut = null;
    for (let e = 0; e < 3 && !cut; e += 1) {
      const [a, b] = [tri[e][at], tri[(e + 1) % 3][at]];
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(...d);
      if (l < 1e-3) continue;
      for (const c of corners.values()) {
        const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const s = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l;
        if (s < 1e-4 || s > l - 1e-4) continue;
        if (Math.hypot(v[0] - (d[0] * s) / l, v[1] - (d[1] * s) / l, v[2] - (d[2] * s) / l) > 1e-5) continue;
        cut = [e, s / l, c];
        break;
      }
    }
    if (!cut) {
      done.push(tri);
      continue;
    }
    const [e, t, c] = cut;
    const [q, r, o] = [tri[e], tri[(e + 1) % 3], tri[(e + 2) % 3]];
    const middle = q.map((values, n) => (n === at ? [...c] : values.map((v, m) => v + (r[n][m] - v) * t)));
    open.push([q, middle, o], [middle, r, o]);
  }
  if (done.length * 9 === p.length) return geometry;
  const out = new THREE.BufferGeometry();
  names.forEach((name, n) =>
    out.setAttribute(
      name,
      new THREE.Float32BufferAttribute(
        done.flatMap((tri) => tri.flatMap((corner) => corner[n])),
        geometry.attributes[name].itemSize,
      ),
    ),
  );
  return out;
}

/**
 * A slab with rounded corners and rounded edges, such as a television, a book or a plank. On a thin one they are as round
 * as it has room for: beyond that its sides would cross each other.
 */
export function slab(w, h, d, r = 6, edge = 3, seg = 6, bevel = 4) {
  const half = Math.min(w, h) / 2;
  const soft = Math.min(edge, d / 2, half);
  const outline = roundRect(w, h, Math.min(Math.max(r, soft + 0.01), half), seg);
  const rows = [];
  for (let i = 0; i <= bevel; i += 1) {
    const a = (1 - i / bevel) * (Math.PI / 2);
    rows.push({
      z: -d / 2 + soft - Math.sin(a) * soft,
      inset: soft - Math.cos(a) * soft,
      nz: -Math.sin(a),
      nr: Math.cos(a),
    });
  }
  for (let i = 0; i <= bevel; i += 1) {
    const a = (i / bevel) * (Math.PI / 2);
    rows.push({
      z: d / 2 - soft + Math.sin(a) * soft,
      inset: soft - Math.cos(a) * soft,
      nz: Math.sin(a),
      nr: Math.cos(a),
    });
  }
  const position = [];
  const normal = [];
  const index = [];
  const n = outline.length;
  for (const row of rows)
    for (const p of outline) {
      position.push(p.x - p.nx * row.inset, p.y - p.ny * row.inset, row.z);
      normal.push(p.nx * row.nr, p.ny * row.nr, row.nz);
    }
  for (let j = 0; j < rows.length - 1; j += 1)
    for (let i = 0; i < n; i += 1) {
      const a = j * n + i;
      const b = j * n + ((i + 1) % n);
      index.push(a, b, a + n, b, b + n, a + n);
    }
  for (const [row, sign] of [
    [0, -1],
    [rows.length - 1, 1],
  ]) {
    const start = position.length / 3;
    position.push(0, 0, rows[row].z);
    normal.push(0, 0, sign);
    for (const p of outline) {
      position.push(p.x - p.nx * rows[row].inset, p.y - p.ny * rows[row].inset, rows[row].z);
      normal.push(0, 0, sign);
    }
    for (let i = 0; i < n; i += 1) {
      const a = start + 1 + i;
      const b = start + 1 + ((i + 1) % n);
      if (sign > 0) index.push(start, a, b);
      else index.push(start, b, a);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

/** A turned piece: profile as [radius, y] from bottom to top. Corners stay corners. */
export function turned(profile, around = 32) {
  const seg = fine(around);
  const position = [];
  const normal = [];
  const index = [];
  for (let k = 0; k < profile.length - 1; k += 1) {
    const [r0, y0] = profile[k];
    const [r1, y1] = profile[k + 1];
    const l = Math.hypot(r1 - r0, y1 - y0) || 1;
    const nr = (y1 - y0) / l;
    const ny = -(r1 - r0) / l;
    const start = position.length / 3;
    for (let i = 0; i <= seg; i += 1) {
      const a = (i / seg) * Math.PI * 2;
      const s = Math.sin(a);
      const c = Math.cos(a);
      position.push(s * r0, y0, c * r0, s * r1, y1, c * r1);
      normal.push(s * nr, ny, c * nr, s * nr, ny, c * nr);
      if (i < seg) {
        const v = start + i * 2;
        index.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  geometry.userData.net = { columns: seg, rows: profile.length - 1, strips: true };
  return geometry;
}

export const ring = (radius, tube, seg = 36, sides = 12, arc = Math.PI * 2) => {
  const geometry = new THREE.TorusGeometry(radius, tube, sides, fine(seg), arc);
  geometry.deleteAttribute('uv');
  return geometry;
};

/**
 * A flat shape from the path of a drawing (y grows downwards there), made thick. Between its edges it is never thinner
 * than "least".
 */
export function plate(d, depth = 4, edge = 1, seg = 10, least = 0.01) {
  const loader = new SVGLoader();
  const { paths } = loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`);
  const shapes = paths.flatMap((path) => path.toShapes());
  const geometry = new THREE.ExtrudeGeometry(shapes, {
    depth: Math.max(least, depth - edge * 2),
    bevelEnabled: edge > 0,
    bevelThickness: edge,
    bevelSize: edge,
    bevelOffset: -edge,
    bevelSegments: 2,
    curveSegments: seg,
  });
  geometry.deleteAttribute('uv');
  geometry.translate(0, 0, -depth / 2 + edge);
  put(geometry, { s: [1, -1, 1] });
  return geometry;
}

/**
 * A flat band along points, such as a ribbon, a fin or a strap. "wide" and "thick" are half the
 * width and half the thickness, numbers or functions of t. "across" says which way the width goes.
 */
export function band(points, wide, thick, across, { seg = 10, rows = 30, closed = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))),
    closed,
    'centripetal',
  );
  const w = typeof wide === 'function' ? wide : () => wide;
  const d = typeof thick === 'function' ? thick : () => thick;
  return grid(
    (u, v) => {
      const p = curve.getPointAt(v);
      const along = curve.getTangentAt(v);
      const side = across(p, v, along).clone();
      side.addScaledVector(along, -side.dot(along)).normalize();
      const out = side.clone().cross(along).normalize();
      const a = u * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      return p
        .addScaledVector(side, Math.sign(c) * Math.abs(c) ** 0.6 * w(v))
        .addScaledVector(out, Math.sign(s) * Math.abs(s) ** 0.6 * d(v));
    },
    seg,
    rows,
    { inside: true },
  );
}

/** A bow with its knot at the origin, looking to the front: two loops, two tails. */
export function bow(kit, { wide = 60, high = 30, deep = 15, tail = 46, tones, place = {} }) {
  const [cloth, fold, knot] = tones;
  const parts = [];
  for (const side of [-1, 1]) {
    // A loop starts narrow at the knot, swells and closes in a round end that hangs a little.
    const loop = grid(
      (u, v) => {
        const a = u * Math.PI * 2 * side;
        const swell =
          v < 0.72
            ? 0.3 + 0.7 * Math.sin((v / 0.72) * (Math.PI / 2)) ** 1.1
            : Math.sqrt(Math.max(0, 1 - ((v - 0.72) / 0.28) ** 2));
        const dent = 1 - 0.13 * Math.max(0, Math.cos(a - Math.PI / 2)) * Math.sin(Math.PI * Math.min(1, v * 1.2));
        return new THREE.Vector3(
          side * (wide * 0.06 + wide * 0.94 * v),
          Math.cos(a) * high * swell - 5 * v * v,
          Math.sin(a) * deep * swell * dent,
        );
      },
      26,
      18,
    );
    parts.push([loop, cloth]);
    for (const [dy, l] of [
      [0.34, 0.5],
      [-0.02, 0.62],
      [-0.36, 0.46],
    ])
      parts.push([
        limb(
          [side * wide * 0.13, dy * high * 0.45, deep * 0.62],
          [side * wide * l, dy * high * 1.05, deep * 0.98],
          2.3,
          0.8,
          8,
        ),
        fold,
      ]);
    if (tail) {
      const end = plate(
        `M-4,0 L10,-2 C16,${tail * 0.4} 20,${tail * 0.7} 26,${tail * 0.94} L13,${tail * 0.86} L5,${tail * 1.06} C4,${tail * 0.7} 0,${tail * 0.4} -4,0 Z`,
        5,
        1.6,
      );
      parts.push([put(end, { p: [side * 3, -4, -deep * 0.25], r: [6, 0, side * 14], s: [side, 1, 1] }), fold]);
    }
  }
  parts.push([ball(wide * 0.15, high * 0.42, deep * 0.98, 18), knot]);
  for (const [geometry, tone] of parts) kit.add(geometry, tone, place);
  return kit;
}
