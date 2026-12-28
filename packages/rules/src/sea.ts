/* The boat: packing, sailing and what happens on the way. */
import type { ActionOf } from './actions.ts';
import { chance, pick, seedOf } from './chance.ts';
import { stepOf } from './jetty.ts';
import { lacking, minus, plus } from './stock.ts';
import { hear } from './talk.ts';
import { ashore, cratesOf, demand, earnStars, Refused, stow, type Turn } from './turn.ts';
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

/** Whoever knows the way may lie down and wake up at the other end. Then there is nothing to see and nobody to talk to. */
export function sail(turn: Turn, { to, crew, rest }: ActionOf<'sail'>): void {
  const { id } = ashore(turn);
  const { content, player } = turn;
  demand(to !== id && (to === content.start.home || content.start.charted.includes(to)), 'unknown');
  if (crew !== null) demand(content.cast[crew]?.sails, 'unknown');
  if (rest) demand(player.routes.includes(to), 'unknown');
  player.trips += 1;
  player.voyage = rest
    ? { to, crew, chat: null, finds: [], encounter: null }
    : { to, crew, chat: crew === null ? null : nextChat(turn, crew), ...onTheWay(turn) };
}

/** Something new if there is anything new, else what was told the longest time ago. */
function nextChat({ content, player }: Turn, crew: string): string | null {
  const told = Object.values(content.chats).filter(({ who }) => who === crew);
  const age = (id: string) => player.heard.indexOf(id);
  const next = told.toSorted((a, b) => age(a.id) - age(b.id))[0]?.id ?? null;
  if (next !== null) player.heard = [...player.heard.filter((id) => id !== next), next];
  return next;
}

/** What a voyage has in store. The lots depend on the world, the player and the voyage, never on the clock. */
function onTheWay({ content, world, by, player }: Turn): Pick<Voyage, 'finds' | 'encounter'> {
  const { sea } = content;
  const roll = chance(seedOf(world.seed, 'sea', by, player.trips));
  const left = sea.finds.map(({ id }) => id);
  const finds: string[] = [];
  while (left.length && finds.length < Math.min(sea.perTrip, sea.perDay - player.caught))
    finds.push(...left.splice(Math.floor(roll() * left.length), 1));
  const anybody = player.met ? null : { who: pick(roll, sea.encounters).id, quest: null };
  return { finds, encounter: sought(player, content.quests) ?? anybody };
}

/** Whoever a quest is waiting for turns up on the very next voyage. Nobody has to hope for luck. */
function sought(player: Player, quests: Turn['content']['quests']): Voyage['encounter'] {
  for (const [id, run] of Object.entries(player.quests)) {
    const quest = quests[id];
    for (const need of (quest && stepOf(quest, run)?.needs) ?? [])
      if ('met' in need && !run.met.includes(need.met)) return { who: need.met, quest: id };
  }
  return null;
}

function atSea({ player }: Turn): Voyage {
  demand(player.voyage, 'on-land');
  return player.voyage;
}

/** Pulls something out of the water. What does not fit into the boat is towed and waits at the next jetty. */
export function catchFind(turn: Turn, { find: id }: ActionOf<'catch'>): void {
  const voyage = atSea(turn);
  const find = turn.content.sea.finds.find((f) => f.id === id);
  demand(find && voyage.finds.includes(id), 'unknown');
  voyage.finds = voyage.finds.filter((f) => f !== id);
  turn.player.caught += 1;
  earnStars(turn, turn.by, find.stars ?? 0);
  if (!find.gives) return;
  const jetty = turn.world.islands[voyage.to]?.store;
  plus(jetty ?? {}, stow(turn, find.gives));
  turn.news.push({ what: 'got', goods: find.gives, where: 'hold' });
}

export function meet(turn: Turn, { answers }: ActionOf<'meet'>): void {
  const voyage = atSea(turn);
  const { content, player } = turn;
  demand(voyage.encounter, 'unknown');
  const { who, quest: id } = voyage.encounter;
  const encounter = content.sea.encounters.find((e) => e.id === who);
  demand(encounter, 'unknown');
  const quest = id === null ? undefined : content.quests[id];
  const run = id === null ? undefined : player.quests[id];
  const need = quest && stepOf(quest, run)?.needs.find((n) => 'met' in n && n.met === who);
  const talk = need && 'met' in need ? quest.talks[need.talk] : encounter.talk;
  const heard = hear(talk ?? {}, answers, run?.notes);
  demand(heard, 'unknown');
  voyage.encounter = null;
  player.met = true;
  if (run) {
    run.met.push(who);
    run.notes = [...new Set([...run.notes, ...heard.notes])];
  }
  earnStars(turn, turn.by, encounter.stars);
}

export function land(turn: Turn): void {
  const { to, crew } = atSea(turn);
  const { player } = turn;
  Object.assign(player, { at: to, crew, voyage: null });
  if (!player.routes.includes(to)) player.routes.push(to);
}
