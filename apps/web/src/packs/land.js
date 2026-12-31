/*
 * An island out of a pack, as something one sees from the boat and walks about on: its ground, what stands there, who
 * lives there and what people have brought. A pack counts everything from the middle of its island and in degrees.
 * Whatever comes out of here is in the world, and in radians.
 */
import { isPerch } from '@wimpelbucht/packs/haunts';
import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { clamp } from '../actors.js';
import { smoke } from '../bay.js';
import { content } from '../content.js';
import { Terrain } from '../game/terrain.js';
import { OPEN, VEIL } from '../kit.js';
import { alive } from './alive.js';
import { art } from './art.js';
import { cluesOf } from './cases.js';
import { body, Crowd, isStill, solidOf, toneOf } from './draw.js';
import { groundOf } from './ground.js';
import { airy, RISEN } from './leaving.js';
import { decreed, listed, pinned, proposed } from './papers.js';
import { holesOf } from './peep.js';
import { ropeOf } from './rope.js';
import { seatsOf } from './seats.js';
import { slideOf } from './slide.js';
import { within } from './tree.js';
import { dressed } from './worn.js';

const DEG = Math.PI / 180;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** So many seconds a pennant takes to the top. */
const HOIST = 3;
/** Whatever wants to leave waits so many seconds for somebody to say goodbye. */
const WAITS = 5;

/** Has this order been filled, now or on an earlier list? */
export function filled(state, about, list, order) {
  const n = about.lists.indexOf(list);
  return state.list > n || (state.list === n && rules.missingOf(state, order) <= 0);
}

