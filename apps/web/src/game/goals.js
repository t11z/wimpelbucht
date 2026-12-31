/*
 * The next idea, from what is there and what is not. Nobody has to follow it. { text, goods, at }: at says
 * where to go once the goods are there, as where.js wants it.
 */
import * as rules from '@wimpelbucht/rules/play';
import { unpack } from '../house/share.js';
import { art } from '../packs/art.js';
import { searching } from './cases.js';
import { noticeOf } from './panels.js';
import { content, homeNow, ME, store } from './store.js';
import { begun } from './tales.js';
import { toBuild } from './where.js';
import { callsOf, join, lacksIt, nameOf, signsOf, text } from './words.js';

/** Is the own house still the crate that everybody starts with? Whoever takes a roof off later wants a courtyard. */
export const roofless = (house = store.me.house) =>
  rules.isSame(rules.unpack(house), rules.unpack(content.start.house));
/** Is there enough at hand for one of the two roofs? */
export const roofReady = () => (store.reach.reed ?? 0) >= 6 || (store.reach.tile ?? 0) >= 8;
/** The crate with a roof on it, tiled with this. */
export function roofed(tiles) {
  const plan = unpack(store.me.house);
  const [yard] = plan.rooms().filter(([i, k, j]) => plan.isYard(i, k, j));
  plan.put(`y${yard.join('')}`, 0);
  plan.want('ziegel', tiles);
  return plan;
}
/** What a house costs on top of the one that stands. */
export const due = (from, to) =>
  rules.change(rules.bill(rules.unpack(from), content.building), rules.bill(rules.unpack(to), content.building));

const has = (kind, craft) => store.home.plots.some(({ use }) => use?.kind === kind && (!craft || use.craft === craft));

/** Can one get this good here, one way or another? */
const isHad = (island, good) => {
  const { sources, trades } = content.islands[island];
  const made = [...Object.values(content.crops), ...Object.values(content.crafts)].filter(({ only }) =>
    rules.suits(only, island),
  );
  return [...sources, ...trades, ...made].some(({ gives }) => gives[good]);
};
/** What the own plan is waiting for and what does not exist at home. brought: also counts what is on board. */
export function fromAbroad(brought = true) {
  const { house, drawing, hold } = store.me;
  if (!drawing) return {};
  const missing =
    rules.lacking(brought ? rules.sum(store.home.store, hold) : store.home.store, due(house, drawing).due) ?? {};
  return Object.fromEntries(Object.entries(missing).filter(([good]) => !isHad(content.start.home, good)));
}

/** Out of the bay, towards an island: where that is, as one would say it. */
const POINTS = ['Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten', 'Norden', 'Nordosten'];
const direction = ({ place: { x, z } }) => {
  const from = content.islands[content.start.home].place;
  return POINTS[(Math.round((Math.atan2(z - from.z, x - from.x) / Math.PI) * 4) + 8) % 8];
};
/** The islands that have what one is missing. For each good the first that comes to mind will do. */
const havers = (goods) => [
  ...new Set(goods.flatMap((good) => content.start.charted.find((island) => isHad(island, good)) ?? [])),
];

/** What an island is still missing, all in one. */
const wants = (island) =>
  rules.sum(
    ...rules
      .listAt(store.world.islands[island], content.islands[island])
      .orders.map((order) => ({ [order.good]: rules.missingOf(store.world.islands[island], order) }))
      .filter((one) => Object.values(one)[0] > 0),
  );

/** What a quest is about, or what has to be done for its next step. */
const called = ({ quest, next }) => ({ text: text(quest).goals?.[next.id] ?? text(quest).title, goods: next.takes });

/** On a foreign island only what goes on there counts. */
function away(id) {
  const { me } = store;
  if (!me.pennants.includes(id) && me.lived[id]?.length)
    return { text: 'Du hast hier etwas erlebt. Dein Wimpel darf jetzt an den Mast.', at: 'mast' };
  const [story] = begun(id);
  if (story) return { ...called(story), at: art.quests[story.quest.id]?.at ?? 'bell' };
  if (!store.knows(id)) return { text: signsOf(id).bell, at: 'bell' };
  // Nobody has to be told where the sun belongs who has seen it up there.
  if (rules.dawnAt(content, store.world, id) === 'now' && !store.knows(`${id}.dawn`))
    return { text: `${text(content.islands[id]).dawn.name}!`, at: 'dawn' };
  const search = searching(id);
  if (search) return search;
  // Whoever is on the way for the own house gets that done first, if there is something to pay with.
  const lacking = fromAbroad();
  const isPaid = ({ gives, takes, ...deal }) =>
    Object.keys(gives).some((good) => lacking[good]) &&
    !rules.lacking(store.reach, takes) &&
    rules.tradesLeft(store.world, store.isle, deal, store.by) > 0;
  if (store.trades.some(isPaid))
    return { text: 'Das fehlt deinem Bauplan, und hier gibt es das.', goods: fromAbroad(false), at: 'swap' };
  const wish = wished(id);
  if (wish) return wish;
  // Something has gone, and nobody has looked for it yet.
  const riddle = searching(id, { on: false });
  if (riddle) return riddle;
  const goods = wants(id);
  return Object.keys(goods).length ? { text: `Was ${lacksIt(id)} noch fehlt:`, goods, at: 'list' } : null;
}

