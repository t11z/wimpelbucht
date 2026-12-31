/*
 * What one is looking for, and where that is: a good that is missing, a place, somebody, or a spot that one has picked on
 * the map. The round map at the edge of the picture, the large one on the table (landmap.js) and the chip in the picture
 * (pointer.js) all ask here. An aim holds until one has got enough of it or has arrived, or until nothing is left today.
 */
import * as rules from '@wimpelbucht/rules/play';
import { SITES } from '../voyage/chart.js';
import { Compass } from '../voyage/compass.js';
import { boatIcon, disc, flagIcon, INK } from '../voyage/paper.js';
import { due } from './goals.js';
import { LandMap } from './landmap.js';
import { arrow, face, Plat, good as picture } from './plat.js';
import { content, store } from './store.js';
import { away, callOf, deepest, fromWhere, isHad, paces, search, whereIs } from './where.js';
import { nameOf, text } from './words.js';

const $ = (id) => document.getElementById(id);
/** How far the round map reaches, in metres. */
const REACH = { home: 30, abroad: 22 };
/** Whoever is as close as this to a place has arrived. */
const THERE = 3;
/** What one builds with, in the order in which one gets to know it. */
const COMMON = [
  'driftwood',
  'stone',
  'reed',
  'plank',
  'tile',
  'flax',
  'blanket',
  'glass',
  'beam',
  'screw',
  'paint',
  'meltwater',
];
/** What packs bring along comes after that: all that fills crates and does not go into the ground. */
const SEEDS = new Set(Object.values(content.crops).map(({ seed }) => seed));
const MATERIAL = [
  ...COMMON,
  ...Object.keys(content.goods).filter(
    (good) => content.goods[good].crate && !COMMON.includes(good) && !SEEDS.has(good),
  ),
];

