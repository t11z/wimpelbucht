/*
 * The chapter inside a house, somebody's or one's own. The house opens where it stands: the roof and the
 * walls in front make way, and one walks through its rooms and up and down its stairs. Whoever walks against
 * the door gets out, and whoever points at a place outside finds the way there, down the stairs and through the
 * nearest door.
 */
import * as rules from '@wimpelbucht/rules/play';
import { towards } from '../actors.js';
import { field } from '../house/plan.js';
import { H, R, spot } from '../house/shape.js';
import { cooking } from './cooking.js';
import { dressOwn, furniture } from './furniture.js';
import { Interior } from './interior.js';
import { atPerson, atSleeper } from './offers.js';
import { onFoot } from './onfoot.js';
import { Presents } from './presents.js';
import { asleep } from './slumber.js';
import { content, ME, store } from './store.js';
import { exitsOf, Storey, stairsOf } from './storey.js';
import { Walk } from './walk.js';
import { nameOf } from './words.js';

/** How the steps of a staircase run: from here, once around, in degrees. See stairParts in haus/build.js. */
const STEPS = [13, 334];
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const metres = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function indoors(game) {
  const { noise, actors, shore } = game;
  const { you } = actors;
  const walk = new Walk(game, { terrain: null, child: you, angle: { yaw: 0, pitch: 0.8, dist: 8.2 } });
  const kitchen = cooking(game, () => chapter);
  const things = furniture(game, () => chapter, { cook: kitchen.offer, gifts: () => gifts() });
  /** The house one is in: { who, isle, folk, home, level, storeys, exits, stairs, interior, presents, host }. */
  let here = null;
  let climb = null;

  const storey = (level) => (here.storeys[level] ??= new Storey(here.home, level, here.isle.terrain));
  const isOwn = () => !here.who;

  /** Somebody at home stands where nobody has to squeeze past, not right behind the door. */
  function receive() {
    const { who, home, exits, stairs } = here;
    const actor = who && actors[who];
    if (!actor) return null;
    const ground = storey(0);
    const [i, k] = home.door.room;
    const [mx, mz] = spot(i, k);
    const door = exits.find(({ key }) => key === home.door.key).in;
    const from = ground.world(...door);
    /** Everything one may want to get to on the ground floor. */
    const goals = [
      ...stairs.filter((s) => !s.from).map((s) => ground.world(s.x, s.z + s.side * 1.15)),
      ...exits.filter(({ key }) => key !== home.door.key).map((e) => ground.world(...e.in)),
    ];
    const roll = rules.chance(rules.seedOf(store.world.seed, 'host', who, store.world.day));
    const places = [];
    for (let a = -5; a <= 5; a += 1)
      for (let b = -5; b <= 5; b += 1) {
        const [u, v] = [mx + a * 0.27, mz + b * 0.27];
        const far = Math.hypot(u - door[0], v - door[1]);
        const at = ground.world(u, v);
        if (far < 1.3 || !ground.free(at.x, at.z, 0.34)) continue;
        const tight = Math.max(0, ...goals.map((goal) => 1 - Math.hypot(at.x - goal.x, at.z - goal.z)));
        places.push({ ...at, cost: Math.abs(far - 1.9) + tight * 2.4 + roll() * 0.5 });
      }
    places.sort((p, q) => p.cost - q.cost);
    const reaches = (goal) => {
      const way = ground.way(from, ground.settle({ ...goal }));
      const end = way?.at(-1);
      return end && Math.hypot(end.x - goal.x, end.z - goal.z) < 0.45;
    };
    const place =
      places.slice(0, 14).find(({ x, z }) => {
        ground.put('host', { circles: [{ x, z, r: 0.3 }] });
        return goals.every(reaches);
      }) ??
      places[0] ??
      ground.world(mx, mz);
    ground.put('host', { circles: [{ x: place.x, z: place.z, r: 0.3 }] });
    const face = towards(place, from);
    if (rules.whereabouts(content, store.world, who)?.asleep) {
      const rests = asleep({ who, actor, home, place: { x: place.x, y: ground.y, z: place.z, face } });
      // Whoever lies in a bed stands in nobody's way.
      if (Math.hypot(rests.x - place.x, rests.z - place.z) > 0.1 || rests.level) ground.put('host', { circles: [] });
      return {
        who,
        actor,
        rests,
        asleep: true,
        x: rests.x,
        z: rests.z,
        face: rests.face,
        level: rests.level,
        met: false,
      };
    }
    actor.place(place.x, ground.y, place.z, face);
    return { who, actor, x: place.x, z: place.z, face, level: 0, met: false };
  }

  /** Looks into a storey. */
  function turnTo(level) {
    here.level = level;
    walk.terrain = storey(level);
  }
  /** As long as one is still on the doorstep, the house is shut, and one sees the door open. */
  function lookInto() {
    const { home, level } = here;
    home.open = !walk.passage || walk.passage.crossed;
    if (home.open) home.near.open(level, storey(level).inHouse(walk.at));
  }
  /** Glass doors to a terrace and doors to a courtyard open by themselves for whoever comes near. */
  function usher() {
    const { home, level } = here;
    if (walk.passage) return;
    const at = home.inHouse(walk.at);
    // Whoever is busy with something does not need the door beside them.
    const near = game.directed ? 0.45 : 1.05;
    for (const { key, x, z } of storey(level).doors)
      if (Math.hypot(at.x - x, at.z - z) < near && home.near.usher(key, at)) noise.door();
  }

  /** How far one walks there on this ground, or nothing if one does not get so near. */
  function reach(ground, from, to, near) {
    const way = ground.way(from, ground.settle({ x: to.x, z: to.z }));
    if (!way || metres(way.at(-1), to) > near) return null;
    let [far, last] = [0, from];
    for (const p of way) {
      far += metres(last, p);
      last = p;
    }
    return far;
  }
  /** The place in front of a staircase where its steps begin or end. */
  const footOf = (ground, { x, z, side }) => ground.world(x, z + side * 1.15);
  /**
   * The way to a place outside: the staircases one has to take and the door from which it is nearest, as
   * [{ x, z, near, deed, ends }]. Nothing if the place is in here, or if one does not get out.
   */
  function route(goal) {
    if (!storey(here.level).beyond(goal)) return [];
    const { exits, stairs, isle } = here;
    const open = [{ level: here.level, at: walk.feet, far: 0, legs: [] }];
    const taken = new Set();
    let best = null;
    while (open.length) {
      open.sort((a, b) => a.far - b.far);
      const { level, at, far, legs } = open.shift();
      if (best && far >= best.far) break;
      const ground = storey(level);
      // The most promising doors first, so that most of the others need not be tried.
      const doors = level
        ? []
        : exits
            .map((exit, n) => {
              const [inside, outside] = [ground.world(...exit.in), ground.world(...exit.out)];
              return { n, inside, outside, least: far + metres(at, inside) + metres(outside, goal) };
            })
            .sort((a, b) => a.least - b.least);
      for (const { n, inside, outside, least } of doors) {
        if (best && least >= best.far) break;
        const first = reach(ground, at, inside, 0.45);
        if (first === null) continue;
        const from = isle.terrain.settle({ ...outside });
        const sum = far + first + (reach(isle.terrain, from, goal, 1.5) ?? 2 * metres(from, goal) + 8);
        if (!best || sum < best.far)
          best = { far: sum, legs: [...legs, { ...inside, near: 0.35, deed: ['out', n], ends: true }] };
      }
      for (const [n, stair] of stairs.entries()) {
        const down = stair.to === level;
        if ((!down && stair.from !== level) || taken.has(`${n} ${down}`)) continue;
        const first = reach(ground, at, footOf(ground, stair), 0.6);
        if (first === null) continue;
        taken.add(`${n} ${down}`);
        const next = down ? stair.from : stair.to;
        const there = storey(next);
        open.push({
          level: next,
          at: there.landing(footOf(there, stair)),
          far: far + first + 5,
          legs: [...legs, { ...ground.world(stair.x, stair.z), near: 1.1, deed: ['climb', n] }],
        });
      }
    }
    return best?.legs ?? [];
  }

  /** Is this a point of the door, or of the step in front of it? Of a wall that is cut away only what is left of it counts. */
  function atExit({ key, in: [ix, iz], out: [ox, oz] }, p) {
    const { home, level } = here;
    const ground = storey(level);
    const q = ground.inHouse(p);
    const long = Math.hypot(ox - ix, oz - iz);
    const [dx, dz] = [(ox - ix) / long, (oz - iz) / long];
    const along = (q.x - ix) * dx + (q.z - iz) * dz;
    if (along < 0 || along > long + 0.5 || Math.abs((q.x - ix) * dz - (q.z - iz) * dx) > 0.62) return false;
    const wall = home.near.byKey.get(key);
    return p.y - ground.y < Math.min(2.1, (wall ? home.near.plane(wall) : 2.1) + 0.12);
  }

  const place = {
    walk,
    route,
    outside: true,
    /** The doors one can walk against. */
    *doors() {
      const { home, exits, level } = here;
      if (level) return;
      const turn = home.lot.turn ?? 0;
      for (const [n, exit] of exits.entries())
        yield { id: `exit ${n}`, sill: storey(0).world(...exit.mid), leads: exit.turn + turn, wide: exit.wide };
    },
    asleep: (who) => here.host?.who === who && Boolean(here.host.asleep),
    /** Between walls one looks at a talk from further above. */
    staging: { pitch: 0.42, nearest: 3.6 },
    get folk() {
      return here.folk;
    },
    *things() {
      const { level, exits, stairs, host, who } = here;
      const ground = storey(level);
      if (!level)
        for (const [n, exit] of exits.entries())
          yield {
            id: `exit ${n}`,
            ...ground.world(...exit.in),
            r: 1.1,
            stop: 0.35,
            top: 2.1,
            at: (p) => atExit(exit, p),
            offer: () => ({
              buttons: [
                { act: `out:${n}`, label: 'Rausgehen', icon: 'out', main: true },
                ...(isOwn() && !things.hasBed ? [SLEEP] : []),
              ],
            }),
          };
      for (const [n, { from, to, x, z }] of stairs.entries()) {
        if (from !== level && to !== level) continue;
        const up = from === level;
        const at = ground.world(x, z);
        yield {
          id: `stair ${n}`,
          ...at,
          r: 1.7,
          stop: 1.1,
          top: 1.9,
          body: { ...at, r: 0.62, tall: 2.2 },
          offer: () => ({
            buttons: [
              { act: `climb:${n}`, label: up ? 'Nach oben' : 'Nach unten', icon: up ? 'up' : 'down', main: true },
            ],
          }),
        };
      }
      const body = host && { x: host.x, z: host.z, r: 0.5, tall: 1.5 };
      if (host?.level === level && host.asleep)
        yield { id: `person ${who}`, who, x: host.x, z: host.z, r: 1.9, stop: 1.2, body, offer: () => atSleeper(who) };
      else if (host?.level === level)
        yield {
          id: `person ${who}`,
          who,
          x: host.x,
          z: host.z,
          r: 2.2,
          stop: 1.15,
          lead: 0.3,
          body,
          offer: () => atPerson(who, { fresh: Boolean(here.folk.fresh(who)) }),
        };
      yield* things.things();
    },
    refresh() {
      const { who, isle, folk, home, host } = here;
      isle.refresh();
      folk.refresh();
      if (isle.homeOf(who) !== home) {
        // Whoever lived here has moved away, and has taken the house along.
        game.wait(0).then(() => game.go(store.me.at, { fresh: true }));
        return;
      }
      if (!content.cast[who] && home.plan !== here.interior.plan) rebuilt();
      here.presents?.show(gifts());
      things.refresh();
      if (host) host.actor.figure.root.visible = true;
    },
    get carried() {
      return Boolean(climb);
    },
    /** On the stairs one is carried around their middle. */
    carry(dt) {
      if (!climb) return false;
      const { stair, up, from, to } = climb;
      climb.t = Math.min(1, climb.t + dt / climb.seconds);
      const { t } = climb;
      const storeys = stair.to - stair.from;
      const k = (up ? t : 1 - t) * storeys;
      const a = ((STEPS[0] + STEPS[1] * (k === storeys ? 1 : k % 1)) * Math.PI) / 180;
      const { place: frame } = storey(here.level);
      const on = storey(here.level).world(
        stair.x + Math.sin(a) * 0.38 * stair.side,
        stair.z + Math.cos(a) * 0.38 * stair.side,
      );
      const [first, last] = [1 - smooth(clamp01(t / 0.16)), smooth(clamp01((t - 0.84) / 0.16))];
      const mix = (n) => (on[n] * (1 - first) + from[n] * first) * (1 - last) + to[n] * last;
      walk.at.set(mix('x'), here.home.at.y + (stair.from + k) * H, mix('z'));
      const s = (up ? 1 : -1) * stair.side;
      walk.heading = Math.atan2(Math.cos(a) * s, -Math.sin(a) * s) + frame.turn;
      walk.speed = 1.9;
      you.at.copy(walk.at);
      if (climb.look !== here.level && (up ? t > 0.4 : t > 0.12)) turnTo(climb.look);
      if (t < 1) return true;
      const { done } = climb;
      climb = null;
      walk.put(to.x, to.z, walk.heading);
      walk.held = false;
      chapter.changed();
      done();
      return true;
    },
    move(t, dt, { partner }) {
      const { isle, folk, home, host, level, interior } = here;
      lookInto();
      usher();
      folk.move(t, dt, AWAY, null);
      isle.move(t, dt, walk.at, game.stage.camera.position, game.wind);
      interior.live(dt, level);
      interior.lamps(home, level, storey(level).inHouse(walk.at), Boolean(host?.asleep));
      here.presents?.move(dt);
      kitchen.move(t, dt);
      things.move(t, dt);
      if (!host) return null;
      host.actor.figure.root.visible = level >= host.level;
      if (host.asleep) {
        host.rests.move(t, game.eye.now.yaw, level >= host.level);
        return folk.mind(host, dt, you);
      }
      if (level !== host.level) {
        host.actor.update(dt, { wind: 0.4 });
        return null;
      }
      return folk.mind(host, dt, you, { busy: partner === here.who, wind: 0.4 });
    },
    leave() {
      climb = null;
      walk.held = false;
      standUp();
      kitchen.leave();
      things.leave();
    },
    DO: {
      ...kitchen.DO,
      ...things.DO,
      rise() {
        if (walk.chair) walk.chair.up = true;
      },
      rest: (until) => chapter.rest(until, things.beside(walk.chair.seat)),
      /** goal: where one walks on to from there, if one has said so. */
      out(n, goal = null) {
        standUp();
        const { home, isle, exits } = here;
        const exit = exits[Number(n)];
        const [x, z] = home.out(...exit.out);
        // One goes on looking the way one has been looking in here.
        game.go(isle.id, {
          from: { ...isle.terrain.settle({ x, z }), turn: exit.turn + (home.lot.turn ?? 0), yaw: game.eye.now.yaw },
          glide: true,
          through: { home, way: exit, at: walk.at.clone(), goal },
        });
      },
      /** Resolves as soon as one is up there, or down. */
      climb(n) {
        const stair = here.stairs[Number(n)];
        const up = stair.from === here.level;
        const goal = up ? stair.to : stair.from;
        const there = storey(goal);
        chapter.shut();
        standUp();
        walk.stop();
        walk.held = true;
        noise.stairs(up);
        return new Promise((done) => {
          climb = {
            stair,
            up,
            done,
            t: 0,
            seconds: 1.5 * (stair.to - stair.from),
            look: goal,
            from: { x: walk.at.x, z: walk.at.z },
            to: there.landing(
              there.world(stair.x, stair.z + stair.side * 1.12),
              goal ? null : there.world(...here.exits.find(({ key }) => key === here.home.door.key).in),
            ),
          };
        });
      },
      sleep: (bed) =>
        chapter.sleep(
          () => {
            const { x, z } = walk.chair?.from ?? walk.at;
            walk.put(x, z);
            you.feel('neutral');
          },
          () => things.toBed(bed),
        ),
      build: () => game.go('build', { isle: here.isle, folk: here.folk, level: here.level }),
    },
  };
  /** Whoever has no bed sleeps on the floor. */
  const SLEEP = { act: 'sleep', label: 'Schlafen', icon: 'moon', asks: true };
  /** Nobody takes a chair along. */
  const standUp = () => walk.chair && walk.put(walk.chair.from.x, walk.chair.from.z);
  /** Far away from everybody: whoever is in a house is not to be waved at through the wall. */
  const AWAY = { at: { x: 1e4, y: 0, z: 1e4 }, figure: { height: 1 } };
  const gifts = () => (here.who ? (store.world.shelves[here.who] ?? []).map(({ good }) => good) : []);

  function furnish(still = true) {
    const { home } = here;
    here.storeys = [];
    here.exits = exitsOf(home.plan);
    here.stairs = stairsOf(home.plan);
    here.interior.show(home.plan, { still });
  }

  /** The house is another one now. Whoever is a guest while somebody rebuilds it stays, as long as there is still a floor. */
  function rebuilt() {
    furnish(isOwn());
    if (isOwn()) return;
    const { home, level } = here;
    const [i, k] = [home.inHouse(walk.at).x, home.inHouse(walk.at).z].map((v) => Math.round(v / R) + 1);
    if ((home.plan.high[field(i, k)] ?? 0) <= level) {
      game.hint(`${nameOf(here.who)} baut gerade um.`, 5);
      game.wait(0).then(() => game.go(store.me.at, { fresh: true }));
      return;
    }
    turnTo(level);
    if (!walk.chair && !walk.away && !climb)
      walk.put(...Object.values(walk.terrain.settle({ x: walk.at.x, z: walk.at.z })));
  }

  const chapter = onFoot(game, place);
  Object.defineProperties(chapter, { level: { get: () => here.level }, house: { get: () => here } });
  return Object.assign(chapter, {
    /** who: whose house, one's own without. way: the door one comes through. at: { x, z, level } if one has been inside already. */
    enter({ who = null, isle, folk, way = null, at = null }) {
      const home = isle.homeOf(who);
      const lives = Boolean(content.cast[who]);
      home.detail();
      home.inside ??= new Interior(home.group);
      if (!lives) dressOwn(home.inside, who ?? ME);
      here = { who, isle, folk, home, level: 0, interior: home.inside };
      furnish();
      here.presents = lives ? (home.presents ??= new Presents(home)) : null;
      here.presents?.show(gifts(), { still: true });
      turnTo(at?.level ?? 0);
      const door = here.exits.find(({ key }) => key === (way ?? home.door.key)) ?? here.exits[0];
      const start = storey(here.level).settle(at ? { x: at.x, z: at.z } : storey(0).world(...door.in));
      const outside = you.at.clone();
      const { turn } = you;
      walk.put(start.x, start.z, at ? you.turn : door.turn + Math.PI + (home.lot.turn ?? 0));
      // The view turns no further than it has to, but never looks at the door from inside.
      if (!at) walk.angle.yaw = game.eye.now.yaw;
      walk.slow = 1;
      // Whoever was still on the way home has just come in.
      if (lives) folk.drop(who);
      here.host = receive();
      document.body.classList.toggle('is-own', !who);
      chapter.begin();
      if (!at) {
        // Whoever comes from far away begins in front of the door.
        if (Math.hypot(outside.x - start.x, outside.z - start.z) > 5) [outside.x, outside.z] = home.out(...door.out);
        walk.at.copy(outside);
        you.place(outside.x, home.height(outside.x, outside.z), outside.z, turn);
        walk.through(home, door, { goal: start });
      }
      lookInto();
      walk.look(0);
    },
    leave(id) {
      place.leave();
      walk.stop();
      chapter.shut();
      const { home, host } = here;
      host?.rests?.end();
      if (host) host.actor.figure.root.visible = false;
      if (id === 'build') return;
      home.open = false;
      home.near.open(null);
      shore.lampsHome();
    },
  });
}