/** The island that somebody has looked for in vain, and would again: they still lack what it takes to find it. */
export const sought = () =>
  content.start.charted.find(
    (id) => content.islands[id].needs && store.knows(`${id}.lost`) && !rules.findsIt(content, store.world, ME, id),
  );

/** What there is to be done on an island over there, for somebody who is at home. */
function across(id) {
  const { me } = store;
  const island = content.islands[id];
  if (id === sought()) return { text: text(island).needs.goal, at: 'jetty' };
  if (!me.routes.includes(id))
    return {
      text: `Im ${direction(island)} liegt ${callsOf(id).is}. Am Steg wartet dein Boot.`,
      at: 'jetty',
    };
  const [story] = begun(id);
  if (story) return { ...called(story), at: 'jetty' };
  if (me.pennants.includes(id)) return null;
  if (me.lived[id])
    return { text: `Du hast ${callsOf(id).in} etwas erlebt. Dein Wimpel darf dort jetzt wehen.`, at: 'jetty' };
  const goods = wants(id);
  return Object.keys(goods).length
    ? { text: text(island).wants ?? `Was ${callsOf(id).in} noch fehlt:`, goods, at: 'jetty' }
    : null;
}

/** Seeds that are at hand and grow in this season, as long as nothing has been sown in the own garden yet. */
const toSow = () =>
  Object.keys(store.me.garden.beds).length
    ? []
    : content.garden.plants.filter(
        ({ seed, seasons }) =>
          store.reach[seed] > 0 && seasons.includes(rules.skyOver(content, store.world, content.start.home).season),
      );
export const sowing = () => store.me.at === content.start.home && toSow().length > 0;

