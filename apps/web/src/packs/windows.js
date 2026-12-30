/*
 * Round windows, as one sees them from inside: far away behind the pane are the sea and the sky, as they are right now.
 * What comes in through them is to be seen in the air and on the floor. When they shut, it gets dark.
 */
import * as THREE from 'three';
import { BEND_GLSL, world } from '../kit.js';
import { HEAVEN, sky } from '../land.js';

const DEG = Math.PI / 180;
/** The light spreads a little on its way to the floor. */
const [NARROW, SPREAD] = [0.9, 1.3];
const AROUND = 40;

/** Outside there is snow in front of the window, then the water, then the horizon. */
function pane(r, high) {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...world, ...sky, uHigh: { value: high }, uR: { value: r }, uOut: { value: new THREE.Color() } },
    vertexShader: /* glsl */ `
      ${BEND_GLSL}
      varying vec3 vWorld; varying vec2 vAt;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vAt = position.xy;
        gl_Position = projectionMatrix * viewMatrix * vec4(bend(w.xyz), 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${HEAVEN}
      uniform vec3 uSea; uniform vec3 uDeep; uniform vec3 uShallow; uniform float uHigh; uniform float uR; uniform vec3 uOut;
      varying vec3 vWorld; varying vec2 vAt;
      /** Short white waves, as they are drawn on the sea. */
      float waves(vec2 p, float size, float seed) {
        vec2 c = floor(p / size); vec2 q = fract(p / size) - 0.5; float r = hash(c + seed);
        float shown = smoothstep(0.15, 0.6, sin(uTime * (0.5 + r * 0.5) + r * 40.0));
        return step(0.45, r) * (1.0 - smoothstep(0.02, 0.05, abs(q.y - 0.03 * sin(q.x * 16.0)))) * (1.0 - smoothstep(0.24 * shown, 0.28 * shown + 0.001, abs(q.x)));
      }
      void main() {
        vec3 d = normalize(vWorld - cameraPosition);
        vec3 color = heaven(d);
        if (d.y < -0.012) {
          float far = uHigh / -d.y;
          vec2 at = d.xz / length(d.xz) * far;
          vec3 water = mix(uShallow, uSea, smoothstep(15.0, 19.0, far));
          water = mix(water, uDeep, smoothstep(26.0, 60.0, far));
          vec2 side = normalize(vec2(d.z, -d.x));
          vec2 flat_ = vec2(dot(at, side), far) + uTime * vec2(0.25, 0.08);
          water = mix(water, vec3(1.0), 0.65 * waves(flat_, 5.0, 0.0) * (1.0 - smoothstep(60.0, 110.0, far)));
          water = mix(water, uAir, smoothstep(60.0, 260.0, far) * 0.75);
          float rim = 13.0 + 1.1 * sin(at.x * 0.7) + 0.7 * sin(at.y * 1.1 + 2.0);
          water = mix(uOut * vec3(0.96, 0.985, 1.0), water, smoothstep(rim - 0.12, rim + 0.12, far));
          color = mix(color, water, smoothstep(0.012, 0.016, -d.y));
        }
        // The pane itself: two strokes of light, and a darker hem where the ice begins.
        float slant = (vAt.x + vAt.y * 0.8) / uR;
        float gleam = smoothstep(0.02, 0.04, 0.13 - abs(slant - 0.42)) + smoothstep(0.02, 0.04, 0.05 - abs(slant - 0.72));
        color = mix(color, vec3(1.0), 0.2 * min(1.0, gleam));
        color = mix(color, uDeep, 0.35 * smoothstep(0.9, 1.0, length(vAt) / uR));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(new THREE.CircleGeometry(r, AROUND), material);
}

/** What all beams and all spots of light share: their colour and how strong they are. */
const LIGHT = { uTint: { value: new THREE.Color() }, uPower: { value: 0 } };
const shining = (attribute, body) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { ...world, ...LIGHT },
    vertexShader: /* glsl */ `
      ${BEND_GLSL}
      attribute float ${attribute}; varying float vK; varying vec3 vN; varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vK = ${attribute}; vN = normalize(mat3(modelMatrix) * normal); vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(bend(w.xyz), 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint; uniform float uPower; varying float vK; varying vec3 vN; varying vec3 vWorld;
      void main() { float a = 0.0; ${body} gl_FragColor = vec4(uTint, a * uPower);
        #include <colorspace_fragment>
      }`,
  });

/**
 * panes: { at, r, turn, tilt, falls } as a pack has them. Light falls in only where it says on which place of the floor.
 * high: how far above the water the windows are outside.
 */
export function windowsOf(panes, high) {
  const group = new THREE.Group();
  const beam = shining(
    'share',
    `float face = abs(dot(normalize(vN), normalize(cameraPosition - vWorld)));
     a = 0.17 * smoothstep(0.05, 0.6, face) * (0.3 + 0.7 * smoothstep(0.0, 0.3, vK)) * (1.0 - 0.72 * vK);`,
  );
  const spot = shining(
    'share',
    'a = 0.2 * (1.0 - smoothstep(0.93, 1.0, vK)) + 0.16 * (1.0 - smoothstep(0.62, 0.68, vK));',
  );
  const glass = [];
  /** Which way the light comes in, all panes taken together. */
  const from = new THREE.Vector3();
  for (const { at, r, turn, tilt = 0, falls } of panes) {
    const disc = pane(r, high);
    disc.position.set(...at);
    disc.rotation.set(tilt * DEG, turn * DEG, 0, 'YXZ');
    glass.push(disc.material);
    group.add(disc);
    if (!falls) continue;
    const [start, end] = [new THREE.Vector3(...at), new THREE.Vector3(falls[0], 0.012, falls[1])];
    from.add(start).sub(end);
    const [s, c] = [Math.sin(turn * DEG), Math.cos(turn * DEG)];
    const long = Math.hypot(end.x - start.x, end.z - start.z);
    /** The light falls slantwise, so what is round at the window is long on the floor. */
    const stretch = Math.min(1.7, Math.hypot(long, start.y) / start.y);
    const [dx, dz] = [(end.x - start.x) / long, (end.z - start.z) / long];
    const rings = Array.from({ length: AROUND + 1 }, (_, n) => {
      const a = (n / AROUND) * Math.PI * 2;
      const [u, v] = [Math.sin(a), Math.cos(a)];
      const above = new THREE.Vector3(u * c, v, -u * s).multiplyScalar(r * NARROW).add(start);
      // What comes in at the right stays at the right, and what comes in at the top gets farther.
      const [w, l] = [u * r * SPREAD, v * r * SPREAD * stretch];
      return { above, below: new THREE.Vector3(end.x + dz * w + dx * l, end.y, end.z - dx * w + dz * l) };
    });
    const [position, normal, share, index] = [[], [], [], []];
    const n = new THREE.Vector3();
    for (const [i, { above, below }] of rings.entries()) {
      const next = rings[(i + 1) % AROUND];
      n.crossVectors(below.clone().sub(above), next.above.clone().sub(above)).normalize();
      for (const [p, k] of [
        [above, 0],
        [below, 1],
      ]) {
        position.push(p.x, p.y, p.z);
        normal.push(n.x, n.y, n.z);
        share.push(k);
      }
      if (i < AROUND) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    }
    const shaft = new THREE.BufferGeometry();
    shaft.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    shaft.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    shaft.setAttribute('share', new THREE.Float32BufferAttribute(share, 1));
    shaft.setIndex(index);
    const pool = new THREE.BufferGeometry();
    const ring = rings.slice(0, AROUND).map(({ below }) => below);
    pool.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [end, ...ring].flatMap((p) => p.toArray()),
        3,
      ),
    );
    pool.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(Array.from({ length: AROUND + 1 }, () => [0, 1, 0]).flat(), 3),
    );
    pool.setAttribute('share', new THREE.Float32BufferAttribute([0, ...ring.map(() => 1)], 1));
    pool.setIndex(ring.flatMap((_, i) => [0, 1 + i, 1 + ((i + 1) % AROUND)]));
    for (const [geometry, material, order] of [
      [pool, spot, 5],
      [shaft, beam, 20],
    ]) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = order;
      group.add(mesh);
    }
  }
  const white = new THREE.Color(1, 1, 1);
  return {
    group,
    from,
    /** open: from 0 to 1. dusk: how late it is, 0 by day and 2 at night. out: what white looks like outside. */
    shine(open, dusk, out) {
      LIGHT.uTint.value.copy(sky.uSun.value).lerp(white, 0.55);
      const late = dusk < 1 ? 1 - 0.25 * dusk : 0.75 - 0.3 * (dusk - 1);
      LIGHT.uPower.value = open * late * (1 - 0.55 * sky.uCover.value);
      for (const { uniforms } of glass) uniforms.uOut.value.copy(out);
    },
  };
}
