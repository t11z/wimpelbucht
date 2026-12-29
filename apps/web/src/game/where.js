/*
 * Where one gets what is missing: the places on this island where it lies, grows, is made or swapped right now, and what
 * there is to say about them. The map (landmap.js), the chip in the picture (pointer.js) and the note all ask here.
 */
import * as rules from '@wimpelbucht/rules/play';
import { GARDEN } from '../land.js';
import { content, store } from './store.js';
import { count, join, list, nameOf, SEASONS, text } from './words.js';

/** Whoever trades does so at a place of their own, and this is how one says that one goes there. */
const SHOPS = {
  bolle: ['oven', 'Zu Bolles Ofen'],
  gigi: ['stall', 'Zu Gigis Stand'],
  norway: ['swap', 'Zum Tauschschlitten'],
};
/** What is used: how one speaks of it, how one goes there, and twice how one says that one builds it. */
const WORKS = {
  loom: { is: 'Der Webstuhl', to: 'Zum Webstuhl', the: 'Den Webstuhl', a: 'einen Webstuhl' },
  saw: { is: 'Die Säge', to: 'Zur Säge', the: 'Die Säge', a: 'eine Säge' },
  icesaw: { is: 'Die Eissäge', to: 'Zur Eissäge', the: 'Die Eissäge', a: 'eine Eissäge' },
};
const isCraft = ({ id }) => id in content.crafts;
/** Nobody ever finds a saw. One builds it, just as one digs a field, and this is what it takes. */
export function bySelf(one) {
  const price = join(Object.entries(isCraft(one) ? one.cost : content.start.field).map(([good, n]) => count(good, n)));
  return isCraft(one)
    ? `${WORKS[one.id].the} dafür baust du selbst, für ${price}.`
    : `Das Feld dafür legst du selbst an, für ${price}.`;
}
/** The workshop for this good, as long as there is none at home, and how one speaks of it: "eine Säge". */
export function toBuild(good) {
  const craft = Object.values(content.crafts).find(
    ({ gives, only }) => gives[good] && rules.suits(only, content.start.home),
  );
  return craft && !store.home.plots.some(({ use }) => use?.craft === craft.id)
    ? { ...craft, called: WORKS[craft.id].a }
    : null;
}
/** Some of it lies about under another name. */
const ALIKE = {
  bottles: 'Auch alte Flaschen sind aus Glas: heute',
  icicles: 'Eiszapfen gehen auch als Glas durch: heute',
};
/** Whoever is as close as this is there. */
const THERE = 2.6;
/** Metres as steps of a child. Nobody counts them one by one once there are many. */
export function paces(metres) {
  const n = metres / 0.6;
  return n < 30 ? Math.max(1, Math.round(n)) : n < 100 ? Math.round(n / 5) * 5 : Math.round(n / 10) * 10;
}
const steps = (metres) => `${paces(metres)} ${paces(metres) === 1 ? 'Schritt' : 'Schritte'}`;
/** "24 Schritte von hier" */
export const away = (metres) => (metres < THERE ? 'gleich neben dir' : `${steps(metres)} von hier`);
/** "Zu Bolles Ofen sind es 24 Schritte." */
const toThere = (whither, metres) =>
  metres < THERE
    ? `${whither} musst du nicht weit, du stehst davor.`
    : `${whither} ${paces(metres) === 1 ? 'ist' : 'sind'} es ${steps(metres)}.`;

/** What a good is called in the middle of nothing: "Schilf", "Bretter". */
export const callOf = (good) => {
  const { name, one, many } = text(content.goods[good]);
  // Flowers are spoken of one by one, each colour comes about in its own way.
  return name ?? (rules.flowerOf(content, good) ? `Eine ${one}` : many);
};
/** "Schilf wächst im Watt." */
export const fromWhere = (good) => `${callOf(good)} ${text(content.goods[good]).from}.`;

