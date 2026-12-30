/* What the others in the household see of a player, short enough to be sent around whenever it changes. */
import { TIMBRES, washed } from '../voyage/choices.js';
import { codeOf, readCode } from '../voyage/pattern.js';

const LONGEST = 12;
const some = (from, keys) => Object.fromEntries(keys.map((key) => [key, from[key]]));

/** Only what a name is made of. The server takes nothing else. */
const nameOf = (text) =>
  text
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N} .’'-]/gu, '')
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .slice(0, LONGEST)
    .trim() || 'Namenlos';

export const aboutOf = ({ name, recipe, flag, boat }) => ({
  name: nameOf(name),
  look: codeOf(recipe),
  voice: some(recipe.voice, ['timbre', 'pitch', 'pace']),
  flag: some(flag, ['sign', 'a', 'b']),
  boat: some(boat, ['hull', 'a', 'b', 'sail', 'c', 'd', 'print', 'bow']),
});

/** Their voice. One that this page does not know yet sounds bright. */
export const voiceOf = ({ voice }) => ({
  ...voice,
  timbre: TIMBRES.some(([id]) => id === voice.timbre) ? voice.timbre : 'bright',
});

/** The recipe of somebody who was described that way. Whatever cannot be read looks like somebody new. */
export function recipeOf(about) {
  let recipe = null;
  try {
    ({ recipe } = readCode(about.look) ?? {});
  } catch {
    // It comes from a later version of the page.
  }
  return { ...washed(), ...recipe, voice: voiceOf(about) };
}
