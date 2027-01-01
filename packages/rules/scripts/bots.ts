/*
 * Players made of a few sentences each. They play thousands of days in a minute and show what a
 * change of the numbers does before a child finds out.
 */
import {
  type Action,
  addressOf,
  amount,
  apply,
  around,
  bedsOf,
  bill,
  blooms,
  type Catalogue,
  change,
  countsFor,
  cratesOf,
  FEATS,
  type FurnitureId,
  feastNow,
  findPlace,
  flowersOf,
  goesLeft,
  guestsOn,
  handsOf,
  hauntOf,
  homeTalk,
  hut,
  isEmpty,
  isMet,
  isThere,
  isWorkedOff,
  keyOf,
  LEVELS,
  lacking,
  listAt,
  longest,
  missingOf,
  newRun,
  newWorld,
  nextOf,
  type Plan,
  type Player,
  pack,
  partyOf,
  pick,
  placeOf,
  plus,
  ROWS,
  type Room,
  roomKey,
  SHUT,
  type Stock,
  seaTalk,
  spotsOf,
  stepOf,
  type Talk,
  type Trade,
  tidy,
  towards,
  unpack,
  type World,
  why,
} from '../src/index.ts';

/** Seconds a person needs, walking there included. Estimates, until somebody plays with a watch. */
// biome-ignore format: one table
const SECONDS: Partial<Record<Action['do'], number>> = {
  gather: 3, water: 1.5, feed: 3, harvest: 1, sow: 4, dig: 8, install: 10, settle: 60, clear: 8, make: 5, load: 6, unload: 4,
  sail: 100, land: 20, catch: 4, meet: 30, trade: 6, deliver: 8, build: 45, invite: 20, hoist: 20, buy: 10, sleep: 6,
  greet: 12, give: 6, carry: 1, eat: 3,
  plant: 4, sprinkle: 1.5, pluck: 2, shift: 4, tint: 4, uproot: 4, show: 6, portray: 15, slide: 35, solve: 120,
};
/** Meeting somebody takes longer or shorter, by the way it is done. */
const SECONDS_TO_MEET = { lure: 14, still: 10, knock: 8, sing: 15 };
const SECONDS_PER_BUBBLE = 4;

export class Game {
  readonly content: Catalogue;
  readonly by: string;
  /** The world lies on a table, so that several can sit around it. */
  readonly table: { world: World };
  seconds = 0;
  /** What was gained and spent over all days. */
  readonly got: Stock = {};
  readonly paid: Stock = {};
  /** The hour at which every day ended. */
  readonly evenings: number[] = [];

  constructor(content: Catalogue, by = 'mia', world: World = newWorld(content, 1), table = { world }) {
    this.content = content;
    this.by = by;
    this.table = table;
    if (!this.world.players[by]) this.must({ do: 'come' });
  }
  /** Somebody else at the same table. */
  with(name: string): Game {
    return new Game(this.content, name, this.world, this.table);
  }