/**
 * Looks for a good. place: { isle, things, from }, the island one is on, a list of all that can be done there as onfoot.js
 * wants it, and where one stands. want: how many of it are still missing. Returns { good, spots, at, now, first, lies }: all
 * the places, { x, z, good } each and the nearest one first; at, the one to go to, or null if there is nothing to be had
 * today; now, a sentence about it; first, what one needs before, as another search; lies: one only has to pick it up;
 * boat: that is where one sets sail for it; called: what there is instead, for now. spots without an at are where there
 * will be some again.
 */
export function search(good, place, { want = 1, deep = 3 } = {}) {
  const { isle, things, from } = place;
  const { world, me, by, reach } = store;
  const { season } = rules.skyOver(content, world, isle.id);
  const metres = (one) => Math.hypot(one.x - from.x, one.z - from.z);
  const near = (list) => [...list].sort((a, b) => metres(a) - metres(b));
  const thing = (id) => near(things.filter((one) => one.id === id || one.id.startsWith(`${id} `)))[0] ?? null;
  const found = (spots, now, more = {}) => {
    const all = near(spots.map(({ x, z }) => ({ x, z, good })));
    return {
      good,
      spots: all,
      at: all[0] ?? null,
      now: typeof now === 'function' ? now(metres(all[0])) : now,
      ...more,
    };
  };
  /** There is some of it, but not today. */
  const later = (spots, now) => ({ good, spots: near(spots.map(({ x, z }) => ({ x, z, good }))), at: null, now });
  const home = isle.home && { x: isle.home.door.at.x, z: isle.home.door.at.z };
  const plots = isle.plots.flatMap(({ lot, n }) => {
    const plot = isle.state.plots[n];
    return plot ? [{ x: lot.x, z: lot.z, n, use: plot.use, mine: plot.owner === null || plot.owner === by }] : [];
  });

  /* What lies there, or is ripe */
  const sources = isle.about.sources.filter(({ gives }) => gives[good]);
  const spots = isle.spots.filter((s) => sources.some(({ id }) => id === s.source) && s.x !== undefined);
  const lies = spots.filter((s) => s.there);
  if (lies.length)
    return found(
      lies,
      (far) =>
        `${ALIKE[lies[0].source] ?? 'Heute'} ${lies.length === 1 ? `an einer Stelle, ${away(far)}` : `an ${lies.length} Stellen, die nächste ${away(far)}`}.`,
      { lies: true },
    );
  const crops = Object.values(content.crops).filter(({ gives, only }) => gives[good] && rules.suits(only, isle.id));
  const fields = plots.filter(({ use, mine }) => mine && use?.kind === 'field');
  const grown = fields.filter(({ use }) => crops.some(({ id }) => id === use.crop));
  const ripe = grown.filter(({ use }) => use.grown >= content.crops[use.crop].days);
  if (ripe.length)
    return found(
      ripe,
      (far) =>
        `${ripe.length === 1 ? 'Ein Feld ist' : `${ripe.length} Felder sind`} reif, ${far < THERE ? 'und du stehst davor' : `${ripe.length === 1 ? '' : 'das nächste '}${away(far)}`}.`,
      { lies: true },
    );
  const flower = rules.flowerOf(content, good);
  const plants = content.garden.plants.filter(({ id, fruit }) => fruit?.[good] || flower?.plant === id);
  if (plants.length && isle.home) {
    const beds = Object.values(me.garden.beds).filter(
      (bed) => plants.some(({ id }) => id === bed.plant) && (!flower || bed.colour === flower.colour),
    );
    if (beds.some((bed) => rules.blooms(content, bed)))
      return found([GARDEN], (far) => toThere('In deinem Garten ist etwas reif. Dorthin', far), { lies: true });
    if (beds.some((bed) => !flower || rules.colourKnown(content, bed)))
      return later([GARDEN], 'In deinem Garten wächst schon etwas davon. Es ist nur noch nicht so weit.');
  }

  /* What there is on another island, or out at sea */
  const others = Object.values(content.islands).filter(({ id }) => id !== isle.id && world.islands[id]);
  const inTime = ({ gives, seasons }, id) =>
    gives[good] && rules.inSeason(seasons, rules.skyOver(content, world, id).season);
  const boat = thing(isle.id === 'bay' ? 'jetty' : 'quay');
  const toBoat = (far) => `Dein Boot liegt ${isle.id === 'bay' ? 'am Steg' : 'an der Kante'}, ${away(far)}.`;
  const across = (say) =>
    boat
      ? found([boat], (far) => `${say}${toBoat(far)}`, { boat: true, called: 'Boot' })
      : later([], say.trim() || null);

  /* What somebody makes of something else, or swaps for it */
  const makers = [];
  const spent = [];
  const crafts = Object.values(content.crafts).filter(({ gives, only }) => gives[good] && rules.suits(only, isle.id));
  for (const craft of crafts)
    for (const plot of plots) {
      if (!plot.mine || plot.use?.craft !== craft.id) continue;
      const at = thing(`plot ${plot.n}`) ?? plot;
      const left = rules.goesLeft(content, world, isle.state, plot.use, by);
      if (left > 0)
        makers.push({
          at,
          left,
          takes: craft.takes,
          gives: craft.gives[good],
          go: (far) => toThere(WORKS[craft.id].to, far),
        });
      else spent.push([at, 'Für heute hat die Werkstatt genug getan. Morgen geht es weiter.']);
    }
  const trades = isle.about.trades.filter(({ gives, seasons }) => gives[good] && rules.inSeason(seasons, season));
  for (const deal of trades) {
    const [id, whither] = SHOPS[deal.by];
    const at = thing(id);
    if (!at) continue;
    const left = rules.tradesLeft(world, isle.state, deal, by);
    if (left > 0)
      makers.push({
        at,
        left,
        takes: deal.takes,
        gives: deal.gives[good],
        go: (far) => toThere(whither, far),
        deal: 'gibt es',
      });
    else spent.push([at, 'Für heute ist genug getauscht. Morgen geht es weiter.']);
  }
  // Whoever sails off from home had better know what to take along.
  if (!makers.length && !spent.length && isle.home && boat)
    for (const { id, trades } of others)
      for (const deal of trades) {
        if (!inTime(deal, id)) continue;
        const left = rules.tradesLeft(world, world.islands[id], deal, by);
        if (left > 0)
          makers.push({ at: boat, left, takes: deal.takes, gives: deal.gives[good], go: toBoat, deal: 'gibt es dort' });
        else spent.push([boat, 'Für heute ist dort genug getauscht. Morgen geht es weiter.']);
      }
  if (makers.length) {
    /** What it takes until there is enough of it, or until it is enough for today. */
    const bill = ({ takes, gives, left }) =>
      Object.fromEntries(Object.entries(takes).map(([id, n]) => [id, n * Math.min(left, Math.ceil(want / gives))]));
    const all = near(makers.map((one) => ({ ...one, x: one.at.x, z: one.at.z })));
    const [able] = all.filter(({ takes }) => !rules.lacking(reach, takes));
    const one = all.find((maker) => !rules.lacking(reach, bill(maker))) ?? able ?? all[0];
    const deal = one.deal ? `Für ${list(one.takes)} ${one.deal} ${count(good, one.gives)}. ` : '';
    const [lacks = null, n = 0] = Object.entries(rules.lacking(reach, bill(one)) ?? {})[0] ?? [];
    // Something has to be brought along. Whatever of it is still missing is looked for first, as long as it lies about.
    const first = lacks && deep > 0 ? search(lacks, place, { want: n, deep: deep - 1 }) : null;
    if (first && (!able || deepest(first).lies))
      return {
        good,
        spots: first.spots,
        at: first.at,
        first,
        now: `${deal}${able ? 'Bring noch mehr mit:' : deep === 3 ? 'Erst brauchst du noch' : one.deal ? `Dir ${n === 1 ? 'fehlt' : 'fehlen'} noch` : 'Und dafür'} ${count(lacks, n)}. ${first.now ?? fromWhere(lacks)}`,
      };
    if (able)
      return found([one], (far) => `${deal}${one.go(far)}`, one.at === boat ? { boat: true, called: 'Boot' } : {});
  }
  if (spent.length) return later([spent[0][0]], spent[0][1]);

  const plenty =
    !spots.length && others.find(({ id, sources, trades }) => [...sources, ...trades].some((one) => inTime(one, id)));
  if (plenty) return across(`Davon hat ${text(plenty).name} genug. `);

  /* What will be there another day */
  if (spots.length && sources.some(({ seasons }) => rules.inSeason(seasons, season))) {
    const days = Math.min(
      ...sources
        .flatMap((source) =>
          Object.values(isle.state.picked[source.id] ?? {}).map((day) => day + source.every - world.day),
        )
        .filter((n) => n > 0),
      9,
    );
    return later(
      spots,
      `Heute ist alles aufgesammelt. ${days === 1 || days === 9 ? 'Morgen' : `In ${days} Tagen`} gibt es wieder etwas.`,
    );
  }
  if (grown.length) {
    const nights = Math.min(...grown.map(({ use }) => content.crops[use.crop].days - use.grown));
    return later(
      grown,
      `Auf ${grown.length === 1 ? 'einem Feld' : `${grown.length} Feldern`} wächst es schon. Reif ist es ${nights === 1 ? 'nach einer Nacht' : `nach ${nights} Nächten`} mit Wasser.`,
    );
  }

  /* What does not exist here yet. Perhaps it stands on another island, or there is room for it there. */
  const makes = [...Object.values(content.crafts), ...Object.values(content.crops)].filter(({ gives }) => gives[good]);
  if (makes.length) {
    const [one] = makes;
    const mine = (id) =>
      Object.values(world.islands[id].plots).filter((plot) => plot && (plot.owner === null || plot.owner === by));
    const does = ({ use }) => makes.some(({ id }) => id === (use?.craft ?? use?.crop));
    const empty = fields.filter(({ use }) => !use.crop);
    if (crops.length && empty.length)
      return found(empty, (far) => `Auf einem Feld ist noch Platz dafür, ${away(far)}.`, { called: 'Feld' });
    const there = others.find(({ id }) => mine(id).some(does));
    if (there)
      return across(
        isCraft(one)
          ? `${WORKS[one.id].is} steht in ${text(there).name}. `
          : `Das Feld dafür liegt in ${text(there).name}. `,
      );
    const what = bySelf(one);
    const free = makes.some(({ only }) => rules.suits(only, isle.id))
      ? near(plots.filter(({ use, mine }) => mine && !use))
      : [];
    if (free.length) {
      // Whoever cannot pay for it yet is led there first.
      const [short] = Object.entries(rules.lacking(reach, isCraft(one) ? one.cost : content.start.field) ?? {});
      const first = short && deep > 0 ? search(short[0], place, { want: short[1], deep: deep - 1 }) : null;
      if (first?.at)
        return {
          good,
          spots: first.spots,
          at: first.at,
          first,
          now: `${what} Erst brauchst du noch ${count(...short)}. ${first.now}`,
        };
      return found(free.slice(0, 1), (far) => `${what} Der nächste freie Bauplatz ist ${away(far)}.`, {
        called: 'Bauplatz',
      });
    }
    const room = others.find(
      ({ id }) => makes.some(({ only }) => rules.suits(only, id)) && mine(id).some(({ use }) => !use),
    );
    if (room) return across(`${what} Ein freier Bauplatz ist in ${text(room).name}. `);
    return later([], `${what} Frei ist gerade kein Bauplatz. Abreißen kostet nichts und gibt alles zurück.`);
  }
  // A house and its garden are in one place only.
  const base = others.find(({ id }) => id === content.start.home);
  if (plants.length) {
    const [plant] = plants;
    if (!rules.inSeason(plant.seasons, rules.skyOver(content, world, base?.id ?? isle.id).season))
      return later([], `Das wächst erst wieder im ${SEASONS[plant.seasons[0]]}.`);
    if (base) return across(`Dein Garten liegt in ${text(base).name}. `);
    if (reach[plant.seed] > 0)
      return found([GARDEN], (far) => toThere(`${callOf(plant.seed)} hast du schon. Zum Garten`, far));
    const first = deep > 0 ? search(plant.seed, place, { deep: deep - 1 }) : null;
    return {
      good,
      spots: first?.spots ?? [],
      at: first?.at ?? null,
      first,
      now: `Erst brauchst du noch ${count(plant.seed, 1)}. ${first?.now ?? ''}`.trim(),
    };
  }
  if (content.kitchen.dishes.some(({ id }) => id === good)) {
    if (!rules.hasStove(me.house))
      return home
        ? found([home], () => 'Dafür fehlt in deinem Haus noch ein Herd.')
        : later([], 'Dafür fehlt in deinem Haus noch ein Herd.');
    return home
      ? found([home], (far) => toThere('Zu deinem Herd', far))
      : base
        ? across(`Dein Herd steht in ${text(base).name}. `)
        : later([], null);
  }

  /* What there is at another time, or out at sea */
  const seasonal = [isle.about, ...others]
    .flatMap(({ sources, trades }) => [...sources, ...trades])
    .find(({ gives, seasons }) => gives[good] && seasons);
  if (seasonal) return later([], `Das gibt es erst wieder im ${SEASONS[seasonal.seasons[0]]}.`);
  if (content.sea.finds.some(({ gives }) => gives[good])) return across('');
  return later([], null);
}

