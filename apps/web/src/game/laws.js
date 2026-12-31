/*
 * The law of the day, as one sees, hears and feels it. Which one holds the rules know, what it says is in the content, and
 * what it looks like comes with the pack. It goes for everybody who is on its island, in one of its rooms or on one of its
 * slides. At sea, in a house and in front of the mirror nobody has to mind it.
 */
import * as rules from '@wimpelbucht/rules/play';
import { clamp, custom, ease } from '../actors.js';
import { world } from '../kit.js';
import { art } from '../packs/art.js';
import { wearing } from '../packs/worn.js';
import { content, store } from './store.js';
import { text } from './words.js';

const LIGHTS = { red: [1, 0, 0], green: [0, 1, 0], blue: [0, 0, 1] };
/** If the snow is to fall upwards there has to be some. */
const SNOWS = 0.75;

/* ------------------------------------------------------------------ what holds where one is */

export class Laws {
  /** The law one has to mind right now: { island, id, law, words, look }, or null. */
  now = null;
  key = '';
  /** How far the light has become that of another hour, and which one that is. */
  late = 0;
  hour = 12;
  /** Somebody is asleep nearby. Every chapter says so itself as long as it goes on. */
  hush = false;
  /** How much it snows because of it, and how the snow falls: 1 is down and -1 is up. */
  snow = 0;
  fall = 1;

  /** here: the island whose ground one stands on, or null. */
  mind(here) {
    const law = here && rules.lawAt(content, store.world, here);
    const key = law ? `${here} ${law.id}` : '';
    if (key === this.key) return;
    this.key = key;
    const look = (law && art.islands[here].laws[law.id]) || {};
    this.now = law ? { island: here, id: law.id, law, words: text(law), look } : null;
    Object.assign(custom, {
      walks: look.walks ?? null,
      size: look.size ?? 1,
      wears: look.wears ? wearing(here, look.wears) : null,
    });
    if (look.swaps) {
      const [one, two] = look.swaps;
      world.uSwapOne.value.set(...LIGHTS[one]);
      world.uSwapTwo.value.set(...LIGHTS[two]);
    }
  }
  /** What everybody puts at the end of whatever they say, and whether they whisper it. */
  get manner() {
    return { ends: this.now?.words.ends ?? null, low: this.hush || Boolean(this.now?.look.whispers) };
  }
  /** The light, the snow and the colours follow slowly. */
  move(dt, here) {
    this.mind(here);
    if (!here) this.hush = false;
    const { hour = null, snow = null, swaps = null } = this.now?.look ?? {};
    if (hour !== null) this.hour = hour;
    this.late = clamp(this.late + (hour === null ? -dt : dt) * 0.7, 0, 1);
    this.snow = snow ? SNOWS : 0;
    this.fall += ((snow === 'up' ? -1 : 1) - this.fall) * ease(1.6, dt);
    const { uSwap } = world;
    uSwap.value = clamp(uSwap.value + (swaps ? dt : -dt) * 1.4, 0, 1);
  }
}
