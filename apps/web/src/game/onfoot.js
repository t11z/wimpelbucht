/*
 * On foot, outside and inside alike. A click on a thing goes there and does the one thing there is, or the obvious
 * one. Only where there is a choice the thing shows it on itself as soon as one points at it or stands at it (tag.js).
 * A finger cannot point, so there the first tap only shows the ways. What is flat is there to be walked on: whatever it
 * offers appears when one stands on it. In a garden or on a field that needs something a click lays out the tools for it,
 * there where one has clicked, and one draws them over the plants (strokes.js). Until then nobody walks anywhere.
 * A card on the bench says more, and people talk and take presents.
 * A door opens for whoever walks against it.
 * Where one is, and what there is, comes from a place:
 *
 *   walk        whoever walks there, and how the camera follows (walk.js)
 *   folk        who has something to say (folk.js)
 *   things()    all one can address: { id, x, z, r, offer(), stop?, tall?, top?, lead?, body?, flat? }. The nearest one
 *               shows its signs, and lead lets people go before doors.
 *               aimed: it is flat, but hit(p) finds it
 *               body { x, z, r, tall, above?, y?, drawn? }: where one points at it, if that is not where one stands.
 *               above: it hangs so high. y: so high above the water it begins, for what is on something one cannot walk
 *               through. drawn: only what one sees in there counts, and not the air around it (drawn.js)
 *               top: how high above the ground its signs hang. large: they hang where one has pointed. vast: it fills so
 *               much of the picture that a click on it only shows what there is to do, in the one place where that hangs
 *               call(): asks somebody to wait who is about to walk on
 *               at(p): says if p lies in it, for what is not round. look: true, or the point one looks at
 *               aim: { x, y, z }, the middle of what one aims at, for what stands side by side with others of its kind
 *               goes(deed): does this deed lead there by itself?
 *               near: so close is close enough where something stands in the way. Everywhere else it is r
 *               stand(): where one has to stand for it, if any place within reach will not do
 *               idle: it is only for fun, so it steps back where there is something to do on the ground below
 *               patch: the name of the garden or the field it is part of, if there is something for a tool to do in it
 *   patch(p)    the garden or the field in which p lies as a thing of its own, if there is something for a tool to do in it
 *   round       what is done there one after the other (tending.js)
 *   doors()     the doors one can walk against: { id: of the thing, sill, leads, wide }, see Walk.presses
 *   route(goal) what has to be done on the way there, as [{ x, z, near, deed: [verb, …], ends }]: stairs and doors.
 *               ends: this one leads into another chapter
 *   under(x,z)  what one stands on, if there is nothing else, as { id, x, z, offer() }
 *   hit(p)      the thing somebody means who points at p, if things() does not say so. shell: { id, body } of all that is
 *               drawn of it, so that nobody nearby means it who points at the ground beside it
 *   refresh()   looks at the world again
 *   move(t,dt,{ busy, partner, here })  moves what lives there, returns whom one stands next to
 *   pass()      what happens in passing
 *   carry(dt)   true while the place itself moves the child, on stairs for instance; carried says so too
 *   guest(who)  what somebody says who only came along
 *   person(who) somebody who is there only here, as actors.js would have them
 *   view(who)   a camera of its own for a talk with them, or null
 *   DO          what the buttons of this place set in motion
 */
import * as rules from '@wimpelbucht/rules/play';
import { towards } from '../actors.js';
import { gearOf } from '../voyage/boat.js';
import { aboardOf } from '../voyage/crew.js';
import { Drawn } from './drawn.js';
import { Flights } from './flights.js';
import { goal } from './goals.js';
import { hasTools, isChoice, wayOf } from './offers.js';
import { dayPanel, giftPanel, storePanel } from './panels.js';
import { content, homeNow, store } from './store.js';
import { Strokes } from './strokes.js';
import { Tag } from './tag.js';
import { tell } from './tales.js';
import { whereIs } from './where.js';
import { because, morning, text } from './words.js';

/** What a door is good for. Everything else at it has to be asked for. */
const LEADS = new Set(['home', 'visit', 'out', 'enter', 'slide']);
/** A finger hides what it points at. It feels so far around itself, in points of the picture. */
const FINGER = 12;
const AROUND = [0, 1, 2, 3, 4, 5].map((n) => [
  Math.cos((n * Math.PI) / 3) * FINGER,
  Math.sin((n * Math.PI) / 3) * FINGER,
]);
/** Two things so close together stand side by side. */
const BESIDE = 3.2;
/** From farther away than this a house is as large as its rooms and a bit more. Metres. */
const NEARBY = 16;

