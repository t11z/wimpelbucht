/*
 * At the piano: eight keys for whoever wants to play, with a number each on the keyboard, and the tune of the
 * season for whoever would rather listen. The coloured dots on the keys are only there as long as somebody plays.
 */
import * as THREE from 'three';
import { ball, Kit, slab, VEIL } from '../kit.js';
import { sign } from './pictures.js';
import { score, TUNES } from './tunes.js';

/** Name, pitch in hertz and colour of the eight keys. */
const NOTES = [
  ['C', 261.63, ['#E0527B', '#B93A62']],
  ['D', 293.66, ['#F2943A', '#CC7024']],
  ['E', 329.63, ['#FFD24A', '#E0A52A']],
  ['F', 349.23, ['#5DBB78', '#3D9467']],
  ['G', 392, ['#27BFB0', '#178F86']],
  ['A', 440, ['#58A8E0', '#3A83BC']],
  ['H', 493.88, ['#8C9BF2', '#6B79CF']],
  ['C', 523.25, ['#C77BD8', '#A25AB4']],
];
/** Where the white keys lie in the frame of the piano: the first of them, and how far apart they are. */
const [FIRST, WIDE, ALL] = [-0.63, 0.084, 16];
const STEPS = [0, 2, 4, 5, 7, 9, 11];
/** The white key that sounds most like this pitch. The first one is the C in the middle. */
function keyOf(hz) {
  const half = Math.round(12 * Math.log2(hz / NOTES[0][1]));
  const n = Math.floor(half / 12) * 7 + STEPS.findLastIndex((step) => step <= ((half % 12) + 12) % 12);
  return Math.min(ALL - 1, Math.max(0, n));
}
/** Where one stands to play, in the frame of the piano. */
export const STAND = [-0.3, 0.66];

/**
 * one: the piano, as interior.js has it. look: holds the camera. season: of the tune. cheer(): somebody has liked it.
 * Goes on until one stops.
 */
export async function atPiano(game, chapter, { one, look, season, cheer = () => {} }) {
  const { noise, actors } = game;
  const { you } = actors;
  const group = new THREE.Group();
  const lights = NOTES.map(([, , tone], n) => {
    const x = FIRST + n * WIDE;
    group.add(new Kit().add(ball(0.024, 0.006, 0.024, 12), tone, { p: [x, 0.706, 0.238] }).mesh([0, 0, 0], VEIL));
    const light = new Kit().add(slab(0.05, 0.016, 0.19, 0.008, 0.004, 2, 2), [...tone, 0, -0.6]).mesh([0, 0, 0], VEIL);
    light.position.set(x, 0.702, 0.17);
    light.visible = false;
    group.add(light);
    return { mesh: light, left: 0 };
  });
  one.mesh.add(group);
  /** A key goes down: n of the white ones. */
  const down = (n, long = 0.3) => {
    you.strike(n % NOTES.length > 3 ? 1 : 0);
    const light = lights[n];
    if (light) light.left = Math.max(0.2, long);
  };
  let tune = null;
  you.keys = 1;
  await chapter.play(look, async ({ next, show, each, letters }) => {
    letters(Object.fromEntries(NOTES.map((_, n) => [String(n + 1), `note${n}`])));
    const off = each((t, dt) => {
      for (const light of lights) {
        light.left = Math.max(0, light.left - dt);
        light.mesh.visible = light.left > 0;
      }
      if (!tune) return;
      tune.at += dt;
      while (tune && tune.notes[tune.n]?.at <= tune.at) {
        const { hz, long, lead } = tune.notes[tune.n];
        tune.n += 1;
        noise.key(hz, { long, level: lead ? 0.07 : 0.026 });
        if (lead) down(keyOf(hz), Math.min(0.5, long * 0.8));
      }
      if (tune.at < tune.long + 0.6) return;
      tune = null;
      draw();
      you.hop(1);
      you.feel('happy', 2.5);
      cheer();
    });
    const draw = () =>
      show(`<div class="keys" role="group" aria-label="Tasten">${NOTES.map(([name, , tone], n) => `<button type="button" class="key" style="--tone:${tone[0]};--deep:${tone[1]}" data-do="note${n}" data-now aria-label="${name}">${name}</button>`).join('')}</div>
      <div class="deeds"><button type="button" class="plain-button" data-do="song">${sign(tune ? 'shut' : 'keys')}${tune ? 'Lieber selbst spielen' : 'Ein Stück spielen'}</button><button type="button" class="main-button" data-do="stop">Aufhören</button></div>`);
    draw();
    for (;;) {
      const what = await next(900, [...NOTES.map((_, n) => `note${n}`), 'song', 'stop']);
      if (!what || what === 'stop') break;
      if (what === 'song') {
        const { beat, bar, chords, lead, steps } = TUNES[season];
        tune = tune ? null : { ...score({ beat, bar, chords, lead, steps }), at: -0.5, n: 0 };
        draw();
        continue;
      }
      const n = Number(what.slice(4));
      if (tune) {
        tune = null;
        draw();
      }
      noise.key(NOTES[n][1]);
      down(n);
    }
    off();
  });
  you.keys = 0;
  group.removeFromParent();
  for (const mesh of group.children) mesh.geometry.dispose();
}
