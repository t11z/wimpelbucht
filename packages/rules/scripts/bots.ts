/*
 * Players made of a few sentences each. They play thousands of days in a minute and show what a
 * change of the numbers does before a child finds out.
 */
import {
  type Action,
  amount,
  apply,
  bedsOf,
  bill,
  blooms,
  type Catalogue,
  change,
  countsFor,
  FEATS,
  feastNow,
  flowersOf,
  goesLeft,
  guestsOn,
  hauntOf,
  homeTalk,
  isEmpty,
  isMet,
  isThere,
  isWorkedOff,
  lacking,
  listAt,
  longest,
  missingOf,
  newRun,
  newWorld,
  nextOf,
  type Player,
  pack,
  pick,
  placeOf,
  plus,
  type Stock,
  seaTalk,
  stepOf,
  type Talk,
  towards,
  unpack,
  type World,
  why,
} from '../src/index.ts';

/** Seconds a person needs, walking there included. Estimates, until somebody plays with a watch. */
// biome-ignore format: one table
const SECONDS: Partial<Record<Action['do'], number>> = {
  gather: 3, water: 3, feed: 3, harvest: 3, sow: 4, dig: 8, install: 10, settle: 60, clear: 8, make: 5, load: 6, unload: 4,
  sail: 100, land: 20, catch: 4, meet: 30, trade: 6, deliver: 8, build: 45, invite: 20, hoist: 20, buy: 10, sleep: 6,
  greet: 12, give: 6,
  plant: 4, sprinkle: 8, pluck: 2, shift: 4, tint: 4, uproot: 4, show: 6, portray: 15,
};
/** Meeting somebody takes longer or shorter, by the way it is done. */
const SECONDS_TO_MEET = { lure: 14, still: 10, knock: 8 };
const SECONDS_PER_BUBBLE = 4;

export class Game {
  readonly content: Catalogue;
  readonly by: string;
  world: World;
  seconds = 0;
  /** What was gained and spent over all days. */
  readonly got: Stock = {};
  readonly paid: Stock = {};
  /** The hour at which every day ended. */
  readonly evenings: number[] = [];

  constructor(content: Catalogue, by = 'mia', world: World = newWorld(content, 1)) {
    this.content = content;
    this.by = by;
    this.world = world;
    if (!world.players[by]) this.must({ do: 'come' });
  }

  get me(): Player {
    const me = this.world.players[this.by];
    if (!me) throw new Error('Nobody there.');
    return me;
  }
  get island() {
    const island = this.world.islands[this.me.at];
    const about = this.content.islands[this.me.at];
    if (!island || !about) throw new Error('No island there.');
    return { island, about };
  }
  get isHome(): boolean {
    return this.me.at === this.content.start.home;
  }
  /** Everything at hand. */
  get have(): Stock {
    return plus({ ...this.island.island.store }, this.me.hold);
  }

  try(action: Action): boolean {
    const outcome = apply(this.content, this.world, this.by, action);
    if (!outcome.ok) return false;
    if (action.do === 'sleep') this.evenings.push(this.world.time / 60);
    this.world = outcome.world;
    this.seconds += SECONDS[action.do] ?? 0;
    if (action.do === 'coax') this.seconds += SECONDS_TO_MEET[hauntOf(this.content, action.haunt)?.way ?? 'lure'];
    for (const news of outcome.news) {
      if (news.what === 'got' || news.what === 'gift') plus(this.got, news.goods);
      if (news.what === 'paid') plus(this.paid, news.goods);
    }
    return true;
  }
  must(action: Action): void {
    const reason = why(this.content, this.world, this.by, action);
    if (reason) throw new Error(`Day ${this.world.day}: ${JSON.stringify(action)} is refused: ${reason}`);
    this.try(action);
  }

  read(talk: Talk | undefined): void {
    if (talk) this.seconds += longest(talk) * SECONDS_PER_BUBBLE;
  }

  /* -------------------------------------------------------------- chores */

  gatherAll(): void {
    for (const source of this.island.about.sources)
      for (let spot = 0; spot < source.spots; spot += 1)
        if (isThere(this.content, this.world, this.me.at, source, spot))
          this.must({ do: 'gather', source: source.id, spot });
  }