/** Puts an island there. id: which one of those that came with a pack. */
export function landOf(scene, id) {
  const one = art.islands[id];
  const about = content.islands[id];
  const { x: X, z: Z } = about.place;
  const ground = groundOf(one, about.place);
  const group = new THREE.Group();
  group.position.set(X, 0, Z);
  group.add(ground.mesh);
  /** Where the seasons do not come and go a pack has drawn the snow itself. What grows looks as it always does there. */
  const { climate } = about;
  const made = { material: climate ? VEIL : OPEN, climate };

  /* ---------------------------------------------------------------- from the pack into the world */

  /** A spot on the island, and a point above one, as places in the world. */
  const spot = ([x, z]) => ({ x: X + x, z: Z + z });
  const own = ({ x, y, z }) => ({ x: x - X, y, z: z - Z });
  const point = ([x, y, z]) => ({ x: X + x, y: ground.level(x, z) + y, z: Z + z });
  const array = (at) => Object.values(point(at));
  /** Where a stand stands, seen from the middle of the island. */
  const placed = ({ at: [x, z], turn = 0, above = 0 }) => ({ x, y: ground.level(x, z) + above, z, turn: turn * DEG });

  /* ---------------------------------------------------------------- what stands there */

  /** Everything that moves by itself, and among it everybody one can talk to, by who it is. */
  const actors = [];
  const people = new Map();
  /** Lanterns on railings belong to the ground, all others to what stands on it. */
  const lamps = (ground.lamps ?? []).map((lamp) => ({ ...lamp, x: X + lamp.x, z: Z + lamp.z }));
  const steam = [];
  /** Whatever may have to wear something: { made, wears }. */
  const bearers = [];
  const terrain = new Terrain({
    height: (x, z) => ground.height(x - X, z - Z),
    inside: (x, z) => ground.inside(x - X, z - Z),
    sole: ground.sole && ((x, z) => ground.sole(x - X, z - Z)),
    rim: ground.rim,
    pivot: ground.pivot && { ...ground.pivot, x: X + ground.pivot.x, z: Z + ground.pivot.z },
  });
  terrain.put('ground', { circles: ground.solid.map((circle) => ({ ...circle, x: X + circle.x, z: Z + circle.z })) });
  /** What a story leaves behind has been drawn in the pack that it came with, and everything else in the one of the island. */
  const books = new Map(
    Object.values(content.quests).flatMap((quest) => {
      const book = quest.island === id ? art.quests[quest.id] : null;
      return [book?.leaves, book?.until].flatMap((stand) => (stand ? [[stand, book]] : []));
    }),
  );
  /**
   * What stands wherever somebody from the wild turns up, with the name of the place: { name, stand }. That has been drawn in
   * the pack that they have come with.
   */
  const perches = Object.entries(one.haunts).flatMap(([haunt, places]) => {
    const book = art.haunts[haunt];
    return places.flatMap((place, n) => {
      if (!book || !isPerch(place)) return [];
      const [x, y, z] = place.at;
      const stand = { thing: book.thing, at: [x, z], turn: place.turn, above: y - ground.level(x, z) };
      books.set(stand, book);
      return [{ name: `${haunt} ${n}`, stand }];
    });
  });
  const bookOf = (stand) => books.get(stand) ?? one;
  const thingOf = (stand) => bookOf(stand).things[stand.thing];
  /** Who a drawing is. Two packs may each have a thing with the same name. */
  const who = new Map(
    Object.entries(art.cast).flatMap(([name, { thing, things, head, face }]) =>
      thing ? [[things[thing], { name, head, face }]] : [],
    ),
  );

  /** The times of day at which a stand is there. Nothing for whatever is there all the time. */
  const hoursOf = (stand) => stand.when ?? content.homes[who.get(thingOf(stand))?.name]?.there;

  /** A thing with a frame of its own, for whatever moves, grows or goes away again. */
  function put(stand) {
    const { x, y, z, turn } = placed(stand);
    const drawing = thingOf(stand);
    const leaves = drawing.moves?.some(({ does }) => does === 'leave');
    const air = leaves ? airy({ climate, moon: stand.thing === one.night?.moon }) : null;
    const thing = body({ ...bookOf(stand), ...drawing }, air ? { ...made, material: air.material } : made);
    thing.group.position.set(x, y, z);
    thing.group.rotation.y = turn;
    group.add(thing.group);
    return { ...thing, air };
  }
  /** Somebody is there now, and one can talk to them. */
  function moves({ name, head, face }, made, actor) {
    const at = (place) => () => made.group.localToWorld(V(...place));
    people.set(name, { actor, head: at(head), face: at(face) });
  }
  /** The lamps of a thing and its smoke, as places in the world. */
  function glows(stand) {
    const { lamps: lit = [], smoke: steams = [] } = thingOf(stand);
    const { x, y, z, turn } = placed(stand);
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const at = ([u, v, w]) => ({ x: X + x + u * c + w * s, y: y + v, z: Z + z - u * s + w * c });
    return {
      lamps: lit.map((lamp) => ({ ...at(lamp.at), r: lamp.r })),
      steam: steams.map(({ at: place, size }) => {
        const cloud = smoke(V(...Object.values(at(place))));
        cloud.group.scale.setScalar(size);
        return cloud;
      }),
    };
  }
  /** What one can sit on there. name: what tells this stand from all others. made, actor: what moves it, if anything does. */
  function seatsOn(name, stand, made = null, actor = null) {
    const { x, y, z, turn } = placed(stand);
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const on = ([u, v, w]) => ({ x: X + x + u * c + w * s, y: y + v, z: Z + z - u * s + w * c });
    return seatsOf(thingOf(stand), { name, on, turn, made, actor });
  }
  /** Solids of all these stands, for the ground under the feet. */
  const solids = (stands) => {
    const all = stands.map((stand) => {
      const { x, y, z, turn } = placed(stand);
      return solidOf(thingOf(stand), { x: X + x, y, z: Z + z, turn });
    });
    return {
      circles: all.flatMap(({ circles }) => circles),
      boxes: all.flatMap(({ boxes }) => boxes),
      bars: all.flatMap(({ bars }) => bars),
    };
  };
  /** The ribbon of a thing that one can run through, and what tears it: { x, y, z, turn, wide, actor }. */
  function tapesOn(stand, actor) {
    const { tape } = thingOf(stand);
    if (!tape) return [];
    const { x, y, z, turn } = placed(stand);
    return [{ x: X + x, y: y + tape.high, z: Z + z, turn, wide: tape.wide, actor }];
  }

  const crowd = new Crowd();
  /** What one can sit on among all that has always been there, and what one can run through. */
  const seats = [];
  const tapes = [];
  const always = one.stands.filter((stand) => !hoursOf(stand));
  for (const [n, stand] of one.stands.entries()) {
    if (hoursOf(stand)) continue;
    const thing = thingOf(stand);
    const person = who.get(thing);
    if (!person && isStill(thing)) {
      crowd.add({ ...one, ...thing }, placed(stand));
      seats.push(...seatsOn(`stand ${n}`, stand));
    } else {
      const made = put(stand);
      const actor = alive(made, thing.moves);
      actors.push(actor);
      seats.push(...seatsOn(`stand ${n}`, stand, made, actor));
      tapes.push(...tapesOn(stand, actor));
      bearers.push({ made, wears: thing.wears });
      if (person) moves(person, made, actor);
    }
    const glow = glows(stand);
    lamps.push(...glow.lamps);
    steam.push(...glow.steam);
  }
  /** Whatever opens where somebody lives behind it, by the name of the place. */
  const lids = new Map();
  for (const { name, stand } of perches) {
    const thing = thingOf(stand);
    if (isStill(thing)) crowd.add({ ...bookOf(stand), ...thing }, placed(stand));
    else {
      const { joint } = thing.moves.find(({ does }) => does === 'part') ?? {};
      // An open lid hides from one side who has come out.
      const hinge = Math.sign(thing.parts.find(({ id }) => id && id === joint)?.at[0] ?? 0);
      const lid = Object.assign(alive(put(stand), thing.moves), { hinge });
      actors.push(lid);
      lids.set(name, lid);
    }
  }
  /** What one can look into. The frames of the holes are a part of all that stands still there. */
  const holes = holesOf(one, { group, crowd, spot, names: about.texts.de.peeps, made });
  for (const mesh of crowd.meshes(made)) group.add(mesh);
  scene.add(group, ...steam.map((cloud) => cloud.group));
  group.updateMatrixWorld(true);
  terrain.put('stands', solids(always));
  terrain.put('perches', solids(perches.map(({ stand }) => stand)));
  if (terrain.pivot) {
    /** Thick boughs that things bring along are as much in the way of a view as those that belong to the tree. */
    const boughs = one.stands.flatMap((stand) => {
      const { x, y, z, turn } = placed(stand);
      const [s, c] = [Math.sin(turn), Math.cos(turn)];
      const at = ([u, v, w]) => [x + u * c + w * s, y + v, z - u * s + w * c];
      const thick = ({ shape, r }) => shape === 'sweep' && Math.max(...[r].flat()) > 0.4;
      return thingOf(stand)
        .parts.filter(thick)
        .map(({ path, r }) => ({ path: path.map(at), r: [r].flat() }));
    });
    const { wood } = terrain.pivot;
    terrain.pivot.wood = (...at) => wood(...at) || boughs.some((line) => within(line, at));
  }

  /** What one can go down on there, by its name. */
  const slides = new Map(
    about.slides.map(({ id: name }) => {
      const drawn = { ...art.slides[name], climate };
      return [name, { gutter: slideOf, rope: ropeOf }[drawn.kind](drawn, (tone) => toneOf(one, tone), ground.height)];
    }),
  );
  for (const { group: gutter } of slides.values()) group.add(gutter);
  terrain.put('slides', {
    circles: [...slides.values()].flatMap(({ walls }) => walls.map(([x, z, r]) => ({ ...spot([x, z]), r }))),
    boxes: [],
  });

  /* ---------------------------------------------------------------- what changes */

  /** What hangs on the boards, and the pennant at the mast. */
  const { list: board, law: post, votes, mast } = one.places;
  /** A sheet that hangs so high above the ground, as pinned() wants it. */
  const sheetAt = ({ at: [x, y, z], ...sheet }, draw, more) =>
    pinned(group, { at: [x, ground.level(x, z) + y, z], ...sheet }, draw, more);
  const fill = board && sheetAt(board.sheet, listed);
  const hang = post && sheetAt(post.sheet, decreed);
  const sheets = votes?.sheets.map((sheet) => sheetAt(sheet, proposed)) ?? [];
  /** What lies there because of the case of the day, and what hangs on its board. */
  const clues = one.cases ? cluesOf(one, { group, ground, terrain, spot, sheetAt }) : null;
  const line = new THREE.Group();
  const foot = mast ? point(mast.pennant.at) : null;
  if (mast) {
    line.position.set(foot.x - X, foot.y, foot.z - Z);
    line.rotation.y = (mast.pennant.turn ?? 0) * DEG;
    group.add(line);
  }
  /**
   * What people have brought, what a story has left behind, what the law of the day puts there and what is not there at
   * every hour, by its name: { actor, made, stand, lamps, steam, seats, tapes, grow, waits }. waits: its time is over, and it
   * has a way of its own to leave. So many seconds ago, or null.
   */
  const brought = new Map();
  let shown = null;
  /** Whatever stands there by now and shows its front only from one side: { x, z, reach, yaw }. */
  let fronts = [];
  /** Takes off what everybody wears because of a law. */
  let bare = () => {};
  /** As long as something goes on there nobody leaves, see dawning.js. */
  let held = false;
  const now = { t: 0, hoist: null };
  /** All that moves there by now, all that smokes, and all that one can sit on. */
  const living = () => [...actors, ...[...brought.values()].map(({ actor }) => actor)];
  const clouds = () => [...steam, ...[...brought.values()].flatMap((thing) => thing.steam)];
  const chairs = () => [...seats, ...[...brought.values()].flatMap((thing) => thing.seats)];

  /** What there is to be seen by now, by a name that is there only once. */
  function due(state, phase) {
    const all = about.lists.flatMap((list) =>
      list.orders.flatMap((order) => {
        const stand = one.brought[list.id]?.[order.id];
        if (!stand || !filled(state, about, list, order)) return [];
        const name = `${list.id} ${order.id}`;
        const under = stand.on && list.orders.find(({ id: other }) => other === stand.on.order);
        return under && !filled(state, about, list, under) ? [[`${name}, waits`, stand.on.until]] : [[name, stand]];
      }),
    );
    for (const quest of Object.values(content.quests)) {
      if (quest.island !== id) continue;
      const { leaves, until } = art.quests[quest.id] ?? {};
      if (state.traces.includes(quest.leaves)) {
        if (leaves) all.push([quest.id, leaves]);
      } else if (until) all.push([`${quest.id}, not yet`, until]);
    }
    for (const [name, { stand }] of Object.entries(one.people)) {
      const { thing } = art.cast[name];
      if (thing && stand && state.traces.includes(name)) all.push([`stays ${name}`, { ...stand, thing }]);
    }
    const law = one.laws[state.law?.id];
    for (const [n, stand] of (law?.stands ?? []).entries()) all.push([`law ${state.law.id} ${n}`, stand]);
    for (const [n, stand] of one.stands.entries()) if (hoursOf(stand)) all.push([`stand ${n}`, stand]);
    return new Map(all.filter(([, stand]) => hoursOf(stand)?.includes(phase) ?? true));
  }
  /** Whatever stands there by now and is not on its way: that is what one sees the front of, and what one bumps into. */
  function settle() {
    const stands = [...brought.values()].flatMap(({ stand, actor }) => (actor.gone ? [] : [stand]));
    fronts = [...always, ...stands].flatMap(({ front }) =>
      front ? [{ ...spot(front.at), reach: front.reach, yaw: front.turn * DEG }] : [],
    );
    terrain.put('brought', solids(stands));
  }
  function remove(name) {
    const { actor, made: thing, stand, steam: clouds } = brought.get(name);
    for (const gone of [actor.group, ...clouds.map((cloud) => cloud.group)]) {
      gone.removeFromParent();
      gone.traverse((o) => o.geometry?.dispose());
    }
    thing.air?.material.dispose();
    brought.delete(name);
    const person = who.get(thingOf(stand));
    if (person) people.delete(person.name);
  }

  return {
    id,
    group,
    ground,
    terrain,
    people,
    slides,
    holes,
    clues,
    lids,
    /** All lamps that burn there by now. */
    get lamps() {
      return [...lamps, ...[...brought.values()].flatMap((thing) => thing.lamps)];
    },
    get fronts() {
      return fronts;
    },
    /** Everything one can sit on there by now, as walk.js wants it. */
    get seats() {
      return chairs();
    },
    /** All ribbons there by now that one can run through. */
    get tapes() {
      return [...tapes, ...[...brought.values()].flatMap((thing) => thing.tapes)];
    },
    spot,
    point,
    /** A place in the world, as the pack counts it. */
    own,
    /** How high it is, tall things and all. */
    tall: new THREE.Box3().setFromObject(group).max.y,
    /** The sea foams around these: x, z and radius. */
    foam: one.sea.foam.map(([x, z, r]) => ({ ...spot([x, z]), r })),
    /** Where one stands for something, how far that reaches, and what one touches for it. */
    place({ at, reach, body: { at: middle, ...size } }) {
      return { ...spot(at), r: reach, body: { ...spot(middle), ...size } };
    },
    /** What the camera shows there, as Eye.show() wants it. upright: the picture is higher than it is wide. */
    view({ shows, look, turn, tilt, nearest, upright: other = {} }, upright) {
      const own = upright ? other : {};
      return {
        points: shows.map(array),
        look: V(...array(own.look ?? look)),
        yaw: (own.turn ?? turn) * DEG,
        pitch: tilt * DEG,
        nearest,
      };
    },
    /** Looks at the world again. mail: something waits in the mailbox. phase: what time of day it is. */
    refresh(state, { mail = false, phase = 'day' } = {}) {
      const ticks = rules.listAt(state, about)?.orders.map((order) => rules.missingOf(state, order) <= 0) ?? [];
      fill?.({ title: board.sheet.title.de, ticks });
      const law = about.laws.find((one) => one.id === state.law?.id)?.texts.de;
      hang?.(law ? { above: about.texts.de.laws.today, title: law.title, text: law.text } : null);
      for (const actor of living()) actor.raise(mail);
      const all = due(state, phase);
      const sign = [...all.keys()].join();
      if (sign === shown) return;
      for (const [name, stand] of all) {
        const there = brought.get(name);
        if (there?.waits != null) {
          there.waits = null;
          there.actor.leave(Number.POSITIVE_INFINITY);
          if (there.stand.dozes) there.actor.doze(Number.POSITIVE_INFINITY);
        }
        if (there) continue;
        const made = put(stand);
        const actor = alive(made, thingOf(stand).moves);
        actor.raise(mail);
        if (stand.dozes) actor.doze(Number.POSITIVE_INFINITY);
        const glow = glows(stand);
        for (const cloud of glow.steam) {
          cloud.group.visible = group.visible;
          scene.add(cloud.group);
        }
        const person = who.get(thingOf(stand));
        if (person) moves(person, made, actor);
        // What has been there before one came needs no fuss.
        brought.set(name, {
          actor,
          made,
          stand,
          ...glow,
          seats: seatsOn(name, stand, made, actor),
          tapes: tapesOn(stand, actor),
          grow: shown === null || hoursOf(stand) ? 1 : 0,
          waits: null,
        });
      }
      for (const [name, thing] of brought) {
        if (all.has(name)) continue;
        // Whoever has a way of leaving takes it, if anybody is there to see that.
        if (!thing.actor.leaves || !group.visible) {
          remove(name);
          continue;
        }
        thing.waits ??= 0;
        if (thing.stand.dozes) thing.actor.doze(0);
      }
      shown = sign;
      settle();
      bare();
      const { wears } = one.laws[state.law?.id] ?? {};
      const guests = [...brought.values()].map(({ made, stand }) => ({ made, wears: thingOf(stand).wears }));
      bare = wears ? dressed(id, wears, [...bearers, ...guests]) : () => {};
    },
    /** Somebody else there has a place for what a law makes everybody wear: { made, wears }. */
    bear: (one) => bearers.push(one),
    /** Somebody rings: whatever hangs there and can swing does it. */
    ring() {
      for (const actor of living()) actor.chime();
    },
    /** Somebody pulls at a rope, and whatever hangs on it goes up. k: how far, 1 is all the way. */
    rise(k) {
      for (const actor of living()) if (actor.rises) actor.rise(k);
    },
    /** Whether the moon is there, and not in the sky: 1, and less and less of that while it goes up. */
    get moored() {
      const { moon } = one.night ?? {};
      const [thing] = [...brought.values()].filter(({ stand }) => moon && stand.thing === moon);
      return thing ? 1 - clamp((thing.actor.gone - RISEN) / (1 - RISEN), 0, 1) : 0;
    },
    /** Everybody whose time is over and who waits for a goodbye, and whether somebody is about to say it. */
    get leaving() {
      if (held) return [];
      return [...brought.values()].flatMap(({ stand, waits, actor }) =>
        waits === null || waits < 0 || actor.gone ? [] : (who.get(thingOf(stand))?.name ?? []),
      );
    },
    stay() {
      for (const thing of brought.values()) if (thing.waits !== null) thing.waits = Number.NEGATIVE_INFINITY;
    },
    /** Whoever is about to leave waits until something is over that goes on there. */
    set held(on) {
      held = on;
    },
    /** All of them leave together, so many seconds from now. */
    part(after = 0) {
      for (const thing of brought.values()) {
        if (thing.waits === null || thing.actor.gone) continue;
        thing.waits = Number.NEGATIVE_INFINITY;
        thing.actor.leave(after);
      }
    },
    /** What one votes on, and how many are for it: { title, votes } for each of the two sheets. */
    poll: (all) => all.forEach((one, n) => sheets[n](one)),
    /** A pennant goes up at the mast, or has been up there for a long time. */
    hoist(pennant, { still = false } = {}) {
      line.clear();
      pennant.rotation.set(0, 0, Math.PI / 2);
      pennant.scale.setScalar(mast.pennant.size);
      line.add(pennant);
      now.hoist = still ? now.t - HOIST : now.t;
    },
    lower() {
      line.clear();
      now.hoist = null;
    },
    get flies() {
      return now.hoist !== null;
    },
    /** look: whom everybody looks at who has eyes. */
    move(t, dt, look, wind) {
      now.t += dt;
      for (const actor of actors) actor.move(dt, look);
      for (const slide of slides.values()) slide.move(dt, wind);
      for (const cloud of clouds()) cloud.move(t, wind);
      for (const { swing } of chairs()) swing?.rests(dt);
      clues?.move(dt);
      if (now.hoist !== null) {
        const up = clamp((now.t - now.hoist) / HOIST, 0, 1);
        line.position.y = foot.y + mast.pennant.high * (1 - (1 - up) ** 2);
        line.children[0]?.userData.flutter(now.t * 1.4, wind);
      }
      let free = false;
      for (const [name, thing] of brought) {
        const { gone } = thing.actor;
        thing.actor.move(dt, look);
        thing.made.air?.look(thing.actor);
        if (thing.waits !== null) {
          if (!held) thing.waits += dt;
          if (thing.waits > WAITS) this.part();
          free ||= !gone && thing.actor.gone > 0;
          // Air has no shadow.
          if (!gone && thing.actor.gone) thing.actor.group.traverse((o) => Object.assign(o, { castShadow: false }));
          if (thing.actor.gone >= 1) remove(name);
          continue;
        }
        if (thing.grow >= 1) continue;
        thing.grow = Math.min(1, thing.grow + dt * 2.2);
        const k = thing.grow - 1;
        thing.actor.group.scale.setScalar(Math.max(0.01, 1 + 2.6 * k ** 3 + 1.6 * k ** 2));
      }
      if (free) settle();
    },
    set visible(on) {
      group.visible = on;
      for (const cloud of clouds()) cloud.group.visible = on;
    },
    get visible() {
      return group.visible;
    },
  };
}
