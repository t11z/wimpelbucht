/*
 * What somebody is made of who turns to air when they leave: first the fur, and last whatever glows on it. As long as they
 * are there it looks like everything else, and brightens up a little while somebody strokes them.
 */
import { toon } from '../kit.js';
import { yearOf } from '../season.js';

/** Between two steps of the glass a little grain softens the border, as in kit.js. */
const WENT = /* glsl */ `
  float lasts = clamp(vFx.y, 0.0, 1.0);
  float late = uLate * smoothstep(0.7, 0.8, lasts);
  float went = smoothstep(mix(0.04 + 0.4 * lasts, DAWNS, late), mix(0.58 + 0.42 * lasts, 1.0, late), uGone);
  float left = 1.0 - went + (grain - 0.5) * 0.24 * step(0.001, went);
  if (uGrainy > 0.5 ? went > grain : left < 0.12) discard;
  if (uGrainy < 0.5) diffuseColor.a *= clamp(left, 0.0, 1.0);
`;
/** A light that runs over the fur from below, where the hand is. */
const JOY = /* glsl */ `
  float runs = 0.5 + 0.5 * sin(vWorld.y * 1.9 + vWorld.x * 0.7 - uTime * 3.1);
  lightTone = mix(lightTone, min(vec3(1.0), lightTone * 1.28 + 0.05), uJoy * runs * (1.0 - glow));
  darkTone = mix(darkTone, lightTone, 0.45 * uJoy * runs * (1.0 - glow));
`;

/** When the moon has got so far with leaving it is where the one of the sky begins to be. */
export const RISEN = 0.9;
/**
 * climate: the season that never ends where they are. moon: it is the moon, which does not turn to air before it is up there.
 * Each of them has a material of their own, or all would leave at once.
 */
export function airy({ climate, moon = false, snow = true } = {}) {
  const own = { uGone: { value: 0 }, uJoy: { value: 0 }, uLate: { value: moon ? 1 : 0 } };
  const material = toon({
    veil: true,
    snow,
    uniforms: { ...(climate && yearOf(climate)), ...own },
    tones: {
      key: 'airy',
      head: 'uniform float uGone; uniform float uJoy; uniform float uLate;',
      first: WENT.replace('DAWNS', RISEN.toFixed(2)),
      body: JOY,
    },
  });
  return {
    material,
    /** gone, joy: from 0 to 1. */
    look({ gone, joy }) {
      own.uGone.value = gone;
      own.uJoy.value = joy;
    },
  };
}