/** Can one get this good on that island, one way or another? */
export const isHad = (island, good) => {
  const { sources, trades } = content.islands[island];
  const made = [...Object.values(content.crops), ...Object.values(content.crafts)].filter(({ only }) =>
    rules.suits(only, island),
  );
  return [...sources, ...trades, ...made].some(({ gives }) => gives[good]);
};

/**
 * Where the next idea leads. goal: { text, goods, at } from goals.js, place as above. Returns { x, z, good } or null if
 * it is nowhere here.
 */
export function whereIs(goal, place) {
  const { isle, things, from } = place;
  const near = (list) =>
    [...list].sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0] ??
    null;
  const thing = (id) => near(things.filter((one) => one.id === id || one.id.startsWith(`${id} `)));
  const missing = Object.entries(goal.goods ?? {})
    .map(([good, n]) => [good, n - (store.reach[good] ?? 0)])
    .filter(([, want]) => want > 0);
  for (const [good, want] of missing) {
    const found = search(good, place, { want });
    // The picture is the one of what one can pick up there.
    if (found.at) return { ...found.at, good: deepest(found).good, boat: deepest(found).boat };
  }
  if (missing.length && !goal.at) return null;
  if (goal.at === 'plot')
    return near(
      isle.plots
        .filter(({ n }) => isle.state.plots[n] && !isle.state.plots[n].use)
        .map(({ lot }) => ({ x: lot.x, z: lot.z })),
    );
  if (goal.at === 'home') return isle.home ? { x: isle.home.door.at.x, z: isle.home.door.at.z } : null;
  // By day there is no fire yet, but a bench to wait on.
  if (goal.at === 'supper') return thing('supper') ?? thing('seat beach');
  if (goal.at === 'feast') return thing('feast') ?? thing('seat beach');
  return goal.at ? thing(goal.at) : null;
}
/** What one has to get first of all, at the end of a chain of searches. */
export const deepest = (found) => (found?.first ? deepest(found.first) : found);
export { join, nameOf };
