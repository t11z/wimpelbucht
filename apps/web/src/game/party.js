/*
 * Who sits in which boat. A boat has two places: at the tiller stands whoever it belongs to, and in the bow the first
 * guest. All of them have their own boat with them, so those of the guests are towed behind, and whoever finds no place
 * in front travels in one of these.
 */
import * as rules from '@wimpelbucht/rules/play';
import { ME, store } from './store.js';

let known = null;
/** Players and residents alike: { lead, boat, place }. lead: at whose helm all of them travel. place: 0 at the tiller, 1 in the bow. */
let seats = new Map();
/** The boats that belong together, by whoever steers: the first one in front. */
let rows = new Map();

function look() {
  const { world } = store;
  if (known === world) return;
  known = world;
  [seats, rows] = [new Map(), new Map()];
  for (const lead of Object.keys(world.players)) {
    if (rules.hostOf(world, lead)) continue;
    const party = rules.partyOf(world, lead);
    const sails = Boolean(world.players[lead].voyage);
    if (!sails && party.length < 2) continue;
    const boats = party.map(([id]) => id);
    rows.set(lead, boats);
    const crew = party.flatMap(([, { voyage }]) => voyage?.crew ?? []);
    [...boats, ...crew].forEach((who, n) => {
      // As long as the boat lies at the quay, whoever it belongs to walks about.
      if (n || sails) seats.set(who, { lead, boat: boats[n >> 1], place: n & 1 });
    });
  }
}

/** Where somebody sits, or undefined for whoever is ashore. */
export const seatOf = (who) => {
  look();
  return seats.get(who);
};
/** All who sit in a boat right now. */
export const seated = () => {
  look();
  return seats;
};
/** The boats behind that of somebody who steers, with that one in front. */
export const rowOf = (lead) => {
  look();
  return rows.get(lead) ?? [lead];
};
/** Does one sit in a boat at the quay? Then all sails there are down, because one sees more, and go up when it casts off. */
export const waits = () => Boolean(seatOf(ME)) && !store.me.voyage;
/** At whose helm one travels oneself, or null if it is the own one. */
export const steersMe = () => rules.hostOf(store.world, ME);
