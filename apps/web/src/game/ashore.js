/*
 * The chapter on land. It lives on every island alike: one walks, picks things up, builds on the plots,
 * trades and talks. What only one island has comes from its site (sites.js), as onfoot.js wants its things.
 */

import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { wrap } from '../actors.js';
import { pack, unpack } from '../house/share.js';
import { Bag } from './bag.js';
import { Can } from './can.js';
import { doorOf, standing } from './dwelling.js';
import { Folk } from './folk.js';
import { roofed } from './goals.js';
import { burning } from './hearth.js';
import { Jobs } from './jobs.js';
import { atDoor, atHome, atPerson, atPlot, atSeat, hasTools } from './offers.js';
import { onFoot } from './onfoot.js';
import { boardPanel, housesPanel, plotPanel, readNotice, swapPanel } from './panels.js';
import { Reaper } from './reaping.js';
import { content, ME, store } from './store.js';
import { Round } from './tending.js';
import { local, outward } from './terrain.js';
import { Walk } from './walk.js';
import { because, count, text } from './words.js';
import { BED, rowAt, seedOf, workAt } from './works.js';

const EARTH = ['#A2703F', '#83562F'];
/** How high the ridges of a field are. Metres. */
const RIDGE = 0.16;
const DUST = ['#F1E2C6', '#D8C3A0'];
/** What flies when somebody moves in. */
const PETALS = [
  ['#F7A6C4', '#E07FA6'],
  ['#FFD97A', '#EDB84A'],
  ['#8EDDD2', '#5CBFB3'],
];

