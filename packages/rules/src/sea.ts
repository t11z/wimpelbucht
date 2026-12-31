/* The boat: packing, sailing and what happens on the way. */
import type { ActionOf } from './actions.ts';
import type { Catalogue } from './catalogue.ts';
import { chance, pick, seedOf } from './chance.ts';
import { stepOf } from './jetty.ts';
import { enact } from './law.ts';
import { whereabouts } from './people.ts';
import type { Talk } from './schemas.ts';
import { isEmpty, lacking, minus, plus } from './stock.ts';
import { freshest, hear } from './talk.ts';
import { ashore, cratesOf, demand, earnStars, Refused, stow, type Turn, told } from './turn.ts';
import type { Player, Voyage, World } from './world.ts';

/* ------------------------------------------------------------------ in the same boat */

/** In whose boat somebody sits, or null. */
export const hostOf = ({ players }: World, who: string): string | null =>
  Object.keys(players).find((id) => players[id]?.guests.includes(who)) ?? null;

/** Everybody who travels with somebody: first whoever is at the helm, then the others as they got in. */
export function partyOf(world: World, who: string): [id: string, player: Player][] {
  const host = hostOf(world, who) ?? who;
  return [host, ...(world.players[host]?.guests ?? [])].flatMap((id): [string, Player][] => {
    const player = world.players[id];
    return player ? [[id, player]] : [];
  });
}

/** Whoever sits in somebody else's boat gets out of it. */
export function stepOut({ players }: World, who: string): void {
  for (const player of Object.values(players)) player.guests = player.guests.filter((id) => id !== who);
}

/**
 * Gets into the boat of somebody else, or out of it again. There is always room, because the own boat comes along in
 * tow: whoever finds no seat in the first boat sits in the next one. At sea one climbs out into the own boat and lets go
 * of the rope. So nobody ever sits there and waits for a captain who has gone to bed.
 */
export function board(turn: Turn, { boat }: ActionOf<'board'>): void {
  const { world, by, player } = turn;
  if (boat === null) {
    demand(hostOf(world, by), 'over');
    stepOut(world, by);
    if (player.voyage) Object.assign(player.voyage, drawn(turn));
    return;
  }
  const { id } = ashore(turn);
  const [[host, { at, voyage }] = [null, player]] = partyOf(world, boat);
  demand(host && host !== by, 'unknown');
  demand(at === id && !voyage, 'away');
  stepOut(world, by);
  // Whoever has guests of their own brings them along.
  world.players[host]?.guests.push(by, ...player.guests);
  player.guests = [];
}

/* ------------------------------------------------------------------ the voyage */

export function load(turn: Turn, { goods }: ActionOf<'load'>): void {
  const { store } = ashore(turn).island;
  const { hold, crates } = turn.player;
  const missing = lacking(store, goods);
  if (missing) throw new Refused('missing', missing);
  minus(store, goods);
  plus(hold, goods);
  demand(cratesOf(hold, turn.content.goods) <= crates, 'no-room');
}

export function unload(turn: Turn, { goods }: ActionOf<'unload'>): void {
  const { store } = ashore(turn).island;
  const missing = lacking(turn.player.hold, goods);
  if (missing) throw new Refused('missing', missing);
  minus(turn.player.hold, goods);
  plus(store, goods);
}

/** Casts off. The sea is open, and where one lands is decided on the way. */
export function sail(turn: Turn, { crew }: ActionOf<'sail'>): void {
  const { id } = ashore(turn);
  const { content, player } = turn;
  if (crew !== null) {
    demand(content.cast[crew]?.sails, 'unknown');
    const where = whereabouts(content, turn.world, crew);
    demand(where?.island === id && where.place !== 'away', 'away');
    // Nobody sits in two boats. Whoever came with somebody else goes with the one who asks them now.
    for (const other of Object.values(turn.world.players)) if (other.crew === crew) other.crew = null;
  }
  const { finds, encounter } = drawn(turn);
  for (const [other, guest] of partyOf(turn.world, turn.by).slice(1)) {
    // Whoever came here with them goes back with them as well.
    const along = guest.crew !== null && whereabouts(content, turn.world, guest.crew)?.place === 'along';
    guest.trips += 1;
    guest.voyage = { crew: along ? guest.crew : null, chat: null, finds: [], encounter, met: [], tow: {} };
    if (!turn.world.today.includes(other)) turn.world.today.push(other);
  }
  player.trips += 1;
  player.voyage = {
    crew,
    chat: freshest(player.heard, storiesOf(content, crew)) ?? null,
    finds,
    encounter,
    met: [],
    tow: {},
  };
}

const storiesOf = ({ chats }: Catalogue, crew: string | null): string[] =>
  Object.values(chats).flatMap(({ id, who }) => (who === crew ? [id] : []));

/** What a voyage has in store. The lots depend on the world, the player and the voyage, never on the clock. */
function drawn({ content, world, by, player }: Turn): Pick<Voyage, 'finds' | 'encounter'> {
  const { finds, perDay, encounters } = content.sea;
  const roll = chance(seedOf(world.seed, 'sea', by, player.trips));
  const party = partyOf(world, by).map(([, one]) => one);
  const caught = Math.min(...party.map((one) => one.caught));
  const left = finds.map(({ id }) => id);
  const adrift: string[] = [];
  while (left.length && adrift.length < perDay - caught)
    adrift.push(...left.splice(Math.floor(roll() * left.length), 1));
  const roaming = encounters.flatMap(({ id, place }) => (place ? [] : [id]));
  const anybody = party.every(({ met }) => met) || !roaming.length ? null : pick(roll, roaming);
  // Whoever a quest is waiting for turns up on the very next voyage. Nobody has to hope for luck.
  const sought = roaming.find((who) => party.some((one) => questFor(content, one, who)));
  return { finds: adrift, encounter: sought ?? anybody };
}