  get world(): World {
    return this.table.world;
  }
  set world(world: World) {
    this.table.world = world;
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
      for (let spot = 0; spot < spotsOf(this.world, source, this.by); spot += 1)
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
      for (let row = 0; row < ROWS; row += 1) this.try({ do: 'harvest', plot, row });
      this.try({ do: 'feed', plot });
      for (let row = 0; row < ROWS; row += 1) this.try({ do: 'water', plot, row });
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
      const left = goesLeft(this.content, this.world, this.island.island, use, this.by);
      const goes = Math.min(left, possible, wanted);
      if (goes > 0) this.must({ do: 'make', plot, times: goes });
    }
  }

  /** Puts something on a free plot as soon as it can be paid. Without a free plot the last field has to go. */
  install(craft: string, count = 1): boolean {
    if (this.plotsWith(craft).length >= count) return true;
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
    return this.stepIn(quest)?.needs.every((need) => isMet(this.content, this.world, this.me, need, run)) ?? false;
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
    const [[helm = '', { voyage }] = ['', me]] = partyOf(game.world, game.by);
    const finds = voyage?.finds ?? [];
    // Whoever is not at the helm climbs over into the own boat now and then.
    if (helm !== game.by && roll() < 0.1) return { do: 'board', boat: null };
    if (finds.length && roll() < 0.6) return { do: 'catch', find: pick(roll, finds) };
    if (roll() < 0.4) return game.meeting(pick(roll, content.sea.encounters).id);
    if (roll() < 0.3) return roll() < 0.1 ? { do: 'achieve', feat: pick(roll, FEATS) } : { do: 'listen' };
    // Most of what there is to do is at home, however many islands there are to go to.
    return { do: 'land', at: roll() < 0.6 ? content.start.home : pick(roll, content.start.charted) };
  }
  // Whoever sits in somebody's boat does not wait there for long, so with a guest on board one is off sooner.
  if (me.guests.length && roll() < 0.2) return { do: 'sail', crew: null };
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
  // Not every island has a place where wild guests turn up. Whoever does whatever comes into their head looks anyway.
  const haunt = () => pick(roll, [...Object.keys(about.haunts), 'nowhere']);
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
    if (roll() < 0.4) return { do: 'flick', x, z };
    const to: [number, number] = [x + Math.floor(roll() * 3) - 1, z + Math.floor(roll() * 3) - 1];
    return { do: 'adjust', x, z, to, turn: Math.floor(roll() * 4), tone: null };
  };
  const prepare = (): Action => {
    const orders = feastNow(content, game.world)?.about.orders;
    const order = orders && pick(roll, orders);
    const good = Object.keys(island.store).find((one) => order && countsFor(content, order, one));
    return { do: 'prepare', order: order?.id ?? '-', good: good ?? '-', count: 1 };
  };
  const gather = (): Action => {
    const spots = source ? spotsOf(game.world, source, game.by) : 1;
    return { do: 'gather', source: source?.id ?? '-', spot: Math.floor(roll() * spots) };
  };
  const furniture = (): Action => {
    const things = game.isHome ? (unpack(me.house)?.things ?? []) : [];
    const piece = things.length ? pick(roll, things) : undefined;
    const at = piece ? addressOf(piece) : '00000';
    if (piece?.what === 'lamp') return { do: 'flip', at };
    if (piece?.what === 'plant') return { do: 'tend', at };
    const lies = Object.entries(me.used[at]?.holds ?? {});
    if (lies.length && roll() < 0.4) {
      const [place, { count }] = pick(roll, lies);
      return { do: 'fetch', at, place: Number(place), count: 1 + Math.floor(roll() * count) };
    }
    const [good = '-', count = 1] = Object.entries(some(island.store))[0] ?? [];
    return { do: 'stash', at, good, count: roll() < 0.5 ? 1 : count };
  };
  const water = (): Action => ({ do: 'water', plot, row: Math.floor(roll() * ROWS) });
  const slide = (): Action => {
    const one = about.slides.length ? pick(roll, about.slides) : undefined;
    // Now and then somebody says that they were faster than anybody can be.
    const seconds = (one?.least ?? 20) * (0.95 + roll());
    return {
      do: 'slide',
      slide: one?.id ?? '-',
      time: Math.round(seconds * 100),
      bells: Math.floor(roll() * ((one?.bells ?? 0) + 1.2)),
    };
  };
  const vote = (): Action => ({ do: 'vote', law: pick(roll, [...(island.law?.next ?? []), '-']) });
  const pool = (): Action => ({
    do: 'pool',
    chart: pick(roll, ['-', ...content.charts.map(({ id }) => id)]),
    stars: pick(roll, [1, 1, 3, -1]),
  });
  // Whoever has not read anything asks one after the other.
  const solve = (): Action => ({ do: 'solve', who: pick(roll, [...Object.keys(about.cases?.suspects ?? {}), '-']) });
  const hand = (): Action => {
    if (me.hand !== null) return roll() < 0.7 ? { do: 'eat' } : { do: 'carry', good: null };
    return { do: 'carry', good: Object.keys(some(roll() < 0.8 ? island.store : me.hold))[0] ?? '-' };
  };
  const wishes: (() => Action)[] = [
    // Abroad there is less to do, and most of it at the jetty.
    ...(game.isHome ? [] : [deliver, deliver, deliver, deliver, step]),
    ...(about.cases ? [solve, solve, solve] : []),
    gather,
    gather,
    gather,
    () => ({ do: 'dig', plot }),
    () => ({ do: 'install', plot, craft: pick(roll, Object.keys(content.crafts)) }),
    () => ({ do: 'settle', plot, house: pick(roll, houses) }),
    () => ({ do: 'invite', plot, who: pick(roll, movers) }),
    () => (roll() < 0.2 ? { do: 'clear', plot } : water()),
    () => ({ do: 'sow', plot, crop: pick(roll, Object.keys(content.crops)) }),
    water,
    water,
    () => ({ do: 'feed', plot }),
    () => ({ do: 'harvest', plot, row: Math.floor(roll() * ROWS) }),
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
    () => ({ do: 'board', boat: roll() < 0.2 ? null : pick(roll, Object.keys(game.world.players)) }),
    () => game.greeting(pick(roll, Object.keys(content.homes))),
    () => ({ do: 'give', who: pick(roll, Object.keys(content.homes)), good: pick(roll, Object.keys(content.goods)) }),
    () => ({ do: 'plant', bed: bed(), seed: pick(roll, content.garden.plants).seed }),
    () => ({ do: 'plant', bed: bed(), seed: pick(roll, content.garden.plants).seed }),
    () => ({ do: 'sprinkle', bed: bed() }),
    () => ({ do: 'sprinkle', bed: bed() }),
    () => ({ do: 'pluck', bed: bed() }),
    () => ({ do: 'pluck', bed: bed() }),
    () => (roll() < 0.2 ? { do: 'uproot', bed: bed() } : { do: 'shift', bed: bed(), to: bed() }),
    () => ({ do: 'tint', bed: Number(ripe?.[0] ?? bed()) }),
    () => ({ do: 'show', good: pick(roll, flowersOf(content)).good }),
    () => ({ do: 'coax', haunt: haunt(), spot: Math.floor(roll() * 2) }),
    () => ({ do: 'coax', haunt: haunt(), spot: Math.floor(roll() * 2) }),
    () => ({ do: 'portray' }),
    () => ({ do: 'cook', of: [ingredient(), ingredient(), ingredient()] }),
    () => ({ do: 'cook', of: [ingredient(), ingredient(), ingredient()] }),
    () => ({ do: 'serve', good: pick(roll, content.kitchen.dishes).id }),
    prepare,
    prepare,
    () => ({ do: 'celebrate' }),
    slide,
    vote,
    pool,
    solve,
    furniture,
    furniture,
    hand,
    hand,
    () => ({ do: 'read', who: pick(roll, Object.keys(content.homes)) }),
    put,
    put,
    paths,
    rearrange,
    () => ({ do: roll() < 0.3 ? (me.asleep && roll() < 0.5 ? 'wake' : 'sleep') : 'hoist' }),
    () => ({ do: 'rest', until: roll() < 0.5 ? 'evening' : 'night' }),
  ];
  return pick(roll, wishes)();
}

