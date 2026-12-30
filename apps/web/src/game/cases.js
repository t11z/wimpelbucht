/*
 * The case of the day on an island, as the page knows it: what the rules say about it, and what somebody has found out so
 * far. The latter is only a note of one's own. No rule asks for it, and every day begins with an empty one.
 */
import * as rules from '@wimpelbucht/rules/play';
import { content, store } from './store.js';
import { text } from './words.js';

/** One of several ways to say something, and another one as n goes on. */
export const oneOf = (list, n) => list[n % list.length];

let last = { value: null };
/**
 * Today's case on an island, or null where there is none: what caseAt() of the rules says, and with it about, all that the
 * pack says about its cases, texts, and solved, whether one has solved it. Everybody who offers something asks for it all
 * the time, so it is only worked out anew when the world is another one.
 */
export function caseOn(id) {
  const { world, by } = store;
  const { day } = world;
  if (last.world === world && last.day === day && last.id === id && last.by === by) return last.value;
  const about = content.islands[id]?.cases;
  const today = about && rules.caseAt(content, world, id);
  const value = today ? { ...today, about, texts: text(about), solved: rules.hasSolved(world, by, id) } : null;
  last = { world, day, id, by, value };
  return value;
}

/**
 * What one has noted down there today. read: one has been at the board, told: one has heard that something has gone,
 * found: the traces one has read, counted from 0, asked: whoever has been asked, one after the other, and out: whoever one
 * has crossed out.
 */
export function notesOn(id) {
  const { day } = store.world;
  const notes = store.self.seen.cases?.[id];
  return notes?.day === day ? notes : { day, read: false, told: false, found: [], asked: [], out: [] };
}
export function note(id, more) {
  const { seen } = store.self;
  seen.cases = { ...seen.cases, [id]: { ...notesOn(id), ...more } };
  store.save();
}
/** Does somebody look for whoever has it? They have read what has gone, or stood before one of its traces. */
export const isOn = (id) => {
  const today = caseOn(id);
  const { read, found } = notesOn(id);
  return Boolean(today && !today.solved && (read || found.length));
};
/** What stands beside a trace. */
export const readsAs = ({ texts, traces }, n) => oneOf(texts.traits[traces[n].trait].traces, store.world.day + n);
/** What is said in a hole when one asks whoever lives there, by the names that a pack gives to these lines. */
export function saidIn(id, hole) {
  const today = caseOn(id);
  const { texts, thing, heard } = today;
  const { no, yes, sorry, lines } = texts.suspects[hole];
  const { asked } = notesOn(id);
  const n = asked.includes(hole) ? asked.indexOf(hole) : asked.length;
  return {
    ...lines,
    asks: oneOf(texts.asks, store.self.seen.asks ?? 0),
    no: oneOf(no, store.world.day),
    heard: oneOf(texts.traits[heard].heard, n),
    yes,
    why: texts.things[thing].why[hole],
    sorry,
  };
}
/** The title that so many cases are worth, or null. */
export function calledBy({ about, texts }, solved) {
  const rank = rules.rankOf(about, solved);
  return rank < 0 ? null : texts.ranks[rank];
}
/** How many cases one has solved there. */
export const solvedOn = (id) => store.me.cases?.[id]?.solved ?? 0;

/** What to do next about the case of an island, as goals.js wants it, or null. on: only if one is looking for it already. */
export function searching(id, { on = true } = {}) {
  const today = caseOn(id);
  if (!today || today.solved || (on && !isOn(id))) return null;
  const { found, read } = notesOn(id);
  const all = today.traces.length;
  if (found.length < all)
    return {
      text: `Verschwunden: ${today.texts.things[today.thing].name}. Spuren: ${found.length} von ${all}.`,
      at: on ? 'clue open' : 'cases',
    };
  return {
    text: read
      ? 'Auf wen am Brett passen alle Spuren? Frag in seinem Astloch nach.'
      : `Alle Spuren gelesen. Wer es gewesen sein kann, steht hier: ${today.texts.board}.`,
    at: 'cases',
  };
}