  /** Everybody who is about right now. */
  meetAll(): void {
    for (const { haunt, spot } of guestsOn(this.content, this.world, this.me, this.me.at))
      this.try({ do: 'coax', haunt, spot });
  }

  /** Harvests, waters and feeds everything on the island. */
  tend(): void {
    this.island.island.plots.forEach((_, plot) => {
      this.try({ do: 'harvest', plot });
      this.try({ do: 'feed', plot });
      this.try({ do: 'water', plot });
    });
  }

  plotsWith(craft: string): number[] {
    return this.island.island.plots.flatMap(({ use }, n) =>
      use?.kind === 'workshop' && use.craft === craft ? [n] : [],
    );
  }
  fields(): number[] {
    return this.island.island.plots.flatMap(({ use }, n) => (use?.kind === 'field' ? [n] : []));
  }
  freePlot(): number {
    return this.island.island.plots.findIndex(({ use }) => !use);
  }

  /** Uses a workshop until there is enough of what it makes, or nothing left to make it from. */
  make(craft: string, enough = Number.POSITIVE_INFINITY): void {
    const about = this.content.crafts[craft];
    if (!about) return;
    const [good = '', each = 1] = Object.entries(about.gives)[0] ?? [];
    for (const plot of this.plotsWith(craft)) {
      const { use } = this.island.island.plots[plot] ?? {};
      if (use?.kind !== 'workshop') continue;
      const possible = Math.min(...Object.entries(about.takes).map(([id, n]) => Math.floor(amount(this.have, id) / n)));
      const wanted = Math.ceil((enough - amount(this.have, good)) / each);
      const goes = Math.min(goesLeft(this.island.island, use, this.content), possible, wanted);
      if (goes > 0) this.must({ do: 'make', plot, times: goes });
    }
  }

  /** Puts something on a free plot as soon as it can be paid. Without a free plot the last field has to go. */
  install(craft: string): boolean {
    if (this.plotsWith(craft).length) return true;
    const last = this.fields().at(-1);
    if (this.freePlot() < 0 && last !== undefined) this.must({ do: 'clear', plot: last });
    return this.try({ do: 'install', plot: this.freePlot(), craft });
  }
  dig(count: number, crop: string): void {
    while (this.fields().length < count) {
      const plot = this.freePlot();
      if (plot < 0 || !this.try({ do: 'dig', plot })) break;
    }
    for (const plot of this.fields()) this.try({ do: 'sow', plot, crop });
  }

  /* -------------------------------------------------------------- the sea */

  /** Packs what is wanted as far as it is there and fits, the most important first. */
  pack(wanted: readonly (readonly [good: string, count: number])[]): void {
    for (const [good, count] of wanted)
      for (let n = Math.min(count, amount(this.island.island.store, good)); n > 0; n -= 1)
        if (this.try({ do: 'load', goods: { [good]: n } })) break;
  }
  unload(): void {
    if (!isEmpty(this.me.hold)) this.must({ do: 'unload', goods: this.me.hold });
  }

  sail(to: string, crew = 'bolle'): void {
    const comes = this.try({ do: 'sail', crew });
    if (!comes) this.must({ do: 'sail', crew: null });
    if (comes) this.must({ do: 'listen' });
    for (const find of this.me.voyage?.finds ?? []) this.must({ do: 'catch', find });
    for (const { id, place } of this.content.sea.encounters)
      if (id === this.me.voyage?.encounter || (place && this.hasNews(id))) this.must(this.meeting(id));
    this.must({ do: 'land', at: to });
  }
  /** Is it worth to sail past somebody who is always there? */
  hasNews(who: string): boolean {
    const next = seaTalk(this.content, this.me, who);
    return Boolean(next && (next.quest || !this.me.heard.includes(`${who}.${next.id}`)));
  }
  meeting(who: string): Action {
    const next = seaTalk(this.content, this.me, who);
    return { do: 'meet', who, answers: answersFor(next?.talk ?? {}, this.me.quests[next?.quest ?? '']?.notes) };
  }