/** start(): where one comes ashore. wake(): where one gets up. own: what only this island can do, as a place of onfoot.js. */
export function ashore(game, { isle, terrain, start, wake, own = {} }) {
  const { hud, noise } = game;
  const { you } = game.actors;
  const walk = new Walk(game, { terrain, child: you });
  const folk = new Folk(game, isle);
  const reaper = new Reaper(game, { isle, walk, gained: (outcome, at) => chapter.gained(outcome, at) });
  const { basket, flurry } = reaper;
  const can = new Can(game, { walk, flurry });
  const bag = new Bag(game, { walk, flurry });
  const needs = { can: dry, basket: ripe, bag: free };
  const round = new Round(game, { walk, tools: { can, basket, bag }, all: (tool, what) => [...needs[tool](what)] });
  const jobs = new Jobs(game, { walk, flurry: reaper.flurry });
  let placed = false;

  /** Everything one can sit on: what always stands there, and what has been put up. */
  const seats = () => [...(isle.site.seats ?? []), ...(isle.yard?.seats ?? [])];
  /** The fire beside a seat, if one burns there. */
  const fireAt = (seat) =>
    seat.fire
      ? burning(content, store.world).lit
        ? seat.fire
        : null
      : rules.phaseOf(content, store.world) === 'day'
        ? null
        : (isle.yard?.fireBy(seat) ?? null);
  /** Looks at a seat from the front, from whichever side has the clearest view. */
  function before(seat) {
    const { eye, stage, covered } = game;
    const at = new THREE.Vector3(seat.middle.x, terrain.floorAt(seat.middle.x, seat.middle.z) + 1.05, seat.middle.z);
    const view = seat.view ?? { pitch: 0.24, dist: stage.size[0] < stage.size[1] ? 7.4 : 6.2 };
    view.yaw ??= [0.5, -0.5, 0.95, -0.95, 1.5, -1.5, 0]
      .map((side) => {
        const yaw = seat.face + side;
        return [
          (walk.hidden(at, yaw, view.pitch, view.dist) ? 4 : 0) +
            Math.abs(side) * 0.5 +
            Math.abs(wrap(yaw - eye.now.yaw)) * 0.3,
          yaw,
        ];
      })
      .sort(([a], [b]) => a - b)[0][1];
    const [right, bottom] = covered();
    return () => eye.stand(at, { ...view, frame: [right, bottom] });
  }

  /** A place in the frame of a plot. */
  const onPlot = ({ lot }, u, v, y = 0) => {
    const [dx, dz] = outward(lot, u, v);
    return { x: lot.x + dx, y: isle.site.height(lot.x, lot.z) + y, z: lot.z + dz };
  };
  /** In front of a plot, where one sees it grow, and nothing grows around one. */
  const inFront = (plot, far = 3.1) => ({ at: plot.lot, stand: onPlot(plot, 0, far) });
  /** In front of the house that is going to stand there, a few steps away from where its door will be. */
  function atHouse({ lot }, plan) {
    const { out } = standing(plan, lot, isle.site.height);
    const {
      at: [u, v],
      out: [du, dv],
    } = doorOf(plan);
    const place = (far) => {
      const [x, z] = out(u + du * far, v + dv * far);
      return { x, z };
    };
    return { at: place(0), stand: place(3.6) };
  }
  /** On a field one works from where one is, or from its nearest edge. */
  function onField(plot) {
    const [u, v] = local(plot.lot, walk.at.x, walk.at.z);
    const [a, b] = [BED.wide / 2 - 0.1, BED.deep / 2 - 0.1];
    const [x, z] = [Math.min(a, Math.max(-a, u)), Math.min(b, Math.max(-b, v))];
    return { at: plot.lot, stand: Math.hypot(x - u, z - v) > 0.3 ? onPlot(plot, x, z) : null };
  }
  /** Places all over the rows of a field, for whatever is thrown there. */
  const allOver = (plot, many) =>
    Array.from({ length: many }, (_, i) =>
      onPlot(plot, (Math.random() - 0.5) * (BED.wide - 0.5), rowAt(i % BED.rows) + (Math.random() - 0.5) * 0.4, 0.2),
    );
  /** A cloud rises where something big has just come, or has just gone. */
  function dust(plot, { wide = 2.2, many = 26, tone = DUST } = {}) {
    const at = onPlot(plot, 0, 0, 0.25);
    reaper.flurry.burst('snow', at, { tone, many, wide, tall: 0.15, up: 1.5, out: 1.7, size: 3.2, floor: at.y - 0.22 });
    reaper.flurry.burst('crumb', at, {
      tone: EARTH,
      many: 22,
      wide: wide * 0.9,
      tall: 0.1,
      up: 3,
      out: 1.8,
      size: 1.5,
      floor: at.y - 0.22,
    });
  }

  /** Where whoever one swaps with takes what one brings. Even if nobody is there, somebody will find it. */
  const counter = (who) => {
    const at = folk.here.get(who);
    return at && Math.hypot(at.x - walk.at.x, at.z - walk.at.z) < 5
      ? chapter.hands(who)
      : () => isle.site.counters?.[who] ?? you.palm();
  };

  /** Somebody moves in: they come out of their new door, look around and say what they think of it. */
  async function movesIn(who) {
    chapter.shut();
    const { door } = folk.home(who);
    const face = door.face + Math.PI;
    const spot = { x: door.at.x + 0.7 * Math.sin(face), z: door.at.z + 0.7 * Math.cos(face), face };
    const plan = { places: [spot], pace: 1.15 };
    const actor = game.actors[who];
    const one = {
      who,
      actor,
      sign: 'moves in',
      plan,
      day: store.world.day,
      along: false,
      met: true,
      n: 0,
      turn: 0,
      speed: 0,
      rise: 0,
      seat: 0,
      acted: 9,
      waits: 0,
      aside: 0,
    };
    one.track = folk.doorway(who, folk.track(door.at, spot, plan), 'out');
    one.s = 0;
    // Nobody goes out before somebody looks.
    one.lent = true;
    folk.here.set(who, one);
    folk.stand(one, one.track.at(0));
    folk.solid();
    const near = Math.hypot(spot.x - walk.at.x, spot.z - walk.at.z) < 14;
    const portrait = game.stage.size[0] < game.stage.size[1];
    await chapter.scene(before({ middle: spot, face, view: { pitch: 0.16, dist: portrait ? 8.6 : 7 } }), async () => {
      if (near) walk.turnTo = Math.atan2(spot.x - walk.at.x, spot.z - walk.at.z);
      await game.wait(near ? 0.5 : 1.4);
      one.lent = false;
      if (!near) noise.door();
      for (let n = 0; n < 40 && one.track; n += 1) await game.wait(0.1);
      for (const side of [-1, 1]) {
        const at = {
          x: door.at.x + side * 0.9 * Math.cos(face),
          y: actor.at.y + 1.7,
          z: door.at.z - side * 0.9 * Math.sin(face),
        };
        for (const tone of PETALS)
          reaper.flurry.burst('petal', at, {
            tone,
            many: 9,
            wide: 0.4,
            tall: 0.3,
            up: 2.6,
            out: 1.5,
            size: 1.3,
            floor: actor.at.y + 0.03,
          });
      }
      noise.star();
      actor.hop(2);
      actor.wave(1.6);
      await game.talk.say(who, text(content.cast[who]).glad, { mood: 'happy', feel: 3 });
      game.talk.hush();
    });
    folk.refresh();
  }

  const doorId = (who, key) => (who ? `door ${who} ${key}` : `home ${key}`);
  /** The door of a house, or one of its doors. Whoever points at the house means it, wherever that is. */
  const wayIn = (who, { key, at }) => ({
    id: doorId(who, key),
    x: at.x,
    z: at.z,
    r: who ? 2.1 : 2.4,
    stop: 0.4,
    top: 2.3,
    large: true,
    flat: true,
    aimed: true,
    look: true,
    offer: () => (who ? atDoor(who, key) : atHome(key)),
  });

  /** The rows of all fields that need something, by the rule that knows which, see tending.js. give(plot, row): does it. */
  function* rows(which, give) {
    for (const plot of isle.plots) {
      const { n, kind, lot } = plot;
      const { owner, use } = isle.state.plots[n] ?? {};
      if (kind !== 'field' || (owner && owner !== store.by)) continue;
      const [u, v] = local(lot, walk.at.x, walk.at.z);
      for (const row of which(content, use)) {
        const at = onPlot(plot, 0, rowAt(row));
        yield {
          id: `row ${n} ${row}`,
          patch: `field ${n}`,
          ...at,
          y: at.y + 0.24,
          low: at.y + RIDGE,
          tall: 0.9,
          turn: lot.turn ?? 0,
          wide: outward(lot, BED.wide / 2 - 0.1, 0),
          deep: outward(lot, 0, BED.deep / BED.rows / 2),
          far: Math.hypot(Math.max(0, Math.abs(u) - BED.wide / 2), v - rowAt(row)),
          // In the row, there where one comes past it.
          spot: () => onPlot(plot, Math.min(1.7, Math.max(-1.7, u)), rowAt(row)),
          give: () => give(plot, row),
          last: () => !which(content, isle.state.plots[n].use).length,
        };
      }
    }
  }
  /** All that is thirsty here: beds in the own garden, and one row after the other in the fields. */
  function* dry() {
    yield* own.dry?.() ?? [];
    yield* rows(rules.dryRows, ({ n }, row) => {
      const { ok } = chapter.attempt({ do: 'water', plot: n, row });
      if (ok) noise.water();
      return ok;
    });
  }
  /** The same for all that is ripe. */
  function* ripe() {
    yield* own.ripe?.() ?? [];
    yield* rows(rules.ripeRows, (plot, row) => {
      const outcome = chapter.attempt({ do: 'harvest', plot: plot.n, row });
      if (outcome.ok) reaper.reap(plot, row, outcome);
      return outcome.ok;
    });
  }
  /** Where there is room for something out of a bag: beds in the garden for one kind of seeds, and whole fields for a crop. */
  function* free(what) {
    yield* own.free?.(what) ?? [];
    if (!content.crops[what]) return;
    for (const plot of isle.plots) {
      const { n, lot } = plot;
      const { use } = isle.state.plots[n] ?? {};
      if (use?.kind !== 'field' || use.crop || !store.can({ do: 'sow', plot: n, crop: what })) continue;
      const at = onPlot(plot, 0, 0);
      yield {
        id: `field ${n}`,
        patch: `field ${n}`,
        ...at,
        low: at.y + RIDGE,
        tall: 0,
        turn: lot.turn ?? 0,
        wide: outward(lot, BED.wide / 2 - 0.05, 0),
        deep: outward(lot, 0, BED.deep / 2 - 0.05),
        far: Math.hypot(lot.x - walk.at.x, lot.z - walk.at.z),
        work: (done) => sow(plot, what, done),
      };
    }
  }
  /** Seeds for a whole field are thrown by hand, in wide arcs. done(ok): they lie in the ground. */
  function sow(plot, crop, done = () => {}) {
    const action = { do: 'sow', plot: plot.n, crop };
    if (!store.can(action)) {
      done(chapter.attempt(action).ok);
      return;
    }
    const tone = seedOf(crop);
    chapter.work(action, ['sow', { ...onField(plot), tone, spots: () => allOver(plot, 20) }], ({ ok }) => {
      if (ok) noise.sow();
      done(ok);
    });
  }
  /** All rows that need this tool, for whoever does not draw it over them: from the one that is nearer to the other end. */
  function whole(tool, n) {
    const rows = [...needs[tool]()].filter(({ patch }) => patch === `field ${n}`);
    if (rows.length > 1 && rows.at(-1).far < rows[0].far) rows.reverse();
    for (const { id } of rows) round.add(tool, id);
  }
  /** The name of a field, if there is something for a tool to do. */
  const fieldAt = (n) => {
    const { owner, use } = isle.state.plots[n] ?? {};
    return use?.kind === 'field' && (!owner || owner === store.by) && hasTools(atPlot(n)) ? `field ${n}` : null;
  };

  const place = {
    walk,
    folk,
    isle,
    jobs,
    round,
    outside: true,
    /** The doors one can walk against. */
    *doors() {
      for (const [who, { ways }] of [...isle.doors, ...isle.friends, [null, isle.home ?? { ways: [] }]])
        for (const { key, sill, leads, wide } of ways)
          yield { id: doorId(who, key), sill, leads: leads + Math.PI, wide };
      yield* own.doors?.() ?? [];
    },
    *things() {
      for (const [who, { ways }] of [...isle.doors, ...isle.friends]) for (const way of ways) yield wayIn(who, way);
      for (const way of isle.home?.ways ?? []) yield wayIn(null, way);
      for (const { who, x, z, along, leaves, plan } of folk.here.values())
        if (!leaves)
          yield {
            id: `person ${who}`,
            who,
            x,
            z,
            r: plan.swims ? 3.4 : 2.7,
            lead: 0.2,
            top: game.actors[who].at.y - terrain.floorAt(x, z) + game.actors[who].figure.height + 0.1,
            call: () => folk.call(who),
            offer:
              isle.site.hosts?.[who] ??
              (() => atPerson(who, { fresh: along || Boolean(folk.fresh(who)), guest: along })),
          };
      for (const one of isle.site.extras ?? []) if (!one.when || one.when()) yield one;
      const mine = walk.chair?.up ? null : walk.chair?.seat;
      if (mine)
        yield {
          id: `seated ${mine.key}`,
          x: walk.at.x,
          z: walk.at.z,
          r: 2,
          lead: 9,
          flat: true,
          top: walk.at.y - terrain.floorAt(walk.at.x, walk.at.z) + you.figure.height + 0.1,
          offer: () => atSeat(mine, { sits: true, fire: Boolean(fireAt(mine)) }),
        };
      for (const seat of seats())
        if (!mine || seat.middle.x !== mine.middle.x || seat.middle.z !== mine.middle.z)
          yield {
            id: `seat ${seat.key}`,
            x: seat.x,
            z: seat.z,
            r: 1.5,
            stop: 0.85,
            idle: true,
            body: { ...seat.middle, r: 0.95, tall: 1.25 },
            offer: () => atSeat(seat),
          };
      // One goes to the open side of a workshop.
      for (const { n, kind, lot } of isle.plots)
        if (kind === 'workshop')
          yield {
            id: `plot ${n}`,
            x: lot.x + 1.6 * Math.sin(lot.turn ?? 0),
            z: lot.z + 1.6 * Math.cos(lot.turn ?? 0),
            r: 2.4,
            stop: 0.4,
            lead: -0.2,
            look: { x: lot.x, y: terrain.floorAt(lot.x, lot.z) + 1, z: lot.z },
            body: { x: lot.x, z: lot.z, r: 2.3, tall: 3 },
            offer: () => atPlot(n),
          };
      if (own.things) yield* own.things();
    },
    under(x, z) {
      const plot = isle.plotAt(x, z);
      if (!plot || plot.kind === 'home') return null;
      return {
        id: `plot ${plot.n}`,
        patch: fieldAt(plot.n),
        x: plot.lot.x,
        z: plot.lot.z,
        // While the harvest flies about, the field has nothing to say.
        offer: () => (reaper.busy ? {} : atPlot(plot.n)),
      };
    },
    /** The garden or the field somebody means who points there, as long as there is something for a tool to do, see strokes.js. */
    patch(p) {
      for (const { n, lot } of isle.plots) {
        const [u, v] = local(lot, p.x, p.z);
        if (Math.abs(u) > BED.wide / 2 + 0.2 || Math.abs(v) > BED.deep / 2 + 0.2) continue;
        const patch = fieldAt(n);
        return (
          patch && {
            id: patch,
            patch,
            x: lot.x,
            z: lot.z,
            r: 3.4,
            stop: 3,
            at: p,
            area: { ...onPlot({ lot }, 0, 0), wide: BED.wide / 2, deep: BED.deep / 2, turn: lot.turn },
            offer: () => atPlot(n),
          }
        );
      }
      return own.patch?.(p) ?? null;
    },
    /** Whoever points at a house wants to get to its door, and whoever points at plants means those. */
    hit(p) {
      for (const { n, lot } of isle.plots) {
        const [u, v] = local(lot, p.x, p.z);
        const inside = Math.abs(u) < BED.wide / 2 && Math.abs(v) < BED.deep / 2;
        if (inside && p.y < isle.site.height(lot.x, lot.z) + 1 && isle.state.plots[n].use?.crop && fieldAt(n))
          return { ...place.under(lot.x, lot.z), r: 3.4, top: 1.2, large: true };
      }
      for (const [who, home] of [...isle.doors, ...isle.friends, ...(isle.home ? [[ME, isle.home]] : [])]) {
        const [lx, lz] = [p.x - home.at.x, p.z - home.at.z];
        if (
          p.y > home.at.y + home.top ||
          !home.rooms.some(([u, v]) => Math.abs(lx - u) < 1.9 && Math.abs(lz - v) < 1.9)
        )
          continue;
        const [way] = [...home.ways].sort(
          (a, b) => Math.hypot(a.at.x - p.x, a.at.z - p.z) - Math.hypot(b.at.x - p.x, b.at.z - p.z),
        );
        return way ? wayIn(who === ME ? null : who, way) : { x: home.door.at.x, z: home.door.at.z, stop: 0.4 };
      }
      return own.hit?.(p) ?? null;
    },
    guest: own.guest,
    person: own.person,
    view: own.view,
    keeps: own.keeps,
    leave() {
      // Nobody takes a bench along.
      const { from } = walk.chair ?? walk.ride ?? {};
      if (from) walk.put(from.x, from.z);
      if (walk.led) {
        const { x, z } = walk.led.at(1);
        walk.put(x, z);
      }
      round.clear();
      jobs.clear();
      reaper.clear();
      can.gone();
      bag.gone();
      own.leave?.();
    },
    refresh() {
      isle.refresh();
      folk.refresh();
      own.refresh?.();
    },
    /** Is there something close by that waits to be picked? */
    /** The tool for something close by that is ripe or thirsty, or null. */
    waits: () => ['basket', 'can'].find((tool) => [...needs[tool]()].some(({ far }) => far < 3)) ?? null,
    /** Picks up whatever lies or grows wild within reach. Nobody has planted it, so nobody has to be asked. */
    pass() {
      for (const one of isle.near(walk.at.x, walk.at.z)) {
        const { source, spot } = one;
        const outcome = store.act({ do: 'gather', source, spot });
        if (!outcome.ok) continue;
        // Whatever bears more than once gives one after the other.
        one.rest = 0.4;
        reaper.pick(one, outcome);
      }
    },
    move(t, dt, { partner, here, busy }) {
      const nearest = folk.move(t, dt, you, partner);
      isle.move(t, dt, walk.at, game.stage.camera.position, game.wind);
      round.move(dt);
      can.move(dt);
      bag.move(dt);
      reaper.move(dt);
      own.move?.(t, dt, { here: busy ? null : here, busy });
      return nearest;
    },
    DO: {
      plot: (n) => chapter.open(() => plotPanel(Number(n), game.guide.aim?.good)),
      houses: (n) => chapter.open(() => housesPanel(Number(n))),
      board() {
        readNotice();
        chapter.open(boardPanel);
      },
      dig(n) {
        const plot = isle.plots[Number(n)];
        chapter.work({ do: 'dig', plot: plot.n }, ['dig', onField(plot)], async ({ ok }) => {
          if (!ok) return;
          noise.grow();
          dust(plot, { many: 12, tone: EARTH });
          // Whoever makes a field wants to sow something there.
          await game.wait(0.7);
          chapter.lays(plot.lot);
        });
      },
      install(n, craft) {
        const plot = isle.plots[Number(n)];
        chapter.work({ do: 'install', plot: plot.n, craft }, ['nail', inFront(plot)], ({ ok }) => {
          if (!ok) return;
          noise.build();
          dust(plot);
          you.hop(1);
          you.feel('happy', 2.4);
        });
      },
      settle(n, id) {
        const plot = isle.plots[Number(n)];
        const { house } = content.houses[id];
        chapter.work(
          { do: 'settle', plot: plot.n, house },
          ['nail', atHouse(plot, unpack(house))],
          async ({ ok }, calm) => {
            if (!ok) return;
            noise.build();
            dust(plot, { wide: 2.8, many: 34 });
            // First one looks at what one has built, and then who would like to live there.
            if (!calm) return;
            await game.wait(1.1);
            if (!chapter.busy && !jobs.on && walk.speed < 0.3) chapter.open(boardPanel);
          },
        );
      },
      invite(n, who) {
        if (!chapter.attempt({ do: 'invite', plot: Number(n), who }, noise.star).ok) return;
        movesIn(who);
      },
      clear(n) {
        const plot = isle.plots[Number(n)];
        const { kind } = plot;
        const down = (outcome) => {
          if (!outcome.ok) return;
          noise.gone();
          dust(plot, { wide: kind === 'field' ? 2.2 : 1.7, tone: kind === 'field' ? EARTH : DUST });
          reaper.shower(outcome, onPlot(plot, 0, 0, 0.5), { leaf: null, tone: null, wide: 0.9, most: 14 });
        };
        // A field is hoed over, and whatever stands there is pushed until it falls.
        if (kind === 'field') {
          chapter.work({ do: 'clear', plot: plot.n }, ['dig', onField(plot)], down);
          return;
        }
        const what = plot.home?.group ?? plot.group;
        const [x, z] = kind === 'home' ? [1.2, 2.35] : [2, 1.78];
        chapter.work(
          { do: 'clear', plot: plot.n },
          ['shove', { at: onPlot(plot, x, 0), stand: onPlot(plot, x, z), rock: (k) => (what.rotation.x = -k) }],
          down,
        );
      },
      sow: (n, crop) => sow(isle.plots[Number(n)], crop),
      water: (n) => whole('can', n),
      harvest: (n) => whole('basket', n),
      feed(n) {
        const plot = isle.plots[Number(n)];
        chapter.work(
          { do: 'feed', plot: plot.n },
          ['pour', { ...onField(plot), spots: () => allOver(plot, 60) }],
          ({ ok }) => ok && noise.water(),
        );
      },
      /** One goes to the bench, and what one makes there goes into the pocket. */
      make(n, times) {
        const plot = isle.plots[Number(n)];
        const { work, stand, at } = workAt(plot.craft);
        const [x, y, z] = at;
        const chips = onPlot(plot, x, z, y);
        const slide = (k) => plot.shop?.slide(k);
        chapter.work(
          { do: 'make', plot: plot.n, times: Number(times) },
          [
            work,
            {
              at: chips,
              stand: onPlot(plot, ...stand),
              chips,
              slide,
              sides: [-0.72, 0.72].map((side) => (plot.lot.turn ?? 0) + side),
            },
          ],
          (outcome) => {
            if (outcome.ok) reaper.shower(outcome, chips, { leaf: null, tone: null, wide: 0.3, most: 12 });
          },
        );
      },
      bake: () => chapter.open(() => swapPanel({ title: 'Bolles Backliste', verb: 'Backen lassen', by: 'bolle' })),
      sit(key) {
        const seat = seats().find((one) => one.key === key);
        if (!seat) return;
        noise.pick();
        walk.sit(seat);
      },
      rise() {
        if (walk.chair) walk.chair.up = true;
      },
      /** Stays seated and watches the day go by. */
      async rest(until) {
        const { seat } = walk.chair;
        await chapter.rest(until, before(seat), async () => {
          const fire = until === 'night' && fireAt(seat);
          // Nobody leaves a fire right after sitting down.
          for (const say of fire ? ['knister', 'knack', 'knister', 'pschsch'] : []) {
            await game.wait(1.5);
            hud.word(say, { x: fire.x, y: terrain.floorAt(fire.x, fire.z) + 0.9, z: fire.z });
          }
        });
      },
      trade(id, times) {
        const before = { ...store.isle.store };
        const to = counter(store.trades.find((deal) => deal.id === id)?.by);
        const outcome = chapter.hand({ do: 'trade', trade: id, times: Number(times) }, to, {
          first() {
            // What one gets for it is handed back over the counter.
            noise.put();
            reaper.shower(outcome, to(), { leaf: null, tone: null, wide: 0.24, most: 8 });
          },
        });
        // Abroad everything goes on board. What finds no room there is easily forgotten.
        const [left] =
          store.me.at === content.start.home ? [] : Object.entries(rules.change(before, store.isle.store).due);
        if (outcome.ok && left)
          game.hint(`Dein Boot ist voll. ${count(...left)} ${left[1] > 1 ? 'warten' : 'wartet'} am Steg.`, 6);
      },
      sleep() {
        const { x, z, turn } = wake();
        chapter.sleep(() => walk.put(x, z, turn));
      },
      roof(tiles) {
        chapter.work({ do: 'build', house: pack(roofed(tiles)) }, ['nail', { at: isle.home.at }], ({ ok }) => {
          if (!ok) return;
          noise.build();
          noise.star();
          you.hop(2);
          you.feel('happy', 3);
        });
      },
      visit(who, way) {
        noise.knock();
        game.go('indoors', { who, isle, folk, way });
      },
      home: (way) => game.go('indoors', { isle, folk, way }),
      build: () => game.go('build', { isle, folk }),
      design() {
        if (!isle.yard) return;
        if (!store.world.islands[isle.id] || (isle.id !== 'bay' && !store.me.pennants.includes(isle.id))) {
          noise.no();
          game.hint(because({ reason: 'pennant' }), 5);
          return;
        }
        chapter.shut();
        game.go('design', { isle, folk });
      },
      sew: () => game.go('sew'),
      moor: () => game.go('boat'),
      ...own.DO,
    },
  };
  const chapter = onFoot(game, place);
  return Object.assign(chapter, {
    folk,
    isle,
    reaper,
    can,
    round,
    jobs,
    /** Everything that goes on there while one looks at it from somewhere else. */
    life: (t, dt) => place.move(t, dt, { partner: null, here: null, busy: 'play' }),
    /** Where a seed in the hand would go, and how it gets there. */
    bed: (seed) => own.bed?.(seed) ?? null,
    sow(n, seed) {
      const one = chapter.things().find(({ id }) => id === `bed ${n}`);
      // With several kinds in the store the bed only asks which one, and that is settled here.
      if (one) chapter.go(one, `plant:${n}:${seed}`, { sure: true });
    },
    /**
     * from: where one comes from, as { x, z, turn }, with the yaw of the camera if it matters. glide: the camera goes
     * along instead of jumping there. through: { home, way, at, goal } the door one comes out of, where one stands
     * inside, and where one goes on to, if one has said so.
     */
    enter({ from = null, fresh = false, glide = false, through = null } = {}) {
      // The house may be another one by now, and its door is where one begins.
      if (fresh) place.refresh();
      const at = from ?? (fresh || !placed ? start() : null);
      if (at) walk.put(at.x, at.z, at.turn ?? 0);
      if (at?.yaw !== undefined) walk.angle.yaw = at.yaw;
      placed = true;
      own.enter?.();
      chapter.begin();
      if (through) {
        walk.at.copy(through.at);
        you.place(through.at.x, through.at.y, through.at.z, at.turn);
        const { goal } = through;
        // Whoever takes to the keys on the way out goes elsewhere.
        walk.through(through.home, through.way, {
          goal: at,
          on: Boolean(goal),
          done: goal && (() => game.keys.size || chapter.send(goal)),
        });
      }
      walk.slow = glide ? 1 : 0;
      walk.look(0, { now: Boolean(at) && !glide });
    },
  });
}
