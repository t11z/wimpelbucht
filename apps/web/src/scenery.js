/*
 * What the title and the game share: one canvas with one sun, one camera and one bay. Whichever of them comes first
 * builds it and the other one goes on with it, so the picture does not break off in between.
 */
import { shore } from './game/shore.js';
import { lend } from './game/shots.js';
import { Stage } from './stage.js';
import { Sound } from './voice.js';
import { Eye } from './voyage/eye.js';

const $ = (id) => document.getElementById(id);

/** Says on the first picture of the page what is being built, and lets the page breathe. */
export const step = async (text) => {
  $('loading-text').textContent = text;
  await new Promise((done) => setTimeout(done, 0));
};

function open() {
  try {
    return new Stage($('view'), { reach: 17 });
  } catch {
    $('loading-text').textContent =
      'Dieser Browser kann hier keine 3D-Grafik zeigen. In einem anderen Browser oder auf einem anderen Gerät klappt es.';
    throw new Error('no WebGL');
  }
}
export const stage = open();
lend(stage.renderer);
export const sound = new Sound();
/** What the bench hides of the picture, at the right and at the bottom. */
export const covered = () => {
  const box = $('bench');
  if (box.hidden) return [0, 0];
  const { top, left } = box.getBoundingClientRect();
  return top > innerHeight * 0.4 ? [0, innerHeight - top] : [innerWidth - left, 0];
};
export const eye = new Eye(stage, covered);

let built = null;
async function build() {
  // The signs and boards of the bay are painted with these.
  await Promise.all(
    ['800 20px "Shantell Sans"', '700 20px "Stardos Stencil"', '400 20px Andika'].map((font) =>
      document.fonts.load(font).catch(() => {}),
    ),
  );
  stage.daylight(0);
  return shore(stage.scene, step);
}
/** The bay itself. It is built once. */
export const raise = () => (built ??= build());