  /* -------------------------------------------------------------- the others */

  /** Says hello to somebody, wherever they are. */
  greeting(who: string): Action {
    const next = homeTalk(this.content, this.world, this.me, who);
    return { do: 'greet', who, answers: answersFor(next?.talk ?? {}, this.news) };
  }
  get news(): string[] {
    return Object.values(this.world.islands).flatMap(({ traces }) => traces);
  }

  stepIn(quest: string) {
    const about = this.content.quests[quest];
    return about && stepOf(about, this.me.quests[quest]);
  }
  /** Is everything but the goods there for the next step of a quest? */
  isReady(quest: string): boolean {
    const run = this.me.quests[quest] ?? newRun(this.world.day);
    return this.stepIn(quest)?.needs.every((need) => isMet(need, this.me, run, this.world.day)) ?? false;
  }
  advance(quest: string): boolean {
    const step = this.stepIn(quest);
    const talk = step && this.content.quests[quest]?.talks[step.talk];
    if (!talk) return false;
    const known = [...(this.me.quests[quest]?.notes ?? []), ...this.island.island.traces];
    const done = this.try({ do: 'step', quest, answers: answersFor(talk, known) });
    if (done) this.read(talk);
    return done;
  }

  /** What is still missing for the list at a jetty. */
  wantedAt(where: string): [good: string, count: number][] {
    const [island, about] = [this.world.islands[where], this.content.islands[where]];
    const list = island && about && listAt(island, about);
    if (!list) return [];
    return list.orders
      .map((order): [string, number] => [order.good, missingOf(island, order)])
      .filter(([, n]) => n > 0);
  }
  deliverAll(): void {
    const { island, about } = this.island;
    for (const order of listAt(island, about)?.orders ?? []) {
      const count = Math.min(missingOf(this.island.island, order), amount(this.have, order.good));
      if (count > 0) this.must({ do: 'deliver', order: order.id, count });
    }
  }
  get isListDone(): boolean {
    const { island, about } = this.island;
    const list = listAt(island, about);
    return Boolean(list && isWorkedOff(island, list));
  }

  /* -------------------------------------------------------------- the house */

  priceOf(house: string): { due: Stock; back: Stock } {
    const [now, then] = [unpack(this.me.house), unpack(house)];
    if (!now || !then) throw new Error('No house.');
    return change(bill(now, this.content.building), bill(then, this.content.building));
  }
  /** What is missing for a house, or null if it can be built. */
  missingFor(house: string): Stock | null {
    return lacking(this.have, this.priceOf(house).due);
  }
}

/** Answers that lead through a talk without breaking it off, always the first that does. */
export function answersFor(talk: Talk, known: readonly string[] = []): number[] {
  const from = (at: string | undefined, notes: readonly string[]): number[] | null => {
    if (at === undefined) return [];
    const node = talk[at];
    if (!node || node.stop) return null;
    const all = node.note ? [...notes, node.note] : notes;
    if (node.ask) {
      for (const [n, to] of node.ask.entries()) {
        const rest = from(to, all);
        if (rest) return [n, ...rest];
      }
      return null;
    }
    const noted = Object.entries(node.noted ?? {}).find(([note]) => all.includes(note))?.[1];
    return nextOf(node).length ? from(noted ?? node.go, all) : [];
  };
  return from('begin', known) ?? [];
}