/* ------------------------------------------------------------------ whole days */

const ABROAD = 'norway';
const QUEST = 'aunt';

/** Mornings are the same for everybody: look after the fields, walk along the beach, set up shop. */
function morning(game: Game, fields: number, saws = 1): void {
  game.tend();
  game.gatherAll();
  game.install('saw');
  if (!game.plotsWith('loom').length) game.make('saw', 8);
  if (game.install('loom')) game.install('saw', saws);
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

/* ------------------------------------------------------------------ houses */

/** A list of what to swap abroad: every trade with the number of goes. */
type Errands = Map<Trade, number>;

/**
 * What to swap abroad on one voyage, the most urgent first. Everything has to be there to be taken along, and has to
 * fit into the boat on the way there and on the way back. What is kept stays at home.
 */
function errandsFor(game: Game, wanted: readonly Stock[], kept: Stock): Errands {
  const { content, me, world } = game;
  const [away, about] = [world.islands[ABROAD], content.islands[ABROAD]];
  const errands: Errands = new Map();
  if (!away || !about) return errands;
  const out: Stock = {};
  const back: Stock = {};
  for (const stock of wanted)
    for (const trade of about.trades)
      for (const [good] of Object.entries(trade.gives))
        while (amount(stock, good) > amount(back, good)) {
          const [more, home] = [plus({ ...out }, trade.takes), plus({ ...back }, trade.gives)];
          const fits = [more, home].every((hold) => cratesOf(hold, content.goods) <= me.crates);
          const goes = (errands.get(trade) ?? 0) + 1;
          if (!fits || lacking(game.have, plus({ ...more }, kept)) || goes > trade.perDay * handsOf(world, game.by))
            break;
          errands.set(trade, goes);
          plus(out, trade.takes);
          plus(back, trade.gives);
        }
  return errands;
}

/** Goods that are only to be had abroad. */
const foreign = ({ content }: Game): string[] =>
  (content.islands[ABROAD]?.trades ?? []).flatMap(({ gives }) => Object.keys(gives));

/** What somebody has put on the plots, which are scarce. */
export interface Farm {
  fields: number;
  saws?: number;
}

/** Has houses in mind, one after the other, and builds as far as the store allows. "next" names the one after a house. */
export function builder(
  game: Game,
  { fields, saws = 1 }: Farm,
  next: (house: string) => string | null,
  goal: string,
): void {
  morning(game, fields, saws);
  const due = (house: string, good: string) =>
    Math.max(0, amount(game.priceOf(house).due, good) - amount(game.have, good));
  const bake = (tiles: number) => {
    while (amount(game.have, 'tile') < tiles && game.try({ do: 'trade', trade: 'oven', times: 1 }));
  };
  let step = next(game.me.house);
  for (; step; step = next(game.me.house)) {
    bake(amount(game.priceOf(step).due, 'tile'));
    game.make('saw', amount(game.priceOf(step).due, 'plank'));
    if (!game.try({ do: 'build', house: step })) break;
  }
  if (step) {
    const abroadOnly = (house: string): Stock =>
      Object.fromEntries(foreign(game).map((good) => [good, due(house, good)]));
    const [now, later] = [abroadOnly(step), abroadOnly(goal)];
    // Beams are swapped for tiles, so they are baked while there is still wood.
    bake(
      amount(game.priceOf(step).due, 'tile') + Math.ceil(Math.min(amount(later, 'beam'), 3 * game.me.crates) / 3) * 8,
    );
    // Buckets for the fields pay for themselves.
    if (amount(game.have, 'meltwater') < fields) now.meltwater = 1;
    const kept = Object.entries(game.priceOf(step).due).map(([good, n]) => [
      good,
      Math.min(n, amount(game.have, good)),
    ]);
    const errands = errandsFor(game, [now, later], Object.fromEntries(kept));
    const got = [...errands].reduce((all, [{ gives }, goes]) => plus(all, gives, goes), {} as Stock);
    const urgent = Object.entries(now).filter(([good, n]) => n && good !== 'meltwater');
    if (urgent.length && urgent.every(([good, n]) => amount(got, good) >= n)) {
      const takes = [...errands].reduce((all, [trade, goes]) => plus(all, trade.takes, goes), {} as Stock);
      abroad(game, Object.entries(takes), () => {
        for (const [{ id }, times] of errands) game.try({ do: 'trade', trade: id, times });
        // The boat was still full when the first of it was handed over, so some of it lies on the jetty.
        for (const wish of [now, later]) game.pack(Object.entries(wish));
      });
    }
  }
  game.make('saw');
  game.must({ do: 'sleep' });
}

/** The way to a house that is drawn already. */
export const wayTo =
  (goal: string) =>
  (house: string): string | null => {
    const [from, to] = [unpack(house), unpack(goal)];
    const step = from && to && towards(from, to);
    return step ? pack(step) : null;
  };

/** What stands in the rooms of a house that grows, one line after the other. */
const ROOMS: readonly (readonly FurnitureId[])[] = [
  ['bed', 'lamp', 'rug'],
  ['stove', 'table', 'chair', 'chair'],
  ['sofa', 'shelf', 'plant'],
  ['tub', 'plant'],
  ['wardrobe', 'chest', 'clock'],
  ['piano', 'chair', 'lamp'],
  ['table', 'chair', 'globe'],
];
/** The fields of a house from the middle outwards. */
// biome-ignore format: one list
const FIELDS = [[1, 1], [0, 1], [2, 1], [1, 0], [1, 2], [0, 0], [2, 0], [0, 2], [2, 2]] as const;
const PAINTS = ['mint', 'cream', 'rose', 'wood', 'sky', 'cream', 'sun'] as const;

/**
 * A house that grows until it is as large as houses get, in the steps in which people build: first a bare room, and
 * once the next one stands it gets its windows, its colour and its furniture.
 */
export function growing(content: Catalogue): string[] {
  let plan = unpack(content.start.house) ?? hut();
  const out = [pack(plan)];
  const build = (next: Plan | null) => {
    if (!next) throw new Error(`There is no way on from ${out.at(-1)}.`);
    plan = next;
    out.push(pack(next));
  };
  const furnish = ([i, k, j]: Room, n: number) => {
    const next = plan.copy();
    next.want('wall', PAINTS[n % PAINTS.length] ?? 'cream', roomKey(i, k, j));
    for (const [key] of around(i, k, j)) if (next.context(key) !== 'room') next.want('window', j ? 'one' : 'two', key);
    for (const what of ROOMS[n % ROOMS.length] ?? []) {
      const thing = findPlace(next, what, [i, k, j]);
      if (thing) next.things.push(thing);
    }
    build(next);
  };
  build(plan.with(keyOf('y', 1, 1, 0), SHUT));
  let last: Room = [1, 1, 0];
  let n = 0;
  for (let j = 0; j < LEVELS; j += 1)
    for (const [i, k] of FIELDS) {
      if (plan.isRoom(i, k, j)) continue;
      const next = plan.add(i, k);
      if (next) tidy(next);
      build(next);
      furnish(last, n);
      n += 1;
      last = [i, k, j];
    }
  furnish(last, n);
  return out;
}

/** A household in which everybody builds a house of their own, out of one store. */
export class Household {
  readonly games: Game[];
  /** By player, the day on which each of their rooms was finished. */
  readonly rooms: number[][];
  readonly #houses: readonly string[];

  constructor(content: Catalogue, names: readonly string[], seed = 1) {
    const [first = 'mia', ...others] = names;
    const game = new Game(content, first, newWorld(content, seed));
    this.games = [game, ...others.map((name) => game.with(name))];
    this.rooms = this.games.map(() => []);
    this.#houses = growing(content);
  }

  get day(): number {
    return this.games[0]?.world.day ?? 0;
  }
  get isFull(): boolean {
    return this.games.every(({ me }) => me.house === this.#houses.at(-1));
  }

  /** One day, everybody after the other. Whoever begins today comes last tomorrow. */
  play(farm: Farm): void {
    const { day } = this;
    const order = this.games.map((_, n) => (n + day) % this.games.length);
    for (const n of order) {
      const [game, days] = [this.games[n], this.rooms[n]];
      if (!game || !days) continue;
      const next = (house: string) => this.#houses[this.#houses.indexOf(house) + 1] ?? null;
      builder(game, farm, next, this.#houses.at(-1) ?? '');
      for (const more = unpack(game.me.house)?.rooms().length ?? 0; days.length < more; ) days.push(day);
    }
  }
}
