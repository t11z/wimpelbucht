/* The boat: packing, sailing and what happens on the way. */
import type { ActionOf } from './actions.ts';
import type { Catalogue } from './catalogue.ts';
import { chance, pick, seedOf } from './chance.ts';
import { stepOf } from './jetty.ts';
import { whereabouts } from './people.ts';
import type { Talk } from './schemas.ts';
import { isEmpty, lacking, minus, plus } from './stock.ts';
import { freshest, hear } from './talk.ts';
import { ashore, cratesOf, demand, earnStars, Refused, stow, type Turn, told } from './turn.ts';
import type { Player, Voyage } from './world.ts';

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
  }
  player.trips += 1;
  player.voyage = {
    crew,
    chat: freshest(player.heard, storiesOf(content, crew)) ?? null,
    ...drawn(turn),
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
  const left = finds.map(({ id }) => id);
  const adrift: string[] = [];
  while (left.length && adrift.length < perDay - player.caught)
    adrift.push(...left.splice(Math.floor(roll() * left.length), 1));
  const roaming = encounters.flatMap(({ id, place }) => (place ? [] : [id]));
  const anybody = player.met || !roaming.length ? null : pick(roll, roaming);
  // Whoever a quest is waiting for turns up on the very next voyage. Nobody has to hope for luck.
  const sought = roaming.find((who) => questFor(content, player, who));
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

/** Pulls something out of the water. What does not fit into the boat is towed to the next jetty. */
export function catchFind(turn: Turn, { find: id }: ActionOf<'catch'>): void {
  const voyage = atSea(turn);
  const find = turn.content.sea.finds.find((f) => f.id === id);
  demand(find && voyage.finds.includes(id), 'unknown');
  voyage.finds = voyage.finds.filter((f) => f !== id);
  turn.player.caught += 1;
  earnStars(turn, turn.by, find.stars ?? 0);
  if (find.gives) stow(turn, find.gives, voyage.tow, 'tow');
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

/** Makes fast at a jetty. Whatever was towed is left there. */
export function land(turn: Turn, { at }: ActionOf<'land'>): void {
  const { crew, tow } = atSea(turn);
  const { player, news } = turn;
  const { home, charted } = turn.content.start;
  const island = turn.world.islands[at];
  demand(island && (at === home || charted.includes(at)), 'unknown');
  Object.assign(player, { at, crew, voyage: null });
  if (!player.routes.includes(at)) player.routes.push(at);
  if (isEmpty(tow)) return;
  plus(island.store, tow);
  news.push({ what: 'got', goods: tow, where: 'jetty' });
}