/** Any action that makes sense where somebody stands, for players who just press everything. */
export function whim(game: Game, roll: () => number, houses: readonly string[]): Action {
  const { content, me } = game;
  const { about, island } = game.island;
  if (me.voyage) {
    const { finds } = me.voyage;
    if (finds.length && roll() < 0.6) return { do: 'catch', find: pick(roll, finds) };
    if (roll() < 0.4) return game.meeting(pick(roll, content.sea.encounters).id);
    if (roll() < 0.3) return roll() < 0.1 ? { do: 'achieve', feat: pick(roll, FEATS) } : { do: 'listen' };
    return { do: 'land', at: pick(roll, [content.start.home, ...content.start.charted]) };
  }
  const plot = Math.floor(roll() * (island.plots.length + 1));
  const bed = () => Math.floor(roll() * (bedsOf(content, me) + 1));
  // A flower of the one colour that can be changed is rare. Whoever has one in bloom finds it.
  const ripe = Object.entries(me.garden.beds).find(
    ([, one]) => one.colour === content.garden.tint.of && blooms(content, one),
  );
  const some = (stock: Stock): Stock => {
    const goods = Object.entries(stock);
    if (!goods.length) return {};
    const [good, count] = pick(roll, goods);
    return { [good]: 1 + Math.floor(roll() * count) };
  };
  const ingredient = () => pick(roll, content.kitchen.ingredients).id;
  const source = about.sources.length ? pick(roll, about.sources) : undefined;
  const orders = listAt(island, about)?.orders ?? [];
  const movers = Object.values(content.cast).flatMap(({ id, moves }) => (moves ? [id] : []));
  const deliver = (): Action => {
    const order = orders.length ? pick(roll, orders) : undefined;
    return { do: 'deliver', order: order?.id ?? '-', count: 1 + Math.floor(roll() * 4) };
  };
  const step = (): Action => {
    const quest = pick(roll, Object.keys(content.quests));
    const step = game.stepIn(quest);
    const talk = step && content.quests[quest]?.talks[step.talk];
    const known = [...(me.quests[quest]?.notes ?? []), ...island.traces];
    return { do: 'step', quest, answers: answersFor(talk ?? {}, known) };
  };
  // Out of doors most of what one points at is water or somebody's house, so everybody gets some help.
  const { map } = about;
  const spot = (): [number, number] => {
    const at: [number, number] = [map?.x ?? 0, map?.z ?? 0];
    for (let n = 0; map && n < 9; n += 1) {
      const row = Math.floor(roll() * map.rows.length);
      const column = Math.floor(roll() * (map.rows[row]?.length ?? 1));
      [at[0], at[1]] = [map.x + column, map.z + row];
      if (map.rows[row]?.[column] !== '#') break;
    }
    return at;
  };
  const put = (): Action => {
    const piece = pick(roll, content.outdoors.pieces);
    const [x, z] = spot();
    const flower = piece.flower ? pick(roll, flowersOf(content)).good : null;
    return { do: 'put', what: piece.id, x, z, turn: Math.floor(roll() * 4), tone: null, flower };
  };
  const paths = (): Action => {
    const [x, z] = roll() < 0.4 ? placeOf(pick(roll, [...Object.keys(island.outdoors.paving), '0,0'])) : spot();
    const metres = Array.from({ length: 1 + Math.floor(roll() * 5) }, (_, n): [number, number] => [x + n, z]);
    return roll() < 0.3 ? { do: 'bare', metres } : { do: 'pave', what: pick(roll, content.outdoors.paving).id, metres };
  };
  const rearrange = (): Action => {
    const [x, z] = placeOf(pick(roll, [...Object.keys(island.outdoors.pieces), '0,0']));
    if (roll() < 0.4) return { do: 'lift', x, z };
    const to: [number, number] = [x + Math.floor(roll() * 3) - 1, z + Math.floor(roll() * 3) - 1];
    return { do: 'adjust', x, z, to, turn: Math.floor(roll() * 4), tone: null };
  };
  const prepare = (): Action => {
    const orders = feastNow(content, game.world)?.about.orders;
    const order = orders && pick(roll, orders);
    const good = Object.keys(island.store).find((one) => order && countsFor(content, order, one));
    return { do: 'prepare', order: order?.id ?? '-', good: good ?? '-', count: 1 };
  };
  const wishes: (() => Action)[] = [
    // Abroad there is less to do, and most of it at the jetty.
    ...(game.isHome ? [] : [deliver, deliver, deliver, deliver, step]),
    () => ({ do: 'gather', source: source?.id ?? '-', spot: Math.floor(roll() * (source?.spots ?? 1)) }),
    () => ({ do: 'gather', source: source?.id ?? '-', spot: Math.floor(roll() * (source?.spots ?? 1)) }),
    () => ({ do: 'gather', source: source?.id ?? '-', spot: Math.floor(roll() * (source?.spots ?? 1)) }),
    () => ({ do: 'dig', plot }),
    () => ({ do: 'install', plot, craft: pick(roll, Object.keys(content.crafts)) }),
    () => ({ do: 'settle', plot, house: pick(roll, houses) }),
    () => ({ do: 'invite', plot, who: pick(roll, movers) }),
    () => (roll() < 0.2 ? { do: 'clear', plot } : { do: 'water', plot }),
    () => ({ do: 'sow', plot, crop: pick(roll, Object.keys(content.crops)) }),
    () => ({ do: 'water', plot }),
    () => ({ do: 'feed', plot }),
    () => ({ do: 'harvest', plot }),
    () => ({ do: 'make', plot, times: 1 + Math.floor(roll() * 4) }),
    () => ({ do: 'make', plot, times: 1 }),
    () => ({ do: 'draw', house: roll() < 0.5 ? null : pick(roll, houses) }),
    () => ({ do: 'build', house: pick(roll, houses) }),
    () => ({ do: 'buy', ware: pick(roll, Object.keys(content.shop)) }),
    () => ({ do: 'trade', trade: about.trades.length ? pick(roll, about.trades).id : '-', times: 1 }),
    deliver,
    step,
    () => ({ do: 'hoist' }),
    () => ({ do: 'load', goods: some(island.store) }),
    () => ({ do: 'unload', goods: some(me.hold) }),
    () => ({ do: 'sail', crew: roll() < 0.3 ? null : pick(roll, Object.keys(content.cast)) }),
    () => game.greeting(pick(roll, Object.keys(content.homes))),
    () => ({ do: 'give', who: pick(roll, Object.keys(content.homes)), good: pick(roll, Object.keys(content.goods)) }),
    () => ({ do: 'plant', bed: bed(), seed: pick(roll, content.garden.plants).seed }),
    () => ({ do: 'plant', bed: bed(), seed: pick(roll, content.garden.plants).seed }),
    () => ({ do: 'sprinkle' }),
    () => ({ do: 'pluck', bed: bed() }),
    () => ({ do: 'pluck', bed: bed() }),
    () => (roll() < 0.2 ? { do: 'uproot', bed: bed() } : { do: 'shift', bed: bed(), to: bed() }),
    () => ({ do: 'tint', bed: Number(ripe?.[0] ?? bed()) }),
    () => ({ do: 'show', good: pick(roll, flowersOf(content)).good }),
    () => ({ do: 'coax', haunt: pick(roll, Object.keys(about.haunts)), spot: Math.floor(roll() * 2) }),
    () => ({ do: 'coax', haunt: pick(roll, Object.keys(about.haunts)), spot: Math.floor(roll() * 2) }),
    () => ({ do: 'portray' }),
    () => ({ do: 'cook', of: [ingredient(), ingredient(), ingredient()] }),
    () => ({ do: 'cook', of: [ingredient(), ingredient(), ingredient()] }),
    () => ({ do: 'serve', good: pick(roll, content.kitchen.dishes).id }),
    prepare,
    prepare,
    () => ({ do: 'celebrate' }),
    put,
    put,
    paths,
    rearrange,
    () => ({ do: roll() < 0.3 ? 'sleep' : 'hoist' }),
    () => ({ do: 'rest', until: roll() < 0.5 ? 'evening' : 'night' }),
  ];
  return pick(roll, wishes)();
}