/** The quest that is waiting for a meeting at sea, and the talk it has for it. */
function questFor({ quests }: Catalogue, player: Player, who: string): { quest: string; talk: string } | undefined {
  for (const [id, run] of Object.entries(player.quests)) {
    const quest = quests[id];
    for (const need of (quest && stepOf(quest, run)?.needs) ?? [])
      if ('met' in need && need.met === who && !run.met.includes(who)) return { quest: id, talk: need.talk };
  }
  return undefined;
}

/** What somebody at sea would tell a player next. It comes from a quest if one is waiting for them. */
export function seaTalk(
  content: Catalogue,
  player: Player,
  who: string,
): { quest: string | null; id: string; talk: Talk } | undefined {
  const sent = questFor(content, player, who);
  const talks = (sent ? content.quests[sent.quest] : content.sea.encounters.find(({ id }) => id === who))?.talks ?? {};
  const id =
    sent?.talk ??
    freshest(
      player.heard,
      Object.keys(talks).map((talk) => `${who}.${talk}`),
    )?.slice(who.length + 1);
  const talk = id === undefined ? undefined : talks[id];
  return id === undefined || !talk ? undefined : { quest: sent?.quest ?? null, id, talk };
}

function atSea({ player }: Turn): Voyage {
  demand(player.voyage, 'on-land');
  return player.voyage;
}

/** The passenger has told a story to its end. After that only new ones follow. */
export function listen(turn: Turn): void {
  const voyage = atSea(turn);
  const { player } = turn;
  demand(voyage.chat, 'over');
  told(player, voyage.chat);
  voyage.chat = storiesOf(turn.content, voyage.crew).find((id) => !player.heard.includes(id)) ?? null;
}

/**
 * Pulls something out of the water. What does not fit into the boat is towed to the next jetty. Whoever is on board has
 * found it as well, as if they had been out on their own, up to so many a day for each of them.
 */
export function catchFind(turn: Turn, { find: id }: ActionOf<'catch'>): void {
  atSea(turn);
  const { finds, perDay } = turn.content.sea;
  const party = partyOf(turn.world, turn.by);
  const afloat = party[0]?.[1].voyage;
  const find = finds.find((f) => f.id === id);
  demand(afloat && find && afloat.finds.includes(id), 'unknown');
  afloat.finds = afloat.finds.filter((f) => f !== id);
  for (const [who, player] of party) {
    if (player.caught >= perDay) continue;
    player.caught += 1;
    earnStars(turn, who, find.stars ?? 0);
    if (find.gives && player.voyage) stow(turn, who, find.gives, player.voyage.tow, 'tow');
  }
}

export function meet(turn: Turn, { who, answers }: ActionOf<'meet'>): void {
  const voyage = atSea(turn);
  const { content, player } = turn;
  const encounter = content.sea.encounters.find(({ id }) => id === who);
  demand(encounter && (encounter.place || voyage.encounter === who), 'unknown');
  demand(!voyage.met.includes(who), 'enough');
  const next = seaTalk(content, player, who);
  const run = next?.quest ? player.quests[next.quest] : undefined;
  const heard = next && hear(next.talk, answers, run?.notes);
  demand(heard, 'unknown');
  voyage.met.push(who);
  if (!encounter.place) player.met = true;
  if (run) {
    run.met.push(who);
    run.notes = [...new Set([...run.notes, ...heard.notes])];
  }
  const key = `${next.quest ?? who}.${next.id}`;
  if (!player.heard.includes(key)) earnStars(turn, turn.by, encounter.stars);
  told(player, key);
}

/** Something that is worth stars the first time. The picture sees when it has happened. */
export function achieve(turn: Turn, { feat }: ActionOf<'achieve'>): void {
  atSea(turn);
  demand(!turn.player.feats.includes(feat), 'over');
  turn.player.feats.push(feat);
  earnStars(turn, turn.by, turn.content.sea.feats[feat].stars);
}

/**
 * Whether somebody can steer a boat to an island: some of them only show themselves to whoever has the gear for it. It is
 * enough if it hangs on one of the boats that travel together, whichever that is.
 */
export function findsIt(content: Catalogue, world: World, who: string, at: string): boolean {
  const needs = content.islands[at]?.needs;
  return !needs || partyOf(world, who).some(([, { owned }]) => owned.includes(needs.gear));
}

/** Makes fast at a jetty, with everybody who is on board. Whatever was towed is left there. */
export function land(turn: Turn, { at }: ActionOf<'land'>): void {
  atSea(turn);
  const { world, by, news } = turn;
  const { home, charted } = turn.content.start;
  const island = world.islands[at];
  demand(island && (at === home || charted.includes(at)), 'unknown');
  demand(!hostOf(world, by), 'steered');
  // Whoever has just cast off there knows where it is, and may turn round.
  demand(at === turn.player.at || findsIt(turn.content, world, by, at), 'gear');
  const party = partyOf(world, by);
  turn.hands = party.filter(([, { present }]) => present).length;
  for (const [who, player] of party) {
    const { crew, tow } = player.voyage ?? { crew: null, tow: {} };
    Object.assign(player, { at, crew, voyage: null, guests: [] });
    if (!player.routes.includes(at)) player.routes.push(at);
    if (isEmpty(tow)) continue;
    plus(island.store, tow);
    news.push({ what: 'got', goods: tow, where: 'jetty', ...(who === by ? {} : { who }) });
  }
  enact(turn, at);
}