export function onFoot(game, place) {
  const { talk, actors, bench, hud, noise } = game;
  const { you } = actors;
  const person = (who) => place.person?.(who) ?? actors[who];
  const canvas = document.getElementById('view');
  /** What one stands at. */
  let here = null;
  /** What one has tapped last. In a crowd it goes before what happens to be nearer. */
  let chosen = null;
  /** The garden or the field one has clicked on last. Its tools hang there until one does something else. */
  let asked = null;
  /** Has one come here with the keys? Whoever clicks gets to see the tools only where they have clicked. */
  let keyed = false;
  /** Was it a finger that has touched the page last? */
  let fingers = false;
  /** The signs on what one points at, or stands at. */
  const tag = new Tag(game, place);
  const { round = null } = place;
  const strokes = round ? new Strokes(game, { walk: place.walk, round, tag, done: () => answered() }) : null;
  /** What there was to show on each thing when it was last looked at. */
  const looked = new Map();
  /** What one really sees of the larger ones. */
  const drawn = new Drawn(game.scene, (x, z) => place.walk.terrain.floorAt(x, z));
  /** Where the mouse is, and what it points at. next: what it points at by now, for so many seconds. */
  const mouse = {
    x: 0,
    y: 0,
    on: false,
    moved: false,
    looked: 0,
    one: null,
    at: null,
    next: null,
    spot: null,
    since: 0,
  };
  /** Only the last errand counts. */
  let errand = 0;
  /** The door one is walking against, and for how long. */
  const push = { id: null, t: 0 };
  /** For how many seconds one has been standing still. */
  let still = 0;
  /** null, 'talk', 'panel', 'play' or 'night'. */
  let busy = null;
  /** A small game that is on: whom it waits for, and what goes on in every picture. */
  let playing = null;
  let partner = null;
  let panel = null;
  /** The card is drawn again when the world has changed. */
  let stale = true;
  /** The world has changed during the night, and nobody has seen it yet. */
  let missed = false;
  /** What the mouse points at right now. */
  let aimed = null;

  /** All one can address here, and whoever else of the household is around. */
  const things = () => [...place.things(), ...(game.household?.things() ?? [])];

  /** All that is at hand here, the most important first. */
  function look(x, z, all) {
    const near = [];
    for (const one of all) {
      const far = Math.hypot(one.x - x, one.z - z) / one.r;
      if (far < 1) near.push({ ...one, rank: far - (one.lead ?? 0) - (one.id === chosen?.id ? 1 : 0) });
    }
    near.sort((a, b) => a.rank - b.rank);
    const [first] = near;
    if (first && (!first.idle || first.id === chosen?.id)) return near;
    const ground = place.under?.(x, z);
    return ground ? [{ ...ground, flat: true }, ...near] : near;
  }
  /** Does the ray of a finger go through this thing at p? */
  function isAt(one, p) {
    if (one.at) return one.at(p);
    const body = one.body ?? { x: one.x, z: one.z, r: 0.8, tall: one.tall ?? 2 };
    if (Math.hypot(body.x - p.x, body.z - p.z) > body.r) return false;
    const floor = body.y ?? Math.max(-0.2, place.walk.terrain.floorAt(body.x, body.z)) + (body.above ?? 0);
    return p.y > floor - 0.1 && p.y < floor + body.tall;
  }
  /** The first of these things a finger meets there: { thing, at }, or the place on the ground. */
  function first(x, y, solid) {
    let at = null;
    let nearest = { far: Infinity };
    const posts = [];
    const sight = place.walk.sight(x, y);
    const glass = place.walk.glass(x, y);
    for (const one of solid) {
      const far = one.body?.drawn && !one.at ? drawn.along(one, sight, glass) : null;
      if (far === null) posts.push(one);
      else if (far < nearest.far) nearest = { one, far };
    }
    // Of a house nearby one means what is drawn of it, and what has turned to glass is not. The camera may even be in it.
    let through = true;
    const shells = new Set();
    const beyond = (p, s) => {
      const thing = place.hit?.(p) ?? null;
      if (!thing) through = s < glass;
      const shell = thing?.shell;
      if (!shell || (s > NEARBY && !shells.has(shell.id))) return through ? null : thing;
      if (!shells.has(shell.id)) {
        shells.add(shell.id);
        const far = drawn.along(shell, sight, glass) ?? Infinity;
        if (far < nearest.far) nearest = { one: thing, far };
      }
      return null;
    };
    const hit = place.walk.point(x, y, (p, s) => {
      const thing = posts.find((one) => isAt(one, p)) ?? (s >= nearest.far ? nearest.one : beyond(p, s)) ?? null;
      if (thing) at = { x: p.x, y: p.y, z: p.z };
      return thing;
    });
    return hit?.thing ? { thing: hit.thing, at } : hit;
  }
  /** Of several side by side, such as the seats of a bench, one means whichever is closest to the finger in the picture. */
  function closest(hit, x, y, all) {
    const off = ({ aim }) => {
      const p = game.eye.project(aim);
      return Math.hypot(p.x - x, p.y - y);
    };
    return all
      .filter((one) => one.aim && Math.hypot(one.x - hit.x, one.z - hit.z) < BESIDE)
      .reduce((a, b) => (off(b) < off(a) ? b : a));
  }
  /** What somebody means who points there. Whatever hangs on something large is met behind its edge, and goes before it. */
  function under(x, y, all = things()) {
    const solid = all.filter((one) => !one.flat);
    const hit = first(x, y, solid);
    if (hit?.thing?.aim) return { ...hit, thing: closest(hit.thing, x, y, solid) };
    if (!hit?.thing?.large) return hit;
    const inside = solid.filter((one) => !one.large);
    const small = first(x, y, inside);
    return small?.thing && isAt(hit.thing, small.at) ? small : hit;
  }
  /** What a finger means. Where it only meets the ground, it means what one sees right beside it. */
  function felt(x, y) {
    const all = things();
    const hit = under(x, y, all);
    if (hit?.thing) return hit;
    for (const [dx, dy] of AROUND) {
      const beside = under(x + dx, y + dy, all);
      if (beside?.thing?.body?.drawn && !beside.thing.large) return beside;
    }
    return hit;
  }
  /** What the mouse means. It takes a moment to mean it and a longer one to forget it, so that nothing flickers on the way to a sign. */
  function pointed(dt, all) {
    if (game.keys.size) Object.assign(mouse, { on: false, one: null });
    // Whoever is on a sign means the thing it belongs to.
    if (tag.held) {
      if (!mouse.one) Object.assign(mouse, { one: tag.one, at: tag.at });
      mouse.since = 0;
      return mouse.one;
    }
    if (mouse.moved || game.clock - mouse.looked > 0.2) {
      const hit = mouse.on ? under(mouse.x, mouse.y, all) : null;
      const found = hit?.thing?.offer ? hit.thing : null;
      // While one walks, things pass below a mouse that rests. They are not meant.
      const meant = mouse.moved || found?.id === mouse.one?.id;
      Object.assign(mouse, {
        next: meant ? found : null,
        spot: found?.large && !found.vast ? hit.at : null,
        moved: false,
        looked: game.clock,
      });
    }
    if (mouse.next?.id === mouse.one?.id) {
      mouse.since = 0;
      if (mouse.next) mouse.one = mouse.next;
    } else {
      mouse.since += dt;
      if (mouse.since > (mouse.next ? 0.06 : 0.3)) Object.assign(mouse, { one: mouse.next, at: mouse.spot, since: 0 });
    }
    return mouse.one;
  }
  /** What there is to show on a thing: a choice, what it has just said, or what one has come to read. Mostly nothing. */
  function shown(one) {
    const known = looked.get(one.id);
    if (known && game.clock - known.since < 0.25) return known.offer;
    const all = one.offer?.() ?? {};
    const says = (all.title || all.words) && (all.told || (chosen?.shows && chosen.id === one.id));
    const offer = isChoice(all, one.flat && !one.aimed) ? all : says ? { ...all, buttons: [] } : null;
    looked.set(one.id, { offer, since: game.clock });
    return offer;
  }
  /** Lays out the tools for a garden or a field, there where one has clicked. One stays where one is. */
  function ask(patch, { clicked = true } = {}) {
    errand += 1;
    if (!round.on) place.walk.stop();
    chosen = null;
    asked = patch;
    stale = true;
    // They pop up again even if it is the same garden.
    tag.hide();
    tag.hush = 0;
    strokes.open(patch, fingers);
    if (clicked) game.lessons.tries();
  }
  /** The tools have been used, or nobody wants them any more. */
  function answered() {
    if (!asked) return;
    asked = null;
    stale = true;
    strokes.close();
  }
  /** One does something else now, so nobody has to do the rest of what is marked. */
  function drops() {
    answered();
    strokes?.loosen();
    round?.stop();
  }
  /** The signs hang on what one has asked about, on what one points at, else on what one has tapped, else on what one stands at. */
  function offer(dt) {
    // Whoever draws has the tool in the hand, and the signs wait until that is over.
    if (strokes?.now) return;
    const { walk } = place;
    const free = !busy && !place.carried && !walk.away && !place.jobs?.on;
    const all = free ? things() : [];
    const near = free ? look(walk.at.x, walk.at.z, all) : [];
    [here = null] = near;
    still = walk.speed < 0.4 ? still + dt : 0;
    const meant = free ? pointed(dt, all) : null;
    aimed = meant;
    canvas.style.cursor = meant ? 'pointer' : '';
    // What flies to the child and the chips above its head come first.
    tag.hush = Math.max(place.reaper?.busy ? 1.1 : 0, tag.hush - dt);
    if (stale) looked.clear();
    stale = false;
    // Whatever has nothing to show leaves the signs to the next in line. People move on, and their signs with them.
    if (asked && !(free && hasTools(asked.offer()))) answered();
    const stands = still > 0.12 && (keyed || !here?.patch) ? here : null;
    const line = free ? [asked, meant?.patch ? null : meant, chosen?.shows ? chosen : null, stands] : [];
    const one = line
      .map((next) => next && (all.find(({ id }) => id === next.id) ?? next))
      .find((next) => next && shown(next));
    const isMeant = Boolean(one) && one.id === meant?.id;
    const isAsked = Boolean(one) && (one === asked || (chosen?.shows && one.id === chosen.id));
    if (!one || tag.quiet(one, isMeant || isAsked)) {
      tag.hide();
      return;
    }
    // What can be done with it changes while one looks at it: a seat for instance, once one sits on it.
    const now = shown(one);
    if (tag.one?.id !== one.id || tag.offer !== now)
      tag.show(one, now, {
        at: one === asked ? asked.at : isMeant ? mouse.at : null,
        brief: Math.hypot(one.x - walk.at.x, one.z - walk.at.z) > Math.max(one.r ?? 1.5, 3),
      });
    else tag.one = one;
  }
  /**
   * Goes there, and does it. deed: one of the signs, or nothing for the obvious way. look: it only wants to be looked
   * at. sure: it is no sign, but can be done there all the same.
   */
  async function go(one, deed = null, { look: only = false, sure = false } = {}) {
    place.jobs?.finish();
    drops();
    const mine = (errand += 1);
    const { walk } = place;
    const stop = one.stop ?? 1.5;
    const way = deed ?? wayOf(one.offer?.() ?? {})?.act;
    // Where there is nothing to do, there may be something to read.
    chosen = { ...one, shows: only || !way };
    stale = true;
    one.call?.();
    const spot = only ? null : one.stand?.();
    const far = () => Math.hypot(one.x - walk.at.x, one.z - walk.at.z);
    // Whoever sits gets up first.
    if (way && one.goes?.(way) && !only && !walk.chair) {
      run(way);
      return;
    }
    game.mark(one.body ?? one);
    if (spot) await walk.to(spot.x, spot.z);
    if (far() > stop + 0.12 && !(await walk.to(one.x, one.z, stop)) && far() > (one.near ?? one.r ?? 1.5)) return;
    if (mine !== errand || busy || only) return;
    // It may have changed on the way there.
    const now = things().find(({ id }) => id === one.id) ?? one;
    const ways = now.offer?.() ?? {};
    const act = sure
      ? deed
      : deed
        ? ways.buttons?.find((button) => button.act === deed && !button.off)?.act
        : wayOf(ways)?.act;
    here = now;
    stale = true;
    if (act) run(act);
  }
  /** Walks there. Where stairs and doors lie in between, one takes those. */
  async function travel(goal, stop) {
    drops();
    const mine = (errand += 1);
    chosen = null;
    const { walk } = place;
    for (const {
      x,
      z,
      near,
      deed: [verb, ...rest],
      ends,
    } of place.route?.(goal) ?? []) {
      const came = await walk.to(x, z, near);
      if (!came || mine !== errand || busy) return;
      await DO[verb](...rest, goal);
      // Behind the door another chapter begins, and that one goes on to the goal.
      if (ends || mine !== errand) return;
    }
    walk.to(goal.x, goal.z, stop);
  }
  /** Whoever walks against a door for a moment means to go through it. If nobody opens, there may be something to read on it. */
  function press(dt) {
    const { walk } = place;
    const free = game.keys.size && !busy && !place.carried && !walk.away && !walk.chair;
    const door = (free && [...(place.doors?.() ?? [])].find((one) => walk.presses(one))) || null;
    if (door?.id !== push.id) Object.assign(push, { id: door?.id ?? null, t: 0 });
    if (!door) return;
    push.t += dt;
    if (push.t < 0.1) return;
    const one = [...place.things()].find(({ id }) => id === door.id);
    const way = one && wayOf(one.offer());
    if (way && LEADS.has(way.act.split(':')[0])) run(way.act);
    else if (one) chosen = { ...one, shows: true };
  }
  /** Does what a sign says, and for a moment nothing hangs in front of it. */
  function run(deed) {
    const [verb, ...rest] = deed.split(':');
    tag.rest(here);
    DO[verb]?.(...rest);
  }
  const clear = () => {
    tag.hide();
    game.deed();
    canvas.style.cursor = '';
    stale = true;
  };

  /* ---------------------------------------------------------------- the bench */

  function open(make) {
    place.jobs?.finish();
    drops();
    panel = { make };
    busy = 'panel';
    place.walk.stop();
    bench.show(make());
    clear();
  }
  function shut() {
    if (!panel) return;
    panel = null;
    busy = null;
    bench.hide();
    game.stageTalk(null);
    clear();
  }

  /* ---------------------------------------------------------------- what comes of it */

  /** Asks the rules. If they refuse, their reason is said, and where one gets what is missing. */
  function attempt(action, sounds = null) {
    const outcome = store.act(action);
    if (outcome.ok) {
      sounds?.();
      return outcome;
    }
    noise.no();
    const lacks = outcome.reason === 'missing' && Object.keys(outcome.goods ?? {}).length > 0;
    game.hint(`${because(outcome, action)}${lacks ? ` ${game.guide.lacks(outcome.goods)}` : ''}`, lacks ? 9 : 5);
    return outcome;
  }
  /**
   * Does it by hand: that takes a moment, and with the last stroke it has happened. If the rules say no they say so at once.
   * how: [one of the ways of jobs.js, where]. then(outcome, calm): what comes of it. calm: nobody has cut it short.
   */
  function work(action, how, then = null) {
    place.jobs.finish();
    if (!store.can(action)) {
      attempt(action);
      return;
    }
    shut();
    clear();
    place.jobs.begin(...how, (calm) => then?.(attempt(action), calm));
  }
  /** Stays seated and watches the day go by. look holds the camera. first: what happens before that. */
  async function rest(until, look, first = null) {
    const { weather } = game;
    await scene(look, async () => {
      await first?.();
      if (!attempt({ do: 'rest', until }).ok) return;
      if (store.me.resting) {
        // Somebody else is still on their feet. One stays seated, and it comes about as soon as they all are.
        game.hint('Die Zeit vergeht, sobald alle sitzen, die noch wach sind.', 7);
        return;
      }
      weather.hurry = 2.4;
      noise.night();
      while (store.clock - weather.shown > 3) await game.wait(0.2);
      await game.wait(1.6);
      weather.hurry = 1;
    });
  }
  /** Out of one's own hand, and where somebody else takes something: in front of the belly. */
  const palm = () => you.palm();
  const hands = (who) => () => {
    const { at, turn, figure } = person(who);
    return { x: at.x + Math.sin(turn) * 0.24, y: at.y + figure.height * 0.42, z: at.z + Math.cos(turn) * 0.24 };
  };
  /** Does it, and what it takes flies there. */
  function hand(action, to, more = {}) {
    const before = { ...store.reach };
    const outcome = attempt(action, noise.pick);
    if (outcome.ok) flights.pass(rules.change(before, store.reach).back, palm, to, more);
    return outcome;
  }
  const over = (thing, up = 1.6) =>
    thing
      ? { x: thing.x, y: place.walk.terrain.floorAt(thing.x, thing.z) + up, z: thing.z }
      : { x: you.at.x, y: you.at.y + 1.6, z: you.at.z };
  /** Shows what has come in. */
  function gained(outcome, at = over(here)) {
    if (!outcome.ok) return outcome;
    for (const one of outcome.news) {
      if (one.what === 'got') hud.pop(one.goods, at);
      if (one.what === 'stars' && one.who === store.by) hud.pop(null, at, { stars: one.count });
    }
    return outcome;
  }

  /** Everybody else who is about, and whatever a feast has put up: { at, r, much }, see inFront() in walk.js. */
  const crowd = () => [
    ...[...(place.folk?.here.values() ?? []), ...(game.household?.others?.all.values() ?? [])]
      .map((one) => one.actor)
      .filter(Boolean),
    ...(game.feast?.solid ?? []).filter(({ tall }) => tall).map((one) => ({ at: one, r: one.r + 0.2, much: 3 })),
  ];
  /** Somebody to talk to gets the camera, and both look at each other. */
  function face(who, more = {}) {
    const actor = person(who);
    const { walk } = place;
    walk.stop();
    walk.held = true;
    walk.turnTo = towards(you.at, actor.at);
    const there = crowd();
    game.stageTalk(
      place.view?.(who) ?? (() => walk.beside(actor, { ...game.room(), ...place.staging, crowd: there, ...more })),
    );
    return actor;
  }
  /** Looks at the world again. Something may have come or gone, so what one sees of the larger things is new as well. */
  function refresh() {
    drawn.forget();
    place.refresh();
  }
  function finish() {
    if (missed) refresh();
    missed = false;
    busy = null;
    partner = null;
    place.walk.held = false;
    game.stageTalk(null);
    clear();
  }
  /** Something happens here, and nobody walks away in the middle of it. look holds the camera. */
  async function scene(look, happens) {
    place.jobs?.finish();
    drops();
    shut();
    busy = 'talk';
    clear();
    place.walk.stop();
    place.walk.held = true;
    game.stageTalk(look);
    await happens();
    finish();
  }
  /**
   * A small game: everything one does now belongs to it, and one stays where one is until it is over.
   * happens gets next(seconds, verbs): what one does next, or null once the time is up, with 'tap', 'drag' and
   * 'keys' for what is no button; show(html): the card meanwhile; each(fn): what moves, until it is called off;
   * letters(map): keys of the keyboard, and what each of them does; drag(fn): what comes of it when a finger moves, so
   * that it does not count as something one does; looks(at): where the child looks meanwhile.
   */
  async function play(look, happens) {
    place.jobs?.finish();
    drops();
    shut();
    busy = 'play';
    clear();
    place.walk.stop();
    place.walk.held = true;
    game.stageTalk(look);
    playing = { waits: null, moves: new Set(), letters: {}, stopped: false, drags: null, looks: null };
    const mine = playing;
    await happens({
      next: (seconds, verbs) =>
        new Promise((done) => {
          // Whoever wanted to stop while nobody was listening is not asked again.
          if (mine.stopped && verbs.includes('stop')) done('stop');
          else mine.waits = { until: game.clock + seconds, verbs, done };
        }),
      show(html, { hot = false, fresh = false } = {}) {
        game.deed(html);
        document.body.classList.toggle('is-hot', hot);
        document.body.classList.toggle('is-fresh', fresh);
      },
      each(fn) {
        mine.moves.add(fn);
        return () => mine.moves.delete(fn);
      },
      letters(map) {
        mine.letters = map;
      },
      drag(fn) {
        mine.drags = fn;
      },
      looks(at) {
        mine.looks = at;
      },
    });
    document.body.classList.remove('is-hot', 'is-fresh');
    playing = null;
    finish();
  }
  /** What one has just done, for the game that is on. */
  function played(what) {
    const { waits } = playing;
    if (!waits && what === 'stop') playing.stopped = true;
    if (waits && !waits.verbs.includes(what)) return;
    playing.waits = null;
    waits?.done(what);
  }
  async function converse(who) {
    const { folk } = place;
    game.lessons.knows('talk');
    const next = folk.fresh(who);
    if (!next) {
      talk.say(who, place.guest?.(who) ?? text(homeNow(who)).later, { free: true });
      return;
    }
    busy = 'talk';
    partner = who;
    clear();
    face(who);
    const { answers } = await tell(game, {
      talk: next.talk,
      lines: text(homeNow(who)).lines,
      key: next.id,
      who,
      known: folk.known,
    });
    store.act({ do: 'greet', who, answers });
    await wish(who);
    finish();
  }
  /**
   * Somebody would like to have something near the door. One wish a day is enough, each is told once, and only to
   * somebody who can put something up there.
   */
  async function wish(who) {
    const { seen } = store.self;
    const { day } = store.world;
    const { at, pennants } = store.me;
    if (day < 2 || seen.wished === day || seen.heard?.includes(who)) return;
    if (at !== content.start.home && !pennants.includes(at)) return;
    if (!rules.wishesOn(content, store.world, at).some((one) => one.who === who)) return;
    Object.assign(seen, { wished: day, heard: [...(seen.heard ?? []), who] });
    await talk.say(who, text(homeNow(who)).yard.wish, { mood: 'thinking' });
    talk.hush();
    if (!seen.design) game.hint('Aufstellen kannst du so etwas mit dem Zaun oben neben den Sternen.', 7);
  }
  function choose(who) {
    open(() => giftPanel(who, place.keeps?.(who)));
    if (place.asleep?.(who)) return;
    partner = who;
    face(who, { low: 40, beside: 0 });
    place.walk.held = false;
  }
  async function give(who, good) {
    const before = store.me.presents[who] ?? [];
    const outcome = attempt({ do: 'give', who, good }, noise.pick);
    if (!outcome.ok) return;
    panel = null;
    bench.hide();
    if (place.asleep?.(who)) {
      const { at } = person(who);
      flights.pass({ [good]: 1 }, palm, () => ({ x: at.x, y: at.y + 0.45, z: at.z }), {
        last() {
          noise.put();
          gained(outcome, { x: at.x, y: at.y + 1.1, z: at.z });
        },
      });
      finish();
      game.hint('Das gibt morgen früh eine Überraschung.', 4);
      return;
    }
    busy = 'talk';
    const actor = face(who);
    const home = homeNow(who);
    const { loved, thanks } = text(home);
    // A flower in the favourite colour is as good as a favourite thing.
    const tint = rules.flowerOf(content, good)?.colour;
    const loves = home.loves.includes(good) || (Boolean(tint) && tint === home.flower);
    const head = { x: actor.at.x, y: actor.at.y + 1.5, z: actor.at.z };
    // First they look at each other, and then it is handed over.
    await flights.pass({ [good]: 1 }, palm, hands(who), { wait: 0.3, big: 0.62 });
    noise.put();
    if (loves) {
      actor.hop(2);
      if (!before.includes(good)) noise.star();
    }
    gained(outcome, { ...head, y: head.y + 0.8 });
    await talk.say(who, loves ? (loved[good] ?? loved.flower) : thanks[store.world.day % thanks.length], {
      mood: loves ? 'amazed' : 'happy',
      feel: 3,
    });
    talk.hush();
    finish();
  }

  /** The day ends in one's own bed, and the next one begins. wake: puts the child where it gets up. first: what happens before it gets dark. */
  async function sleep(wake, first = null) {
    place.jobs?.finish();
    drops();
    shut();
    busy = 'night';
    place.walk.held = true;
    place.walk.stop();
    clear();
    await first?.();
    noise.night();
    await game.dim(true);
    const news = await game.nightfall(store.act({ do: 'sleep' }).news);
    wake();
    refresh();
    missed = false;
    place.walk.look(0, { now: true });
    if (!news) {
      await game.dim(false);
      finish();
      return;
    }
    game.weather.look({ now: true });
    hud.day();
    await game.dawn(
      store.world.day,
      morning(news, store.world, store.me.at, {
        bay: game.weather.over(content.start.home),
        here: game.weather.over(store.me.at),
        left: (who) => aboardOf(who)?.gone,
      }),
    );
    noise.morning();
    await game.dim(false);
    you.hop(1);
    finish();
  }

  /** Another day or another hour, in the bay where one may set them. */
  function turn(to) {
    store.turn(to);
    noise.sow();
    game.weather.look({ now: true });
    hud.day();
    chapter.changed();
  }
  const DO = {
    store: () => (panel?.make === storePanel ? shut() : open(storePanel)),
    /** Takes one of the goods into the hand. */
    hold(good) {
      if (game.hand.take(good)) shut();
    },
    day: () => (panel?.make === dayPanel ? shut() : open(dayPanel)),
    shut,
    wave: (who) => game.household.others.wave(who),
    talk: converse,
    gift: choose,
    give,
    /** Into the bay to look around in, and back. */
    async probe(on) {
      shut();
      busy = 'night';
      clear();
      await game.dim(true);
      await store.probe(on === 'on');
      // Over there one owns something else for the bow, and nobody goes by way of the harbour.
      game.boat.set({ ...game.state.boat }, gearOf(store.me.owned));
      game.go(store.me.at, { fresh: true });
      game.weather.look({ now: true });
      await game.dim(false);
    },
    season: (season) => turn({ season }),
    sky: (weather) => turn({ weather }),
    phase: (phase) => turn({ phase }),
    ...place.DO,
  };

  const flights = new Flights(game);
  const chapter = {
    outside: Boolean(place.outside),
    get busy() {
      return busy;
    },
    get terrain() {
      return place.walk.terrain;
    },
    get walk() {
      return place.walk;
    },
    /** Walks to that place, however far away it is, and out of the house if one has to. */
    send({ x, z, stop = 0.15 }) {
      if (busy || place.carried || place.walk.away) return;
      place.jobs?.finish();
      travel({ x, z }, stop);
    },
    jobs: place.jobs ?? null,
    strokes,
    shut,
    open,
    attempt,
    work,
    hand,
    hands,
    flights,
    gained,
    sleep,
    rest,
    over,
    scene,
    play,
    face,
    crowd,
    go,
    /** What one stands at has something else to say. */
    redraw() {
      stale = true;
    },
    /** Lays out the tools for the garden or the field at p, as if somebody had just clicked there, unless one has gone on. */
    lays(p) {
      if (busy || asked || place.jobs?.on || place.walk.goal || game.keys.size) return;
      const patch = place.patch?.({ ...p, y: place.walk.terrain.floorAt(p.x, p.z) });
      if (patch) ask(patch, { clicked: false });
    },
    /** All that can be done here, for whoever looks for the way. */
    things,
    get here() {
      return here;
    },
    /** What the mouse points at. */
    get aimed() {
      return aimed;
    },
    /** What a click there means, as { thing, at } or as a place on the ground. */
    meant: (x, y) => under(x, y),
    /** Begins anew, after somebody has come here. */
    begin() {
      chosen = null;
      asked = null;
      Object.assign(mouse, { on: false, one: null, next: null });
      busy = null;
      playing = null;
      partner = null;
      panel = null;
      here = null;
      place.walk.held = false;
      you.figure.root.visible = true;
      refresh();
      clear();
      hud.note(goal());
      hud.stars();
      hud.day();
    },
    leave() {
      shut();
      place.walk.stop();
      game.pointer.hide();
      clear();
      here = null;
      asked = null;
      strokes?.clear();
      place.leave?.();
      flights.clear();
      game.hand.clear();
    },
    /** For a moment nothing hangs in front of what goes on. */
    hush: () => tag.rest(null),
    /** Shows where the next idea leads. quiet: nobody has asked, so nothing is said if it is nowhere here. */
    where({ quiet = false } = {}) {
      const idea = place.isle && goal();
      if (!idea || busy === 'night') return;
      const at = whereIs(idea, { isle: place.isle, things: chapter.things(), from: you.at });
      if (at) game.pointer.show(at, place.walk.terrain, quiet ? 7 : 10);
      else if (!quiet) {
        const lacking = rules.lacking(store.reach, idea.goods ?? {});
        if (lacking) game.hint(game.guide.lacks(lacking), 8);
      }
    },
    /** The world has changed. */
    changed() {
      // Whoever lies in bed or still reads what the night has brought sees it when they get up.
      if (busy === 'night') missed = true;
      else refresh();
      stale = true;
      hud.note(goal());
      if (panel) bench.show(panel.make());
    },
    act(verb, ...rest) {
      if (busy === 'play') {
        played(verb);
        return;
      }
      if (busy === 'talk' || busy === 'night' || place.carried || place.walk.away) return;
      // Whoever goes on with something else has got done what they were at.
      place.jobs?.finish();
      const deed = [verb, ...rest].join(':');
      const { one } = tag;
      const way = tag.way(deed);
      // A tool finds its way by itself, and what is marked already comes first.
      if (way?.tool) answered();
      else drops();
      // A sign works from wherever one reads it.
      if (
        one &&
        way &&
        !way.tool &&
        !one.goes?.(deed) &&
        Math.hypot(one.x - place.walk.at.x, one.z - place.walk.at.z) > (one.r ?? 1.5)
      ) {
        go(one, deed);
        return;
      }
      if (one) tag.rest(one);
      DO[verb]?.(...rest);
    },
    /** The mouse points there, or no longer at anything. */
    hover(x, y) {
      if (x === null) Object.assign(mouse, { on: false, moved: true });
      else Object.assign(mouse, { x, y, on: true, moved: true });
    },
    /** The camera stands where the picture is drawn from. */
    paint: () => tag.hang(),
    move(t, dt) {
      const { walk } = place;
      if (!place.carry?.(dt)) walk.move(dt);
      if (game.keys.size) {
        chosen = null;
        errand += 1;
        place.jobs?.finish();
        keyed = true;
        answered();
        strokes?.loosen();
        // Whoever keeps the Enter key down goes on with what they are at.
        if (!game.enter) round?.clear();
      } else if (asked && walk.goal && !round.on) {
        // One is on the way to somewhere else already.
        answered();
        strokes.loosen();
      }
      press(dt);
      if (busy !== 'night') place.pass?.();
      if (playing) {
        if (game.keys.size && !playing.drags) played('keys');
        if (playing.waits && game.clock >= playing.waits.until) {
          const { done } = playing.waits;
          playing.waits = null;
          done(null);
        }
        for (const fn of playing.moves) fn(t, dt);
      }
      const meant = asked ?? (keyed || !here?.patch ? here : null);
      const nearest = place.move(t, dt, { busy, partner, here: meant });
      const eyes = nearest && {
        x: nearest.actor.at.x,
        y: nearest.actor.at.y + nearest.actor.figure.height * 0.72,
        z: nearest.actor.at.z,
      };
      const thing = here?.look === true ? { x: here.x, y: you.at.y + 1.3, z: here.z } : here?.look;
      walk.pose(dt, playing?.looks ?? game.hand.look ?? eyes ?? thing ?? null);
      game.hand.move(dt);
      place.jobs?.move(dt);
      flights.move(dt);
      if (!game.directed && !strokes?.holds) walk.look(dt);
      offer(dt);
      strokes?.move(dt, t);
      if (place.isle)
        game.lessons.move(dt, {
          walked: walk.steps,
          busy: busy || round?.on || round?.tool || strokes?.now,
          waits: () => place.waits?.() ?? null,
          asks: () => asked?.offer(),
        });
      document.body.classList.toggle('is-talking', busy === 'talk');
      if (panel && walk.speed > 1) shut();
    },
    drag(dx, dy) {
      mouse.on = false;
      // A second finger does not turn the picture below the first one.
      if (strokes?.now) return;
      if (busy === 'play' && playing.drags) playing.drags(dx, dy);
      else if (busy === 'play') played('drag');
      else if (busy !== 'talk') (strokes?.holds ? strokes : place.walk).drag(dx, dy);
    },
    zoom(k) {
      if (!strokes?.now) (strokes?.holds ? strokes : place.walk).zoom(k);
    },
    /** touch: it was a finger, which could not point at anything before. */
    tap(x, y, touch = false) {
      if (busy === 'play') {
        played('tap');
        return;
      }
      if (busy === 'talk' || busy === 'night' || place.carried || place.walk.away || strokes?.now) return;
      place.jobs?.finish();
      if (panel) {
        shut();
        return;
      }
      const hit = touch ? felt(x, y) : under(x, y);
      if (!hit) return;
      keyed = false;
      fingers = touch;
      const { thing } = hit;
      const patch = !thing || thing.patch ? place.patch?.(thing ? hit.at : hit) : null;
      if (patch) {
        ask(patch);
        return;
      }
      if (thing) {
        const { buttons = [] } = thing.offer?.() ?? {};
        // A finger cannot point before it touches, so it gets to see a choice first.
        go(thing, null, { look: buttons.length > 1 && (thing.vast || (touch && chosen?.id !== thing.id)) });
        return;
      }
      game.mark(hit);
      travel(hit);
    },
    /** Enter does what the big button says. */
    enterKey() {
      if (place.jobs?.on) {
        place.jobs.finish();
        return true;
      }
      const main =
        document.querySelector('#act :is(.main-button, .is-main):not([aria-disabled])') ??
        document.querySelector('#act button:not(.is-sought, .is-aside, .is-tool)');
      main?.click();
      if (main || busy || !here) return Boolean(main);
      const way = wayOf(here.offer());
      if (way) run(way.act);
      else chosen = { ...here, shows: true };
      stale = true;
      return true;
    },
    key(letter) {
      if (letter === 'escape' && (panel || asked)) {
        if (panel) shut();
        else answered();
        return true;
      }
      if (letter === 'e') return chapter.enterKey();
      if (busy === 'play') {
        const verb = letter === 'escape' ? 'stop' : playing.letters[letter];
        if (verb) played(verb);
        return Boolean(verb);
      }
      if (['talk', 'night'].includes(busy) || place.walk.away) return false;
      if (letter === 'm') {
        game.guide.open();
        return true;
      }
      if (letter === 'l' || letter === 'k') {
        DO[letter === 'l' ? 'store' : 'day']();
        return true;
      }
      if (letter === 'f' || letter === 'q') {
        game.hand[letter === 'f' ? 'use' : 'stow']();
        return true;
      }
      return false;
    },
    resize() {
      if (panel) bench.show(panel.make());
    },
    look() {},
  };
  return chapter;
}