/* ------------------------------------------------------------------ whole days */

const ABROAD = 'norway';
const QUEST = 'aunt';

/** Mornings are the same for everybody: look after the fields, walk along the beach, set up shop. */
function morning(game: Game, fields: number): void {
  game.tend();
  game.gatherAll();
  game.install('saw');
  if (!game.plotsWith('loom').length) game.make('saw', 8);
  game.install('loom');
  game.dig(fields, 'flax');
  game.tend();
  game.make('loom');
}

function abroad(game: Game, wanted: readonly (readonly [string, number])[], errand: () => void): void {
  game.pack(wanted);
  game.sail(ABROAD);
  if (game.me.trips === 1) game.read(game.content.islands[ABROAD]?.talks?.hello);
  game.gatherAll();
  errand();
  if (game.try({ do: 'hoist' })) game.read(game.content.islands[ABROAD]?.talks?.hoisted);
  game.sail(game.content.start.home);
  game.unload();
}

/** Somebody who only wants to fill the gallery. "late" is how long they stay up, "abroad" how often they sail. */
export function collector(game: Game, late: 'day' | 'evening' | 'night', often: number): void {
  const { home } = game.content.start;
  if (often && game.world.day % often === 0) {
    game.sail(ABROAD);
    game.meetAll();
    game.sail(home);
  }
  game.meetAll();
  for (const until of late === 'day'
    ? []
    : late === 'evening'
      ? (['evening'] as const)
      : (['evening', 'night'] as const))
    if (game.try({ do: 'rest', until })) game.meetAll();
  game.try({ do: 'portray' });
  game.must({ do: 'sleep' });
}

