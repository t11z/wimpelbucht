/*
 * Whoever has come along to an island looks around there. The content names the stops of an island and what somebody has
 * to say about each of them. The island knows where they are. One walks from one to the next, and at night one sits down
 * beside the boat.
 */
import * as rules from '@wimpelbucht/rules/play';
import { art } from '../packs/art.js';
import { thoughtsOf, visits } from '../voyage/crew.js';
import { content, ME, store } from './store.js';

/** How those walk who have not come with a pack, and what they do on the way. */
const WAYS = {
  bolle: { pace: 1.2, acts: ['think', 'wave'] },
  pixel: { pace: 1.35, acts: ['count', 'think'] },
  flora: { pace: 1.5, acts: ['peer', 'gaze'] },
};
/** So many seconds one stays beside the boat first. */
const FIRST = [7, 12];
/** As good as on the ground. */
const DOWN = 0.01;

/** The player in whose boat somebody has come. */
export const bringerOf = (who) =>
  Object.keys(store.world.players).find((id) => {
    const { present, voyage, crew } = store.world.players[id];
    return present && !voyage && crew === who;
  });

/**
 * What somebody does on an island they have come to, as folk.js wants it. mate: where they get off the boat. bed: where they
 * spend the night. stops: where there is something to see, by the names the content gives it. when: it is only there at these
 * times of day. yours: only for whoever has brought them has it anything to do with it. Whoever has nothing to say about any
 * of them stays where they are.
 */
export function visit(who, island, { mate, bed = mate, stops }) {
  const { seed, day } = store.world;
  const from = mate;
  const { nocturnal } = rules.homeNow(content, store.world, who) ?? {};
  const { pace, acts = [] } = art.cast[who]?.visits ?? WAYS[who] ?? {};
  const phase = rules.phaseOf(content, store.world);
  if (phase === 'night' && !nocturnal)
    return { habit: 'nods', from, pace, nods: true, places: [{ ...bed, seat: DOWN }] };
  const { at: says } = thoughtsOf(who, island);
  const seen = content.islands[island].stops.filter(
    (stop) => stops[stop] && says[stop] && (stops[stop].when?.includes(phase) ?? true),
  );
  const first = Math.floor(rules.chance(rules.seedOf(seed, 'visit', who, day))() * seen.length);
  const round = [...seen.slice(first), ...seen.slice(0, first)].map((stop, n) => {
    const { act, when, ...place } = stops[stop];
    // By turns one does what everybody does there, and what one always does.
    return { ...place, stop, act: n % 2 ? (acts[(n >> 1) % acts.length] ?? act) : (act ?? acts[0]) };
  });
  // As soon as there is something else to be seen one begins anew.
  return { habit: ['visit', ...seen].join(' '), from, pace, places: [{ ...mate, stay: FIRST }, ...round] };
}

/** What whoever is here for a visit has to say, and whether they sleep. A part of a chapter. */
export function visitors(island, chapter) {
  /** What everybody has said last. */
  const last = new Map();
  return {
    guest(who) {
      if (!visits(who, island)) return null;
      const { ashore, at } = thoughtsOf(who, island);
      const { plan, n, track } = chapter().folk.here.get(who) ?? {};
      const { stop, yours } = (!track && plan?.places[n]) || {};
      const line = yours && bringerOf(who) !== ME ? null : at[stop];
      // Whoever asks twice hears something else.
      const says = line && last.get(who) !== line ? line : ashore;
      last.set(who, says);
      return says;
    },
    asleep: (who) => Boolean(chapter().folk.here.get(who)?.plan.nods),
  };
}