export function goal() {
  const { me, home } = store;
  if (me.at !== content.start.home) return away(me.at);
  if (roofless())
    return {
      text: roofReady()
        ? 'Das reicht für ein Dach. Deine Kiste wartet schon.'
        : 'Ein Dach für deine Kiste. Schilf wächst unten am Wasser.',
      goods: { reed: 6 },
      at: 'home',
    };
  const party = feastTonight();
  if (party) return party;
  if (me.drawing && !rules.isSame(rules.unpack(me.drawing), rules.unpack(me.house))) {
    const { due: missing } = due(me.house, me.drawing);
    const lacking = Object.keys(rules.lacking(store.reach, missing) ?? {});
    const far = Object.keys(fromAbroad());
    // Planks lie nowhere about. Whoever runs out of them for the first time has to know that one builds a saw.
    const good = lacking.find(toBuild);
    if (good)
      return {
        text: `Deinem Bauplan fehlen ${text(content.goods[good]).many}. Bau dir dafür ${toBuild(good).called}, auf einem freien Bauplatz.`,
        goods: toBuild(good).cost,
        at: 'plot',
      };
    if (lacking.length && lacking.every((good) => far.includes(good)))
      return {
        text: `Deinem Bauplan fehlt nur noch etwas ${join(havers(lacking).map((island) => callsOf(island).from))}.`,
        goods: fromAbroad(false),
        at: 'jetty',
      };
    if (Object.keys(missing).length) return { text: 'Das fehlt deinem Bauplan noch.', goods: missing, at: 'home' };
    return { text: 'Für deinen Bauplan ist alles da.', at: 'home' };
  }
  const [seed] = toSow();
  if (seed)
    return {
      text: 'Vor deinem Haus sind Beete frei, und im Lager liegen Zwiebeln.',
      goods: { [seed.seed]: 1 },
      at: 'bed',
    };
  if (!has('workshop', 'saw'))
    return {
      text: 'Bau dir eine Säge, auf einem freien Bauplatz. Sie macht aus einem Stück Treibholz zwei Bretter.',
      goods: content.crafts.saw.cost,
      at: 'plot',
    };
  const notice = feastToCome();
  if (notice) return notice;
  if (!me.cooked.length && rules.hasStove(me.house) && atHand() > 2)
    return { text: 'Auf deinem Herd ist Platz für einen Topf. Drei Zutaten genügen.', at: 'home' };
  if (me.cooked.length && !me.recipes.length && dishes())
    return {
      text: 'Abends sitzen viele unten am Feuer. Wer dort etwas Gekochtes hinstellt, bekommt ein Rezept.',
      at: 'supper',
    };
  // Whoever has met somebody in the wild knows where to go.
  if (me.sitters.length > 2)
    return { text: `${me.sitters.length} Gäste warten bei Okto am Südstrand auf ihr Porträt.`, at: 'person okto' };
  if (store.world.day > 1 && !me.sitters.length && !me.portraits.length)
    return {
      text: 'Okto malt am Südstrand alle, die stillhalten. Am Steg ist manchmal ein Schatten im Wasser.',
      at: 'person okto',
    };
  if (!has('field'))
    return {
      text: 'Leg dir ein Feld an, auf einem freien Bauplatz. Dort wächst Flachs, und daraus werden später Decken.',
      goods: content.start.field,
      at: 'plot',
    };
  if (!has('workshop', 'loom'))
    return {
      text: 'Bau dir einen Webstuhl, auf einem freien Bauplatz. Er macht aus Flachs Decken, und im Norden zahlt man viel dafür.',
      goods: content.crafts.loom.cost,
      at: 'plot',
    };
  for (const id of content.start.charted) {
    const idea = across(id);
    if (idea) return idea;
  }
  const waiting = Object.values(content.cast)
    .filter(({ moves }) => moves)
    .map(({ id }) => id)
    .find((who) => !home.plots.some(({ use }) => use?.who === who));
  if (waiting && home.plots.some(({ use }) => !use))
    return { text: `${nameOf(waiting)} sucht ein Haus. Am schwarzen Brett steht, was für eines.`, at: 'board' };
  if (!rules.hasStove(me.house))
    return {
      text: 'Auf einem Herd wird aus drei Zutaten ein Gericht. Er passt in jedes Zimmer.',
      goods: content.building.furniture.stove,
      at: 'home',
    };
  return [content.start.home, ...me.pennants].map(wished).find(Boolean) ?? null;
}

/** How much there is to put in a pot, and how many dishes there are to put on the table. */
const count = (ids) => ids.reduce((sum, id) => sum + (store.reach[id] ?? 0), 0);
const atHand = () => count(content.kitchen.ingredients.map(({ id }) => id));
const dishes = () => count(content.kitchen.dishes.map(({ id }) => id));

/** The feast is today, and one has not joined in yet. */
function feastTonight() {
  const now = rules.feastNow(content, store.world);
  if (now?.stage !== 'ready' || now.feast.joined.includes(store.by) || rules.nightsToFeast(content, store.world))
    return null;
  const { name } = text(now.about);
  return {
    text: rules.feastOn(content, store.world)
      ? `Unten am Strand ist ${name}. Alle sind da.`
      : `Heute Abend ist ${name} unten am Strand.`,
    at: 'feast',
  };
}
/** Something about the feast that has not been read, or everything that it still takes is at hand. */
function feastToCome() {
  const now = rules.feastNow(content, store.world);
  if (now?.stage !== 'gathering' || store.world.day < 2) return null;
  const { about, feast } = now;
  if (store.self.seen.feast !== noticeOf(now))
    return { text: 'Am schwarzen Brett hängt ein Zettel für ein Fest.', at: 'board' };
  const has = (order) =>
    Object.entries(store.reach).reduce((sum, [good, n]) => sum + (rules.countsFor(content, order, good) ? n : 0), 0);
  return about.orders.every((order) => has(order) >= rules.stillNeeded(feast, order))
    ? {
        text: `Für das ${text(about).name} hast du alles beisammen. Abgeben kannst du es am schwarzen Brett.`,
        at: 'board',
      }
    : null;
}
/** What somebody on an island would like to have near the door, and has said so. */
function wished(island) {
  const { heard = [] } = store.self.seen;
  const wish = rules.wishesOn(content, store.world, island).find(({ who }) => heard.includes(who));
  if (!wish) return null;
  const { who, what, count: many } = wish;
  const door = { gigi: 'stall', okto: 'person okto' }[who] ?? `door ${who}`;
  return {
    text: text(homeNow(who)).yard.note,
    goods: rules.sum(...Array(many).fill(rules.pieceOf(content, what)?.cost ?? {})),
    at: island === store.me.at ? door : 'jetty',
  };
}