/** Drops in on everybody who is about, with a present if there is one that they would love. */
export function rounds(game: Game): void {
  game.gatherAll();
  // Whatever grows this season goes into the oven first.
  for (const { id } of game.island.about.trades)
    while (id !== 'oven' && game.try({ do: 'trade', trade: id, times: 1 }));
  for (const { id, loves } of Object.values(game.content.homes)) {
    const next = homeTalk(game.content, game.world, game.me, id);
    if (!game.try(game.greeting(id))) continue;
    game.read(next?.talk);
    const good = loves.find((one) => amount(game.have, one) && !game.me.presents[id]?.includes(one));
    if (good) game.must({ do: 'give', who: id, good });
  }
}

/** Works off the list and leaves the quest alone. */
export function lister(game: Game, fields: number): void {
  morning(game, fields);
  const wanted = game.wantedAt(ABROAD);
  game.make(
    'saw',
    wanted.reduce((n, [good, count]) => (good === 'plank' ? n + count : n), 0),
  );
  if (game.world.day === 1 || wanted.some(([good, count]) => amount(game.have, good) >= Math.min(count, 3)))
    abroad(game, wanted, () => game.deliverAll());
  game.must({ do: 'sleep' });
}

/** Follows the quest and leaves the list alone. */
export function quester(game: Game, fields: number): void {
  morning(game, fields);
  const takes = game.stepIn(QUEST)?.takes ?? {};
  game.make('saw', takes.plank ?? 8);
  if (Object.entries(takes).every(([good, count]) => amount(game.have, good) >= count))
    abroad(game, Object.entries(takes), () => {
      while (game.isReady(QUEST) && game.advance(QUEST));
    });
  game.must({ do: 'sleep' });
}

/** Has a house on the drawing table and builds along the way to it. */
export function builder(game: Game, fields: number, house: string): void {
  morning(game, fields);
  const plan = unpack(house);
  const next = () => {
    const step = plan && towards(unpack(game.me.house) ?? plan, plan);
    return step ? pack(step) : null;
  };
  let step = next();
  const lack = (good: string) =>
    step ? Math.max(0, amount(game.priceOf(step).due, good) - amount(game.have, good)) : 0;
  for (; step; step = next()) {
    game.make('saw', amount(game.priceOf(step).due, 'plank'));
    while (lack('tile') && game.try({ do: 'trade', trade: 'oven', times: 1 }));
    if (!game.try({ do: 'build', house: step })) break;
  }
  game.make('saw');
  // Buckets for the fields come first, they pay for themselves.
  const errands = [
    ['meltwater', amount(game.have, 'meltwater') < fields ? 1 : 0, 1],
    ['glass', Math.ceil(lack('glass') / 3), 1],
    ['paint', lack('paint'), 2],
  ] as const;
  const blankets = errands.reduce((n, [, goes, each]) => n + goes * each, 0);
  if (blankets && amount(game.have, 'blanket') >= Math.min(blankets, 3))
    abroad(game, [['blanket', blankets]], () => {
      for (const [trade, goes] of errands) for (let n = 0; n < goes; n += 1) game.try({ do: 'trade', trade, times: 1 });
    });
  game.must({ do: 'sleep' });
}
