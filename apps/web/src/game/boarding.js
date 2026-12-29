/*
 * Travelling with somebody else. From the quay one jumps into the boat of another player, over whatever lies in between,
 * and stands there until they cast off, or until one would rather be somewhere else. The own boat comes along in tow.
 */

import * as rules from '@wimpelbucht/rules/play';
import { towards } from '../actors.js';
import { rowOf, seatOf } from './party.js';
import { ME, store } from './store.js';
import { nameOf, whose } from './words.js';

/** One jump: how long and how high. Seconds, metres. */
const [JUMP, HIGH] = [0.56, 0.8];

/**
 * chapter(): the one ashore that this belongs to. edge(n): where one stands on the quay in front of the boat that is so
 * many boats away. over(): what one steps on before one gets to the first of them.
 */
export function boarding(game, { island, chapter, edge, over }) {
  const { sound } = game;
  const fleet = () => game.household?.others?.fleet ?? null;
  const lying = () => fleet()?.lying(island) ?? [];
  /** Is somebody in the air right now? */
  let jumps = false;

  /** What one steps on between the quay and a boat. */
  const steps = (boat) => {
    const row = lying();
    return [...over(), ...row.slice(0, Math.max(0, row.indexOf(boat))).map((id) => fleet().boatOf(id).seat(0))];
  };
  /** Jumps from one to the next: points, or what says where one is right now. Says whether one has got there. */
  async function jump(points) {
    const { walk } = chapter();
    const all = [walk.at.clone(), ...points].map((p) => (typeof p === 'function' ? p : () => p));
    let last = -1;
    jumps = true;
    const landed = await walk.guide(points.length * JUMP, (k) => {
      const n = Math.min(points.length - 1, Math.floor(k * points.length));
      if (n !== last) sound.tone(330, { to: 640, seconds: 0.18, level: 0.04 });
      last = n;
      // Whoever has landed stands there for the blink of an eye before the next one.
      const part = Math.min(1, (k * points.length - n) / 0.86);
      const [a, b] = [all[n](), all[n + 1]()];
      return {
        x: a.x + (b.x - a.x) * part,
        y: a.y + (b.y - a.y) * part + HIGH * Math.sin(part * Math.PI),
        z: a.z + (b.z - a.z) * part,
        turn: towards(a, b),
        leap: part < 1 ? 1 : 0,
      };
    });
    jumps = false;
    if (landed) sound.tone(210, { to: 120, seconds: 0.16, level: 0.05 });
    return landed;
  }

  /** From now on one goes wherever that boat goes. */
  function sit(seat) {
    const { walk } = chapter();
    const row = lying();
    walk.ride = {
      seat,
      from: edge(Math.max(0, row.indexOf(seat.boat))),
      at: () => ({ ...xyz(fleet()?.place(seat) ?? walk.at), turn: fleet()?.turnOf(seat.boat) ?? walk.heading }),
      up: leave,
    };
  }
  const xyz = ({ x, y, z }) => ({ x, y, z });
  /** Back to the quay, and from there to wherever one wants to go. */
  async function leave() {
    const { walk } = chapter();
    const { goal, ride } = walk;
    if (!ride || jumps) return;
    walk.ride = null;
    const quay = { ...ride.from, y: walk.terrain.floorAt(ride.from.x, ride.from.z) };
    // Meanwhile they may have cast off, and then one travels with them after all.
    if (!(await jump([...steps(ride.seat.boat).reverse(), quay]))) return;
    if (seatOf(ME)) store.act({ do: 'board', boat: null });
    if (goal) walk.to(goal.x, goal.z, goal.stop).then(goal.done);
  }

  return {
    *things() {
      const { walk } = chapter();
      const own = seatOf(ME);
      if (walk.ride && own) {
        const { x, z } = walk.at;
        const { lead } = own;
        const words = `${nameOf(lead)} legt ab, und du fährst mit. Dein eigenes Boot kommt am Seil hinterher.`;
        yield {
          id: 'aboard',
          x,
          z,
          r: 3,
          lead: 12,
          flat: true,
          offer: () => ({
            title: `In ${whose(lead)} Boot`,
            words,
            buttons: [{ act: 'alight', label: 'Aussteigen', icon: 'sail' }],
          }),
        };
        return;
      }
      for (const [n, id] of lying().entries()) {
        const { present, asleep } = store.world.players[id];
        const lead = rules.hostOf(store.world, id) ?? id;
        const at = fleet().where(id);
        if (!at || !present || asleep || lead === ME) continue;
        const { x, z } = edge(n);
        yield {
          id: `boat ${id}`,
          x,
          z,
          r: 1.6,
          stop: 0.25,
          body: { x: at.x, z: at.z, r: 1.7, tall: 4.6 },
          offer: () => ({
            title: `${whose(id)} Boot`,
            buttons: [{ act: `aboard:${id}`, label: `Bei ${nameOf(lead)} mitfahren`, icon: 'sail', main: true }],
          }),
        };
      }
    },
    DO: {
      async aboard(id) {
        const place = chapter();
        if (!place.attempt({ do: 'board', boat: id }).ok) return;
        const seat = seatOf(ME);
        if (!seat || !(await jump([...steps(seat.boat), () => fleet().place(seat)]))) return;
        if (!seatOf(ME)) return;
        sit(seat);
        game.hint(`Sobald ${nameOf(seat.lead)} ablegt, geht es los. Zum Aussteigen lauf einfach weiter.`, 7);
      },
      alight: leave,
    },
    async move() {
      const { walk } = chapter();
      if (jumps || !fleet()) return;
      const seat = seatOf(ME);
      const { ride } = walk;
      if (!seat && ride) {
        // They have gone, or have got into a boat themselves. So one is on the quay again.
        const quay = { ...ride.from, y: walk.terrain.floorAt(ride.from.x, ride.from.z) };
        walk.ride = null;
        await jump([...steps(ride.seat.boat).reverse(), quay]);
      } else if (seat && !ride && !walk.away && fleet().place(seat)) sit(seat);
      else if (seat && ride && (seat.boat !== ride.seat.boat || seat.place !== ride.seat.place)) {
        // Somebody has left, and there is a better place now.
        walk.ride = null;
        if (await jump([() => fleet().place(seat)])) sit(seat);
      }
    },
    /** How many boats are tied together with one's own, for whoever wants to know. */
    get row() {
      return rowOf(ME);
    },
  };
}