const metres = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Guide {
  /** { good, need, spot } or { id }, { who }, { x, z, name }. quiet: it came up by itself, and nobody has asked for it. */
  aim = null;
  /** What there is to say about a good, see where.js. */
  found = null;
  /** Where one has to go: { x, z, stop, good, name }. boat: one sets sail there for it. */
  target = null;
  /** Where the next idea leads, as long as nobody is looking for anything else. */
  idea = null;
  /** Until then the chip in the picture also shows on which side something lies. */
  until = 0;
  /** Is one walking about out there right now? */
  out = false;
  #plats = new Map();
  #since = 9;
  #last = null;

  constructor(game, chapters) {
    Object.assign(this, { game, chapters, box: $('round') });
    this.round = new Compass(this.box, {
      chart: { near: (p) => p },
      paper: { around: (ctx) => this.plat.around(ctx) },
      own: arrow,
      opens: 'Landkarte öffnen',
    });
    this.map = new LandMap($('map'), { game, guide: this });
    this.box.addEventListener('click', () => this.open());
  }
  /** The chapter of the island one is on. */
  get ground() {
    return this.chapters[store.me.at];
  }
  get plat() {
    const { isle } = this.ground;
    if (!this.#plats.has(isle.id)) this.#plats.set(isle.id, new Plat(this.game, isle));
    return this.#plats.get(isle.id);
  }
  /** Where one is. Whoever is in a house stands at the door for the map. */
  get from() {
    const { isle } = this.ground;
    return this.#last?.isle === isle.id ? this.#last : (isle.home?.door.at ?? SITES[isle.id]?.berth ?? { x: 0, z: 0 });
  }
  /** Everybody who can be found on the island right now: { who, x, z, plays }. plays: one of the household, indoors as well. */
  get people() {
    const { game, ground } = this;
    const out = [...[...ground.folk.here.values()].filter(({ leaves }) => !leaves), ...(ground.residents?.here ?? [])];
    return [...out, ...(game.household?.others?.ashore(ground.isle.id) ?? [])];
  }
  /** Whoever one looks for, and how far above them the chip hovers (pointer.js). */
  #somebody(who) {
    const { game, ground } = this;
    const one = game.actors[who] ?? ground.residents?.person(who) ?? game.household?.others?.actorOf(who);
    return { who, name: nameOf(who), high: (one?.figure.height ?? 0.8) + 0.7 };
  }
  get place() {
    const { ground } = this;
    return { isle: ground.isle, things: ground.things(), from: this.from };
  }

  /* ---------------------------------------------------------------- what one looks for */

  /** Looks for a good until there are so many of it. open: on the map on the table. */
  seek(good, need, { open = false } = {}) {
    this.game.lessons.knows('note');
    this.#take({ good, need: Number(need ?? Infinity) });
    if (open) this.open();
  }
  /** aim: { good, need, spot } one of the places where there is some, { id } a place, { who } somebody, { x, z, name } a spot. */
  go(aim) {
    this.#take(aim.good ? { ...aim, need: aim.need ?? Infinity } : aim);
  }
  drop() {
    if (!this.aim) return;
    Object.assign(this, { aim: null, found: null, target: null });
    this.look();
  }
  #take(aim) {
    this.aim = aim;
    this.until = this.game.clock + 9;
    // Whatever else the chip has pointed at gives way to it.
    this.game.pointer.hide();
    this.look({ now: true });
  }
  /**
   * Something is missing for what somebody has just tried. From now on it is looked for, unless they are looking for
   * something else, and this is what there is to say about it. goods: so many are missing.
   */
  lacks(goods) {
    const [[good, n]] = Object.entries(goods);
    const need = (store.reach[good] ?? 0) + n;
    if (this.aim && !this.aim.quiet) return this.#say(good, search(good, this.place, { want: n }));
    this.#take({ good, need, quiet: true });
    return this.#say(good, this.found);
  }
  #say(good, found) {
    return `${fromWhere(good)} ${found?.now ?? ''}`.trim();
  }
  /** What there is to say about what one is looking for: a name and some words. */
  get words() {
    const { aim, found, target } = this;
    if (!aim) return null;
    if (aim.good)
      return { name: callOf(aim.good), words: `${text(content.goods[aim.good]).from}. ${found?.now ?? ''}`.trim() };
    return {
      name: target?.name ?? '',
      words: target ? `${away(metres(target, this.from))}.` : 'ist gerade nirgends zu sehen.',
    };
  }
  /** All one may be looking for here: first what the next idea and the own plan still take, { good, need, have, wanted }. */
  get goods() {
    const { me, reach } = store;
    const { isle } = this.ground;
    const wants = new Map();
    const add = (goods) => {
      for (const [good, n] of Object.entries(goods))
        if ((reach[good] ?? 0) < n) wants.set(good, Math.max(n, wants.get(good) ?? 0));
    };
    add(this.game.hud.goal?.goods ?? {});
    if (me.drawing) add(due(me.house, me.drawing).due);
    const { season } = rules.skyOver(content, store.world, isle.id);
    const wild = isle.about.sources
      .filter(({ seasons }) => seasons && rules.inSeason(seasons, season))
      .flatMap(({ gives }) => Object.keys(gives));
    const usual = [...MATERIAL.filter((good) => isHad(isle.id, good)), ...wild];
    // Whatever one is looking for stays where it is in the row, unless there would be no place for it.
    const { aim } = this;
    if (aim?.good && !wants.has(aim.good) && (Number.isFinite(aim.need) || !usual.includes(aim.good)))
      wants.set(aim.good, aim.need);
    const more = usual.filter((good) => !wants.has(good));
    const one = (good, need = Infinity) => ({ good, need, have: reach[good] ?? 0, wanted: Number.isFinite(need) });
    return [...[...wants].map(([good, need]) => one(good, need)), ...more.map((good) => one(good))];
  }

  /* ---------------------------------------------------------------- where it is */

  /** Where one stands at something the map has a name for. */
  #stand(id) {
    const { from, ground, plat } = this;
    const [one] = ground
      .things()
      .filter((thing) => thing.id === id || thing.id.startsWith(`${id} `))
      .sort((a, b) => metres(a, from) - metres(b, from));
    const place = plat.places.find((p) => p.id === id);
    if (one && id !== 'garden') return { x: one.x, z: one.z, stop: one.stop ?? 1.5, name: place?.name };
    return place && { ...ground.terrain.settle({ x: place.x, z: place.z }), stop: 0.4, name: place.name };
  }
  /** Looks at the island again. now: the aim is a new one, so nobody has come to its end yet. */
  look({ now = false } = {}) {
    this.#since = 0;
    const { aim, game, ground } = this;
    if (!ground?.isle) return;
    if (!aim) {
      const { goal } = game.hud;
      const at = goal && !store.self.folded ? whereIs(goal, this.place) : null;
      Object.assign(this, { found: null, target: null, idea: at && { ...at, stop: 0.4 } });
      return;
    }
    this.idea = null;
    if (!aim.good) {
      const out = aim.who && this.people.find(({ who }) => who === aim.who);
      if (aim.who) this.target = out ? { x: out.x, z: out.z, stop: 1.5, ...this.#somebody(aim.who) } : null;
      else if (aim.id) this.target = this.#stand(aim.id) ?? null;
      else this.target = { stop: 0.2, ...aim };
      if (!this.target && !now) this.drop();
      return;
    }
    const want = aim.need - (store.reach[aim.good] ?? 0);
    if (want <= 0) {
      this.#over(now ? null : `${callOf(aim.good)}: Das reicht jetzt.`);
      return;
    }
    const { place } = this;
    this.found = search(aim.good, place, { want: Number.isFinite(want) ? want : 1 });
    const { at, now: words } = this.found;
    const last = deepest(this.found);
    const same = (spot) => aim.spot && metres(spot, aim.spot) < 0.5;
    // Whoever has picked one of several places goes there first.
    const to = at && (last.spots.find(same) ?? at);
    if (!to && !now && !this.map.open) {
      this.#over(words);
      return;
    }
    const thing = to && place.things.find((one) => metres(one, to) < 0.3);
    this.target = to
      ? {
          ...to,
          stop: last.lies ? 0.15 : (thing?.stop ?? 0.4),
          name: last.called ?? callOf(last.good),
          boat: last.boat,
        }
      : null;
  }
  /** That was it. */
  #over(words) {
    this.drop();
    if (words && this.out) this.game.hint(words, 5);
  }

  /* ---------------------------------------------------------------- the maps */

  get can() {
    const {
      game: { chapter, peeps },
      chapters,
    } = this;
    // Whoever stands in front of a hole without a light may well want to know where to get one.
    if ([this.ground, chapters.indoors, chapters.hall].includes(chapter))
      return !['talk', 'night', ...(peeps ? [] : ['play'])].includes(chapter.busy);
    return chapter === chapters.build || chapter === chapters.design;
  }
  open() {
    if (this.map.open || !this.can) return;
    this.game.noise.page();
    this.look({ now: true });
    this.map.show();
  }
  /** Off one goes, on one's own feet. Whoever looks into a hole turns away from it first. */
  async send() {
    const { aim, game, ground, target } = this;
    if (!target || game.chapter !== ground) return;
    if (game.peeps) {
      ground.act('stop');
      while (ground.busy) await game.wait(0);
    }
    if (aim?.who) ground.folk.call(aim.who);
    this.until = game.clock + 9;
    ground.send(target);
  }
  /** The map has been closed. What is nowhere to be had today is forgotten again. */
  shut() {
    if (this.aim && !this.target) this.drop();
    this.until = this.game.clock + 9;
    $('view').focus({ preventScroll: true });
  }

  /** With every picture. blind: nobody looks. */
  move(dt, blind = false) {
    const { game, ground } = this;
    const { chapter } = game;
    this.out = chapter === ground;
    const { you } = game.actors;
    if (this.out || chapter === this.chapters.design) this.#last = { x: you.at.x, z: you.at.z, isle: ground.isle.id };
    const shown = this.out && !['play', 'night'].includes(chapter.busy);
    if (this.box.hidden === shown) this.box.hidden = !shown;
    if (!this.out) return;
    this.#since += dt;
    if (this.#since > 0.5) this.look();
    if (this.target && !this.aim.good && metres(this.target, you.at) < Math.max(THERE, this.target.stop + 1))
      this.drop();
    if (shown && !blind) this.#draw();
  }
  /** What the round map covers of the picture, or null: { right, top }. */
  get corner() {
    if (this.box.hidden) return null;
    const { width, right, top } = this.box.getBoundingClientRect();
    return width ? { right, top } : null;
  }
  /** What stands for an aim, so wide around 0,0. */
  icon({ boat, good, who }) {
    if (boat)
      return (ctx, size) => {
        ctx.scale(size * 0.8, size * 0.8);
        boatIcon(ctx);
      };
    if (good) return (ctx, size) => picture(ctx, good, size * 1.02);
    if (who) return (ctx, size) => face(ctx, who, size * 1.1);
    return (ctx, size) => {
      ctx.translate(-size * 0.2, size * 0.36);
      flagIcon(ctx, store.self.flag, size * 0.74);
    };
  }
  #draw() {
    const { from, ground, idea, target } = this;
    const {
      eye,
      actors: { you },
    } = this.game;
    const { isle } = ground;
    const marks = [];
    const spots = this.aim?.good ? (deepest(this.found)?.spots ?? []) : [];
    if (target)
      for (const [n, { x, z }] of spots.entries())
        if (metres({ x, z }, target) > 0.5)
          marks.push({
            id: `spot ${n}`,
            x,
            z,
            stays: true,
            small: 9,
            icon: (ctx, size) => disc(ctx, 0, 0, size / 2, size / 2, '#FFD24A', INK, 1.4),
          });
    const { drawn } = this.plat;
    for (const { who, x, z } of this.people)
      if (!drawn.has(who))
        marks.push({ id: who, x, z, stays: true, small: 19, icon: (ctx, size) => face(ctx, who, size) });
    // The way home is always there, on a foreign island it is the boat.
    if (isle.home) marks.push({ id: 'home', x: isle.home.door.at.x, z: isle.home.door.at.z });
    else if (!(target ?? idea)?.boat)
      marks.push({ id: 'boat', ...SITES[isle.id].berth, icon: this.icon({ boat: true }) });
    if (target) marks.push({ id: 'aim', x: target.x, z: target.z, main: true, stays: true, icon: this.icon(target) });
    else if (idea) marks.push({ id: 'idea', x: idea.x, z: idea.z, stays: true, icon: this.icon(idea) });
    this.round.reach = isle.home ? REACH.home : REACH.abroad;
    const far = target ? metres(target, from) : 0;
    this.round.draw({
      at: from,
      heading: you.turn,
      up: eye.now.yaw + Math.PI,
      marks,
      name: target?.name ?? '',
      time: far < THERE ? 'gleich hier' : `${paces(far)} Schritte`,
    });
  }
}
