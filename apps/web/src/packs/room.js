/*
 * A room out of a pack, as something one walks about in: its ice, what stands in it, who is there, and the light that
 * comes in through its windows. It lies far away from its island. So nothing that is outside has to be cleared away for
 * it, and it may be as large as it likes. A pack counts everything in the frame of the room and in degrees. Whatever
 * comes out of here is in the world, and in radians.
 */
import { edgesOf } from '@wimpelbucht/packs/hall';
import * as THREE from 'three';
import { smoke } from '../bay.js';
import { content } from '../content.js';
import { Terrain } from '../game/terrain.js';
import { ink } from '../kit.js';
import { alive } from './alive.js';
import { art } from './art.js';
import { body, Crowd, isStill, solidOf } from './draw.js';
import { groundOf } from './ground.js';
import { pinned, proposed } from './papers.js';
import { seatsOf } from './seats.js';
import { windowsOf } from './windows.js';
import { dressed } from './worn.js';

const DEG = Math.PI / 180;
/** So far to the north of its island the first room lies, and the next one so much farther. Nobody sees that far. */
const [AWAY, NEXT] = [1200, 120];
/** So many lamps can burn. */
const LAMPS = 6;
/** Most of the light comes from above, as if the ice let it through: so high, and so far from the side across the windows. */
const [HIGH, ASIDE] = [26, 13];
/** So far above the water a room is that nobody looks out of. */
const OVER = 3;
/** How dark it gets when the windows are shut. */
const SHUT = 0.55;
/** What rises higher than this at once is a wall. Whoever points at it means the floor so far in front of it. */
const [WALL, BACK] = [0.4, 0.6];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Builds a room. island: the one it is on. n: which of its rooms. */
export function roomOf(scene, id, { island, n = 0 }) {
  const one = art.rooms[id];
  const about = content.islands[island].rooms.find((room) => room.id === id);
  const { x: X, z } = content.islands[island].place;
  const Z = z - AWAY - n * NEXT;
  const turn = one.turn * DEG;
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const ground = groundOf(one);
  const group = new THREE.Group();
  group.position.set(X, 0, Z);
  group.rotation.y = turn;
  ground.mesh.castShadow = false;
  group.add(ground.mesh);

  /* ---------------------------------------------------------------- from the pack into the world */

  const spot = ([u, v]) => ({ x: X + u * c + v * s, z: Z - u * s + v * c });
  const point = ([u, y, v]) => ({ ...spot([u, v]), y });
  const array = (at) => {
    const { x, y, z: far } = point(at);
    return [x, y, far];
  };
  const own = (x, far) => [(x - X) * c - (far - Z) * s, (x - X) * s + (far - Z) * c];

  /* ---------------------------------------------------------------- what stands there */

  const people = new Map();
  /** All that moves, and what of it is there by the name of the thing. */
  const moving = [];
  const actors = new Map();
  /** What may have to wear something: { made, wears }. */
  const bearers = [];
  let bare = () => {};
  const [lamps, steam] = [[], []];
  /** Everything one can sit on there. */
  const seats = [];
  const who = new Map(Object.entries(one.people).map(([name, { thing }]) => [thing, name]));
  const crowd = new Crowd();
  for (const [n, stand] of one.stands.entries()) {
    const {
      thing: name,
      at: [u, v],
      turn: to = 0,
      above = 0,
    } = stand;
    const thing = one.things[name];
    let moved = {};
    if (!who.has(name) && isStill(thing)) crowd.add({ ...one, ...thing }, { x: u, y: above, z: v, turn: to * DEG });
    else {
      const made = body({ ...one, ...thing });
      made.group.position.set(u, above, v);
      made.group.rotation.y = to * DEG;
      group.add(made.group);
      const actor = alive(made, thing.moves);
      moving.push(actor);
      actors.set(name, actor);
      bearers.push({ made, wears: thing.wears });
      if (who.has(name)) people.set(who.get(name), { actor, made });
      moved = { made, actor };
    }
    const [os, oc] = [Math.sin(to * DEG), Math.cos(to * DEG)];
    const on = ([x, y, far]) => point([u + x * oc + far * os, above + y, v - x * os + far * oc]);
    seats.push(...seatsOf(thing, { name: `stand ${n}`, on, turn: turn + to * DEG, ...moved }));
    for (const { at, r } of thing.lamps ?? []) lamps.push({ ...on(at), r });
    for (const { at, size } of thing.smoke ?? []) {
      const p = on(at);
      const cloud = smoke(V(p.x, p.y, p.z));
      cloud.group.scale.setScalar(size);
      steam.push(cloud);
    }
  }
  for (const mesh of crowd.meshes()) group.add(mesh);
  const { windows, votes } = one.places;
  /** What one votes on hangs here. */
  const sheets = votes?.sheets.map((sheet) => pinned(group, sheet, proposed)) ?? [];
  const panes = [...(windows?.panes ?? []), ...one.panes];
  const sight = panes.length ? windowsOf(panes, windows?.eyes[1] ?? OVER) : null;
  if (sight) group.add(sight.group);
  scene.add(group, ...steam.map((cloud) => cloud.group));
  group.updateMatrixWorld(true);

  const terrain = new Terrain({
    height: (x, far) => ground.height(...own(x, far)),
    inside: (x, far) => ground.inside(...own(x, far)),
    rim: 0.45,
    cell: 0.4,
    net: { x: X, z: Z, turn },
  });
  /** The corners of its floor. */
  terrain.room = one.ground.floor.map(spot);
  terrain.meets = (p, ray) => {
    const above = terrain.floorAt(p.x, p.z) - p.y;
    if (above <= 0) return null;
    if (above < WALL) return { x: p.x, y: p.y, z: p.z };
    const { x: ahead, z: far } = ray.direction;
    const k = BACK / (Math.hypot(ahead, far) || 1);
    const [x, z] = [p.x - ahead * k, p.z - far * k];
    return { x, y: terrain.floorAt(x, z), z };
  };
  terrain.put('edges', { circles: edgesOf(one.ground).map(([u, v, r]) => ({ ...spot([u, v]), r })) });
  const solids = one.stands.map(({ thing, at, turn: to = 0, above = 0 }) =>
    solidOf(one.things[thing], { ...spot(at), y: above, turn: turn + to * DEG }),
  );
  terrain.put('stands', {
    circles: solids.flatMap(({ circles }) => circles),
    boxes: solids.flatMap(({ boxes }) => boxes),
  });

  /* ---------------------------------------------------------------- the light */

  const tints = ['day', 'evening', 'night'].map((time) => {
    const { lit, dark, lamps: much } = one.light[time];
    return { lit: ink(lit), dark: ink(dark), much };
  });
  const light = { lit: new THREE.Color(), dark: new THREE.Color(), lamps: 0 };
  const eyes = windows?.lids ? people.get(windows.lids)?.actor : null;
  /** Whose eyes the windows are blinks, and then it is dark in here for a moment. */
  const shut = () => eyes?.shut ?? 0;
  const across = sight?.from.setY(0).lengthSq() ? sight.from : V(0, 0, 1);
  const from = across.clone().normalize().multiplyScalar(-ASIDE).setY(HIGH);
  from.applyAxisAngle(V(0, 1, 0), turn - 0.45);

  return {
    id,
    island,
    about,
    places: one.places,
    entry: one.entry,
    group,
    terrain,
    people,
    actors,
    seats,
    curios: one.curios,
    turn,
    spot,
    point,
    /**
     * Where one stands for something, how far that reaches, and what one touches for it. That is counted from the floor of
     * the room, as for all that stands there: whatever is below a gallery is not on top of it.
     */
    place: ({ at, reach, body: { at: middle, above = 0, ...size } }) => ({
      ...spot(at),
      r: reach,
      body: { ...spot(middle), ...size, y: above },
    }),
    /** What the camera shows there, as Eye.show() wants it. upright: the picture is higher than it is wide. */
    view({ shows, look, turn: to, tilt, nearest, upright: other = {} }, upright) {
      const its = upright ? other : {};
      return {
        points: shows.map(array),
        look: V(...array(its.look ?? look)),
        yaw: turn + (its.turn ?? to) * DEG,
        pitch: tilt * DEG,
        nearest,
      };
    },
    /** From where the light comes, for the shadows, and what there is where nothing is. */
    from: from.toArray(),
    around: ink(one.light.around).clone(),
    /** What the light in here is like at that time of the day, as Stage.daylight() counts it. */
    light(k) {
      const late = Math.max(0, k);
      const [a, b, t] = late < 1 ? [tints[0], tints[1], late] : [tints[1], tints[2], Math.min(1, late - 1)];
      const dim = 1 - SHUT * shut();
      light.lit.copy(a.lit).lerp(b.lit, t).multiplyScalar(dim);
      light.dark.copy(a.dark).lerp(b.dark, t).multiplyScalar(dim);
      light.lamps = a.much + (b.much - a.much) * t;
      return light;
    },
    /** Its lamps are all the lamps there are as long as one is in here. */
    glow(lamp) {
      for (let i = 0; i < LAMPS; i += 1) {
        const at = lamps[i] ?? { x: X, y: -100, z: Z, r: 1 };
        lamp(i, at, at.r);
      }
    },
    get shut() {
      return shut();
    },
    /** What the law of the day wants everybody to wear, or null. */
    wear(wears) {
      bare();
      bare = wears ? dressed(island, wears, bearers) : () => {};
    },
    /** What one votes on, and how many are for it: { title, votes } for each of the two sheets. */
    poll: (all) => all.forEach((one, n) => sheets[n](one)),
    /** look: whom everybody looks at who has eyes. out: what white looks like outside. dusk: how late it is. */
    move(t, dt, { look, out, dusk }) {
      for (const actor of moving) actor.move(dt, look);
      for (const { swing } of seats) swing?.rests(dt);
      for (const cloud of steam) cloud.move(t, 0.3);
      sight?.shine(1 - shut(), dusk, out);
    },
    set visible(on) {
      group.visible = on;
      for (const cloud of steam) cloud.group.visible = on;
    },
  };
}
