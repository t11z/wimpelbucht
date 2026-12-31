import { DEEDS } from './actions.ts';
import { inSeason, skiesOf } from './calendar.ts';
import { PICTURES, plotsFor } from './cases.ts';
import type { Catalogue } from './catalogue.ts';
import { far } from './chart.ts';
import { countsFor, DISH } from './feasts.ts';
import { hauntOf } from './gallery.ts';
import { flowersOf } from './garden.ts';
import { COUNTABLE, fulfils, type HouseWish } from './house/facts.ts';
import { TASTES, unpack } from './house/share.ts';
import { dishOf } from './kitchen.ts';
import { groundAt, NEAR } from './outdoors.ts';
import {
  type Aboard,
  ANSWER_MAX,
  BUBBLE_MAX,
  type CasesContent,
  type Character,
  type HomeContent,
  type IslandContent,
  KINDS,
  LANGUAGES,
  type Language,
  type Lines,
  type Moved,
  type Quest,
  type RoomContent,
  type SlideContent,
  type Talk,
} from './schemas.ts';
import { sum } from './stock.ts';
import { nextOf } from './talk.ts';
import { SEASONS, type Season, WEATHERS, type Weather } from './year.ts';

/** Metres of water that an island needs around it: up to the edge of the chart, and up to the next island. */
const SHORE = 60;
const APART = 150;

/**
 * Everything that is wrong with the content although its shape is right, one sentence each. The game
 * does not start with such content, so nobody ever stands in front of a quest that cannot be finished.
 */
export function check(content: Catalogue): string[] {
  const out: string[] = [];
  const say = (where: string) => (problem: string) => void out.push(`${where}: ${problem}`);
  const {
    goods,
    crops,
    crafts,
    islands,
    cast,
    homes,
    quests,
    chats,
    houses,
    building,
    garden,
    gallery,
    outdoors,
    sea,
    shop,
    start,
  } = content;

  const known =
    (tell: (problem: string) => void, table: Readonly<Record<string, unknown>>, what: string) => (id: string) => {
      if (!table[id]) tell(`there is no ${what} "${id}"`);
    };
  const priced = (where: string, ...stocks: (Record<string, number> | undefined)[]) => {
    for (const stock of stocks) Object.keys(stock ?? {}).forEach(known(say(where), goods, 'good'));
  };

  for (const crop of Object.values(crops)) {
    priced(`crop ${crop.id}`, crop.gives, crop.fed, crop.seed ? { [crop.seed]: 1 } : {});
    crop.only?.forEach(known(say(`crop ${crop.id}`), islands, 'island'));
  }
  for (const craft of Object.values(crafts)) {
    priced(`craft ${craft.id}`, craft.cost, craft.takes, craft.gives);
    craft.only?.forEach(known(say(`craft ${craft.id}`), islands, 'island'));
  }

  for (const island of Object.values(islands)) {
    const where = `island ${island.id}`;
    priced(where, island.full, ...island.sources.map((s) => s.gives));
    for (const { by, takes, gives } of island.trades) {
      priced(where, takes, gives);
      known(say(where), cast, 'character')(by);
    }
    for (const { orders } of island.lists) priced(where, ...orders.map(({ good, count }) => ({ [good]: count })));
    twice(say(where), [...island.sources, ...island.trades, ...island.lists]);
    for (const list of island.lists) twice(say(`${where}, list ${list.id}`), list.orders);
    const ways = island.lists.length + Object.values(quests).filter((quest) => quest.island === island.id).length;
    if (island.id !== start.home && island.earned && !ways) say(where)('nothing earns a pennant here');
    if (island.id !== start.home && !island.talks) say(where)('says nothing on the first landing');
    if (island.talks && !island.host) say(where)('nobody answers the bell');
    checkNotes(island.talks ?? {}, traces(content), say(where));
    twice(
      say(`${where}, stops`),
      island.stops.map((stop) => ({ id: stop })),
    );
    if (island.host) known(say(where), cast, 'character')(island.host);
    for (const language of LANGUAGES) {
      const { lines, haunts, crew } = island.texts[language];
      checkTalks(island.talks ?? {}, lines, cast, say(where));
      for (const haunt of new Set([...Object.keys(haunts), ...Object.keys(island.haunts)]))
        if (!haunts[haunt] || !island.haunts[haunt])
          say(where)(`${haunts[haunt] ? 'has no haunt' : 'does not say where to find the haunt'} "${haunt}"`);
      for (const [who, { at }] of Object.entries(crew)) {
        if (!cast[who]?.sails) say(where)(`"${who}" does not come along in a boat`);
        if (cast[who]?.texts[language].aboard?.islands[island.id])
          say(where)(`"${who}" has said something here already`);
        for (const stop of Object.keys(at))
          if (!island.stops.includes(stop)) say(where)(`"${who}" has gone to see "${stop}", which is not there`);
      }
      for (const { id, more, texts } of island.sources)
        if (Boolean(more) !== Boolean(texts?.[language].more))
          say(where)(
            `"${id}" ${more ? 'has more on some days and does not say so' : 'promises more and never has it'}`,
          );
    }
    for (const room of island.rooms) checkRoom(room, island, content, say(`room ${room.id}`));
    for (const slide of island.slides) checkSlide(slide, island, content, say(`slide ${slide.id}`));
    checkLaws(island, say(`${where}, laws`));
    checkDawn(island, content, say(`${where}, dawn`));
    checkNeeds(island, content, say(where));
    priced(`${where}, laws`, ...island.laws.map(({ adds }) => adds));
    if (island.cases) {
      checkCases(island.cases, island, content, say(`${where}, cases`));
      priced(`${where}, cases`, ...Object.values(island.cases.suspects).map(({ gives }) => gives));
    }
    const { climate } = island;
    if (climate)
      for (const { id, seasons } of [...island.sources, ...island.trades])
        if (!inSeason(seasons, climate)) say(where)(`"${id}" waits for a season that never comes`);
    for (const { id, more, seasons } of island.sources)
      if (more && !comes(content, island.id, [more], seasons)) say(where)(`"${id}" waits for weather that never comes`);
    for (const language of LANGUAGES)
      for (const kind of WEATHERS)
        if (island.texts[language].skies?.[kind] && !comes(content, island.id, [kind]))
          say(where)(`has a word for "${kind}", which never comes there`);
  }
  twice(
    say('rooms'),
    Object.values(islands).flatMap(({ rooms }) => rooms),
  );
  twice(
    say('slides'),
    Object.values(islands).flatMap(({ slides }) => slides),
  );
  for (const deed of Object.keys(content.calendar.takes))
    if (!(DEEDS as readonly string[]).includes(deed)) say('calendar')(`nobody can do "${deed}"`);

  for (const character of Object.values(cast)) checkCharacter(character, content, say(`character ${character.id}`));
  for (const home of Object.values(homes)) checkHome(home, content, say(`home ${home.id}`));
  for (const one of Object.values(content.moved)) checkMoved(one, content, say(`moved ${one.id}`));

  for (const quest of Object.values(quests)) checkQuest(quest, content, say(`quest ${quest.id}`));

  for (const { id, who, talks, texts } of Object.values(chats)) {
    if (!cast[who]?.sails) say(`chat ${id}`)(`"${who}" does not come along in a boat`);
    for (const language of LANGUAGES) checkTalks(talks, texts[language].lines, cast, say(`chat ${id}`));
  }
  for (const { id, sails } of Object.values(cast))
    if (sails && !Object.values(chats).some(({ who }) => who === id))
      say(`character ${id}`)('has nothing to tell at sea');

  for (const { id, gives } of sea.finds) priced(`find ${id}`, gives);
  for (const { id, talks, texts } of sea.encounters) {
    known(say(`encounter ${id}`), cast, 'character')(id);
    for (const language of LANGUAGES) checkTalks(talks, texts[language].lines, cast, say(`encounter ${id}`));
  }
  if (sea.encounters.every(({ place }) => place)) say('sea')('nobody turns up on the way');
  checkChart(content, say('chart'));
  twice(say('sea'), sea.finds);
  twice(say('sea'), sea.encounters);

  const { frame, wall, base, inner, ceiling, roofing, cap, terrace, window, paint, furniture } = building;
  priced('building', ...frame, ...Object.values(wall).flat(), ...base, ...inner, ...ceiling, cap, terrace);
  priced('building', ...[roofing, window, paint, furniture].flatMap((prices) => Object.values(prices)));

  checkGarden(content, say('garden'));
  checkKitchen(content, say('kitchen'));
  checkFeasts(content, say('feasts'));
  checkGallery(content, say('gallery'));
  checkOutdoors(content, say('outdoors'));
  for (const island of Object.values(islands)) checkMap(island, content, say(`island ${island.id}, map`));
  priced('outdoors', ...[...outdoors.paving, ...outdoors.pieces].map(({ cost }) => cost));
  priced('gallery', ...gallery.creatures.map(({ gives }) => gives));
  priced('garden', ...garden.plants.map(({ seed, fruit }) => ({ [seed]: 1, ...fruit })), garden.tint.takes);

  priced('start', start.store, start.field, start.feed);
  [start.home, ...start.charted].forEach(known(say('start'), islands, 'island'));
  if (!start.charted.length) say('start')('there is nowhere to sail to');
  for (const [where, house] of [
    ['start', start.house],
    ...Object.values(houses).map((m) => [`house ${m.id}`, m.house]),
  ] as const) {
    const plan = unpack(house ?? '');
    if (!plan || plan.flaws().length) say(where ?? '')('this house cannot stand');
  }
  if (!Object.keys(shop).length) say('shop')('is empty');
  for (const { id, gear, texts } of Object.values(shop))
    for (const language of LANGUAGES)
      if (gear && !texts[language].note) say(`ware ${id}`)('does not say what it is good for');

  const got = obtainable(content);
  const wanted = (where: string, ...stocks: Record<string, number>[]) => {
    for (const good of new Set(stocks.flatMap((stock) => Object.keys(stock))))
      if (goods[good] && !got.has(good)) say(where)(`nobody can get hold of "${good}"`);
  };
  for (const island of Object.values(islands))
    for (const list of island.lists)
      wanted(`island ${island.id}, list ${list.id}`, ...list.orders.map(({ good }) => ({ [good]: 1 })));
  for (const quest of Object.values(quests)) wanted(`quest ${quest.id}`, ...quest.steps.map(({ takes }) => takes));
  for (const { id, loves } of Object.values(homes)) wanted(`home ${id}`, ...loves.map((good) => ({ [good]: 1 })));
  for (const craft of Object.values(crafts)) wanted(`craft ${craft.id}`, craft.cost, craft.takes);
  wanted('garden', ...garden.plants.map(({ seed }) => ({ [seed]: 1 })), garden.tint.takes);
  wanted('outdoors', ...[...outdoors.paving, ...outdoors.pieces].map(({ cost }) => cost));
  wanted('kitchen', ...content.kitchen.dishes.map(({ id }) => ({ [id]: 1 })));
  wanted('building', ...frame, ...Object.values(wall).flat(), ...base, ...inner, ...ceiling, cap, terrace);
  wanted('building', ...[roofing, window, paint, furniture].flatMap((prices) => Object.values(prices)));
  return out;
}

/** Every good that can be had in the end, starting with nothing but what lies in the store on the first day. */
function obtainable(content: Catalogue): Set<string> {
  const { crops, crafts, islands, quests, garden, gallery, sea, start, building } = content;
  const got = new Set([...Object.keys(start.store), ...sea.finds.flatMap(({ gives }) => Object.keys(gives ?? {}))]);
  const has = (...stocks: Record<string, number>[]) =>
    stocks.every((s) => Object.keys(s).every((good) => got.has(good)));
  const near = [start.home, ...start.charted].flatMap((id) => islands[id] ?? []);
  const coloured = new Set(coloursOf(garden));
  for (let before = -1; before < got.size; ) {
    before = got.size;
    const add = (stock: Record<string, number>) => {
      for (const good of Object.keys(stock)) got.add(good);
    };
    for (const crop of Object.values(crops))
      if (has(start.field, crop.seed ? { [crop.seed]: 1 } : {})) add({ ...crop.gives, ...crop.fed });
    for (const craft of Object.values(crafts)) if (has(craft.cost, craft.takes)) add(craft.gives);
    for (const { id, seed, fruit } of garden.plants) {
      if (!has({ [seed]: 1 })) continue;
      if (fruit) add(fruit);
      else
        for (const { good, plant, colour } of flowersOf(content))
          if (plant === id && coloured.has(colour)) got.add(good);
    }
    if (has(building.furniture.stove)) for (const id of potsOf(content, (good) => got.has(good))) got.add(id);
    for (const quest of Object.values(quests))
      if (has(...quest.steps.map(({ takes }) => takes))) add(quest.reward.goods);
    for (const { orders, gift } of content.feasts)
      if (orders.every((order) => [...got].some((good) => countsFor(content, order, good)))) add(gift);
    for (const { sources, haunts, trades, lists, full, laws } of near) {
      for (const { gives } of sources) add(gives);
      for (const { at, gives } of gallery.creatures) if (at.some((haunt) => haunts[haunt])) add(gives);
      for (const { takes, gives } of trades) if (has(takes)) add(sum(gives, ...laws.map(({ adds }) => adds ?? {})));
      if (lists.some(({ orders }) => orders.every(({ good }) => got.has(good)))) add(full);
    }
  }
  return got;
}

/** Every colour that can be grown, starting with those that come out of a bag. */
function coloursOf({ seeds, mixes, tint }: Catalogue['garden']): string[] {
  const out = new Set(seeds);
  for (let before = -1; before < out.size; ) {
    before = out.size;
    if (out.has(tint.of)) out.add(tint.gives);
    for (const { of, gives } of mixes) if (of.every((colour) => out.has(colour))) out.add(gives);
  }
  return [...out];
}

function checkGarden(content: Catalogue, tell: (problem: string) => void): void {
  const { garden, goods, cast, shop, start } = content;
  const { by, rows, most, bloom, again, plants, colours, seeds, mixes, tint } = garden;
  if (cast[by]?.lives !== start.home) tell(`"${by}" collects the colours and does not live on the home island`);
  if (rows > most) tell('starts with more rows than there can be');
  if (again > bloom) tell('takes longer to bloom again than to bloom');
  twice(tell, plants);
  twice(tell, colours);
  twice(
    tell,
    plants.map(({ seed }) => ({ id: seed })),
  );
  for (const id of [...seeds, tint.of, tint.gives, ...mixes.flatMap(({ of, gives }) => [...of, gives])])
    if (!colours.some((colour) => colour.id === id)) tell(`there is no colour "${id}"`);
  twice(
    tell,
    mixes.map(({ of }) => ({ id: [...of].sort().join(' and ') })),
  );
  const grown = coloursOf(garden);
  for (const { id } of colours) if (!grown.includes(id)) tell(`nobody can grow "${id}"`);
  for (const { good } of flowersOf(content)) if (!goods[good]) tell(`there is no good "${good}"`);
  const more = Object.values(shop).reduce((sum, ware) => sum + (ware.rows ?? 0), rows);
  if (more !== most) tell(`has room for ${most} rows, and ${more} can be had`);
}

/** Every dish that three of the ingredients at hand can become. */
function potsOf(content: Catalogue, isThere: (good: string) => boolean = () => true): Set<string> {
  const here = content.kitchen.ingredients.map(({ id }) => id).filter(isThere);
  const out = new Set<string>();
  for (const [n, one] of here.entries())
    for (const [m, two] of here.slice(n).entries())
      for (const three of here.slice(n + m)) out.add(dishOf(content, [one, two, three])?.id ?? '');
  return out;
}

/** Whatever goes into the pot, something comes out, and every page of the cookbook can be filled. */
function checkKitchen(content: Catalogue, tell: (problem: string) => void): void {
  const { kitchen, goods, homes, start, cast } = content;
  const { fire, ingredients, dishes } = kitchen;
  twice(tell, ingredients);
  twice(tell, dishes);
  const words = [...KINDS, 'any'];
  for (const { id } of [...ingredients, ...dishes]) {
    if (!goods[id]) tell(`there is no good "${id}"`);
    if (words.includes(id)) tell(`"${id}" is a word for something else`);
  }
  for (const { id, of } of dishes) {
    if (ingredients.some((one) => one.id === id)) tell(`"${id}" goes into the pot and comes out of it`);
    for (const slot of of)
      if (!words.includes(slot) && !ingredients.some((one) => one.id === slot)) tell(`"${id}" asks for "${slot}"`);
  }
  const pots = potsOf(content);
  if (pots.has('')) tell('something goes into the pot and nothing comes out');
  for (const { id } of dishes) if (!pots.has(id)) tell(`nobody can ever cook "${id}"`);
  const sits = Object.values(homes).some(
    (home) => cast[home.id]?.lives === start.home && home.habits.some(({ id }) => id === fire),
  );
  if (!sits) tell(`nobody sits at "${fire}"`);
}

/** Is there ever such weather on an island, in one of these seasons? */
const comes = (content: Catalogue, island: string, kinds: readonly Weather[], seasons?: readonly Season[]): boolean => {
  const { climate } = content.islands[island] ?? {};
  return (climate ? [climate] : SEASONS).some(
    (season) => inSeason(seasons, season) && kinds.some((kind) => skiesOf(content, island, season)[kind]),
  );
};

/** Everybody who can be painted turns up somewhere, sooner or later. */
function checkGallery(content: Catalogue, tell: (problem: string) => void): void {
  const { gallery, islands, cast, start } = content;
  const { by, you, haunts, creatures } = gallery;
  if (cast[by]?.lives !== start.home) tell(`"${by}" paints everybody and does not live on the home island`);
  if (you > creatures.length) tell('never gets round to the player');
  twice(tell, haunts);
  twice(tell, creatures);
  for (const { id, haunts: here } of Object.values(islands))
    for (const haunt of Object.keys(here)) {
      if (!hauntOf(content, haunt)) tell(`there is no haunt "${haunt}"`);
      if (hauntOf(content, haunt)?.blooms && id !== start.home) tell(`"${haunt}" needs a garden, and "${id}" has none`);
    }
  for (const { id, at, seasons, weather, song, texts } of creatures) {
    for (const haunt of at) if (!hauntOf(content, haunt)) tell(`"${id}": there is no haunt "${haunt}"`);
    if (at.some((haunt) => hauntOf(content, haunt)?.way === 'sing') !== Boolean(song))
      tell(song ? `"${id}" has a song, and nobody ever hears it` : `"${id}" turns up where one sings, and has no song`);
    const notes = song?.map((phrase) => phrase.length).join(' ');
    for (const language of LANGUAGES)
      if (texts[language].song?.map((phrase) => phrase.length).join(' ') !== notes)
        tell(`"${id}" has a song in ${language} that does not have a syllable for every note`);
    const about = Object.values(islands).some(
      ({ id: island, haunts: here }) =>
        at.some((haunt) => here[haunt]) && comes(content, island, weather ?? WEATHERS, seasons),
    );
    if (!about) tell(`"${id}" never turns up`);
  }
}

/** Every season has at most one feast, somebody who is there hangs up the note, and all of it can be brought. */
function checkFeasts(content: Catalogue, tell: (problem: string) => void): void {
  const { feasts, goods, garden, cast, start } = content;
  twice(tell, feasts);
  const seasons = feasts.map(({ season }) => ({ id: season }));
  twice(tell, seasons);
  const flowers = garden.plants.filter(({ fruit }) => !fruit).map(({ id }) => id);
  for (const { id, host, orders, gift } of feasts) {
    if (cast[host]?.lives !== start.home) tell(`"${id}": "${host}" does not live on the home island`);
    twice(tell, orders);
    for (const good of Object.keys(gift)) if (!goods[good]) tell(`"${id}": there is no good "${good}"`);
    for (const takes of orders.flatMap((order) => order.takes))
      if (!goods[takes] && !flowers.includes(takes) && takes !== DISH) tell(`"${id}": nobody knows "${takes}"`);
  }
}

/** Nobody pays for something that is gone the next morning, and every drawing in the shop is worth its stars. */
function checkOutdoors({ outdoors, shop }: Catalogue, tell: (problem: string) => void): void {
  const { paving, pieces } = outdoors;
  twice(tell, [...paving, ...pieces]);
  for (const { id, cost, seasons, washes, flower } of pieces)
    if ((seasons || washes) && (flower || Object.keys(cost).length)) tell(`"${id}" does not last and costs something`);
  const drawn = Object.values(shop).flatMap(({ draws }) => (draws === undefined ? [] : [{ id: draws }]));
  twice(tell, drawn);
  for (const { id } of drawn) if (!pieces.some((piece) => piece.id === id)) tell(`there is no piece "${id}" to draw`);
}

/** The map is a rectangle, and whoever wishes for something near their door has room for it there. */
function checkMap(island: IslandContent, content: Catalogue, tell: (problem: string) => void): void {
  const { map, id } = island;
  const { cast, homes, moved, outdoors } = content;
  if (!map) return;
  if (map.rows.some((row) => row.length !== map.rows[0]?.length)) tell('has rows of different lengths');
  for (const [who, door] of Object.entries(map.doors)) {
    const comes = moved[who]?.island === id ? moved[who] : undefined;
    if (cast[who]?.lives !== id && !comes) tell(`"${who}" does not live here`);
    const wish = (comes ?? homes[who])?.yard;
    if (!wish) continue;
    const piece = outdoors.pieces.find((one) => one.id === wish.what);
    let room = 0;
    for (let x = -NEAR; x <= NEAR; x += 1)
      for (let z = -NEAR; z <= NEAR; z += 1) {
        const ground = groundAt(map, door.x + x, door.z + z);
        if (Math.hypot(x, z) < NEAR - 1 && ground !== null && (!piece || ground === (piece.on ?? ground)))
          room += piece && ground === 'way' ? 0 : 1;
      }
    const needs = wish.count * (piece ? piece.size[0] * piece.size[1] : 1);
    if (room < 3 * needs) tell(`there is hardly any room for what "${who}" wishes for`);
  }
}

/** Whatever is there in a room has something to say, and nothing is talked about that is not there. */
function checkRoom(
  { hello, sights, museum, curios, texts }: RoomContent,
  { id: island, host, lists }: IslandContent,
  { cast, homes }: Catalogue,
  tell: (problem: string) => void,
): void {
  if (!host) tell('nobody is there who could say anything');
  twice(tell, sights);
  twice(
    tell,
    curios.map((id) => ({ id })),
  );
  for (const { id, after } of sights) {
    if (!after) continue;
    if ('who' in after) {
      if (cast[after.who]?.stays?.island !== island)
        tell(`"${id}" waits for "${after.who}", who never comes to stay there`);
    } else if (!lists.find((one) => one.id === after.list)?.orders.some((order) => order.id === after.order))
      tell(`"${id}" waits for "${after.order}" on "${after.list}", and nobody asks for that`);
  }
  if (museum !== undefined && !homes[museum]) tell(`nobody can give anything to "${museum}"`);
  for (const language of LANGUAGES) {
    const { lines, sights: seen, curios: said, museum: shown, view } = texts[language];
    checkTalks(hello ? { hello } : {}, lines, cast, tell);
    const both = (what: string, wanted: readonly string[], there: readonly string[]) => {
      for (const id of wanted) if (!there.includes(id)) tell(`says nothing about ${what} "${id}"`);
      for (const id of there)
        if (!wanted.includes(id)) tell(`says something about ${what} "${id}", which is not there`);
    };
    both(
      'sight',
      sights.map(({ id }) => id),
      Object.keys(seen),
    );
    both('curio', curios, Object.keys(said));
    if (Boolean(sights.length) !== Boolean(view)) tell('has a view and no word for it, or the other way round');
    if (Boolean(museum) !== Boolean(shown)) tell('has a museum and says nothing about it, or the other way round');
    for (const card of shown?.cards ?? [])
      if (!card.includes('{good}')) tell(`a card in the museum does not say what it is about: "${card}"`);
  }
}

/** Somebody is there who tells one how it was, and their time can be true. */
function checkSlide(
  { least, bells, stars, times }: SlideContent,
  { host }: IslandContent,
  { cast }: Catalogue,
  tell: (problem: string) => void,
): void {
  if (!host) tell('nobody is there who could say anything');
  if (!bells && stars.bells) tell('gives stars for bells and has none');
  for (const { by, seconds } of times) {
    if (!cast[by]) tell(`there is no character "${by}"`);
    if (seconds < least) tell(`"${by}" was down there in ${seconds} seconds, and nobody can be faster than ${least}`);
  }
}

/** Somebody reads the laws out, what a law is about is there, and it is short enough to be said. */
function checkLaws({ laws, host, sources, trades, texts }: IslandContent, tell: (problem: string) => void): void {
  if (laws.length && !host) tell('nobody is there who could say anything');
  twice(tell, laws);
  for (const { id, adds, goes, doubles } of laws) {
    if ((adds || goes) && !trades.length) tell(`"${id}" is about trades, and nobody trades there`);
    if (doubles !== undefined && !sources.some((source) => source.id === doubles))
      tell(`"${id}" doubles "${doubles}", and there is no such source`);
  }
  for (const language of LANGUAGES) {
    const { laws: said } = texts[language];
    if (Boolean(laws.length) !== Boolean(said)) tell('are there and nobody talks about them, or the other way round');
    if (said && !['{one}', '{other}'].every((law) => said.next.includes(law)))
      tell(`it is not said which two may come next: "${said.next}"`);
    const longest = Math.max(0, ...laws.map((law) => law.texts[language].title.length));
    for (const line of said ? [said.first, ...said.won, ...said.tied] : [])
      if (!line.includes('{law}')) tell(`it is not said which one holds: "${line}"`);
      else if (line.length - '{law}'.length + longest > BUBBLE_MAX) tell(`too long with the longest title: "${line}"`);
  }
}

/** Whoever pulls up a morning has been given everything for it, and hears all that belongs to it. */
function checkDawn(
  { dawn, lists, talks, texts }: IslandContent,
  content: Catalogue,
  tell: (problem: string) => void,
): void {
  if (Boolean(dawn) !== Boolean(talks?.dawn)) tell(dawn ? 'nobody says anything on the first one' : 'never comes');
  for (const language of LANGUAGES)
    if (Boolean(dawn) !== Boolean(texts[language].dawn)) tell(dawn ? 'has no words' : 'has words, and never comes');
  if (!dawn) return;
  if (!lists.some(({ id }) => id === dawn.after)) tell(`waits for "${dawn.after}", and there is no such list`);
  for (const who of new Set([dawn.pulls, dawn.up, dawn.down]))
    if (!content.cast[who]) tell(`nobody is called "${who}"`);
  if (traces(content).filter((one) => one === dawn.leaves).length > 1)
    tell(`leaves "${dawn.leaves}", and something else does that as well`);
}

/** Whatever one needs to find an island can be had at home, and whoever has missed it is told so. */
function checkNeeds({ id, needs, texts }: IslandContent, content: Catalogue, tell: (problem: string) => void): void {
  for (const language of LANGUAGES)
    if (Boolean(needs) !== Boolean(texts[language].needs))
      tell(needs ? 'never says what one needs to find it' : 'says what one needs to find it, and needs nothing');
  if (!needs) return;
  if (id === content.start.home) tell('cannot be found again without help, and everybody lives there');
  if (!content.shop[needs.gear]?.gear) tell(`needs "${needs.gear}", and nobody sells that for a boat`);
  if (!content.cast[needs.says]) tell(`there is no character "${needs.says}"`);
}

/** Every case can be solved by whoever has read the three traces, whoever it was, and everything about it is written. */
function checkCases(
  cases: CasesContent,
  { lists, texts }: IslandContent,
  { cast }: Catalogue,
  tell: (problem: string) => void,
): void {
  const { by, after, spots, suspects, things, ranks } = cases;
  if (!cast[by]) tell(`there is no character "${by}"`);
  if (after && !lists.some(({ id, orders }) => id === after.list && orders.some((order) => order.id === after.order)))
    tell(`wait for "${after.order}" on the list "${after.list}", and there is no such order`);
  const all = Object.keys(suspects);
  const traits = Object.values(suspects).flatMap(({ is }) => is);
  if (all.length < PICTURES) tell(`${all.length} of them are not enough to hang up ${PICTURES} pictures`);
  else
    for (const who of all)
      if (!plotsFor(cases, who).length) tell(`no three traces ever tell "${who}" from the others on the board`);
  for (const [who, { is }] of Object.entries(suspects))
    if (new Set(is).size < is.length) tell(`"${who}" is something twice`);
  twice(
    tell,
    spots.map((id) => ({ id })),
  );
  twice(tell, things);
  for (const { id, spot } of things)
    if (!spots.includes(spot)) tell(`"${id}" was at "${spot}", and nobody looks there`);
  if (ranks.some(({ cases: many }, n) => many <= (ranks[n - 1]?.cases ?? 0)))
    tell('a title comes before an easier one');
  for (const language of LANGUAGES) {
    const { peeps } = texts[language];
    const said = cases.texts[language];
    for (const who of all) if (!peeps[who]) tell(`"${who}" does not live in any hole`);
    const both = (what: string, wanted: Iterable<string>, written: object) => {
      const [needs, has] = [new Set(wanted), new Set(Object.keys(written))];
      for (const id of needs) if (!has.has(id)) tell(`nothing is written about the ${what} "${id}"`);
      for (const id of has) if (!needs.has(id)) tell(`there is no ${what} "${id}" to write about`);
    };
    both('spot', spots, said.spots);
    both('trait', traits, said.traits);
    both('suspect', all, said.suspects);
    both(
      'thing',
      things.map(({ id }) => id),
      said.things,
    );
    for (const [id, { why }] of Object.entries(said.things)) both(`reason for "${id}" of`, all, why);
    if (said.ranks.length !== ranks.length) tell(`${ranks.length} titles have ${said.ranks.length} names`);
  }
}

function twice(tell: (problem: string) => void, list: readonly { id: string }[]): void {
  const seen = new Set<string>();
  for (const { id } of list) {
    if (seen.has(id)) tell(`"${id}" is there twice`);
    seen.add(id);
  }
}

type Wish = NonNullable<Character['moves']>['wish'];
function checkWish(wish: Wish, tell: (problem: string) => void): void {
  for (const part of wish) {
    if ('count' in part) {
      for (const id of part.count) if (!(COUNTABLE as readonly string[]).includes(id)) tell(`nobody can count "${id}"`);
      if (part.least === undefined && part.most === undefined) tell('a wish has neither least nor most');
    }
    if ('wears' in part && !TASTES[part.wears]?.includes(part.value))
      tell(`no house wears ${part.wears} "${part.value}"`);
  }
}

function checkCharacter(
  { id, lives, moves, sails, stays, texts }: Character,
  content: Catalogue,
  tell: (problem: string) => void,
): void {
  if (lives !== undefined && !content.islands[lives]) tell(`there is no island "${lives}"`);
  if ((lives !== undefined || moves || stays) && !content.homes[id]) tell('has no home where one could go to see them');
  if (stays) checkStay(id, stays, content, tell);
  if (stays && (lives !== undefined || moves)) tell('comes to stay somewhere and has a home already, or looks for one');
  for (const language of LANGUAGES)
    if (Boolean(texts[language].came) !== Boolean(stays))
      tell(`comes to stay without anybody saying so, or the other way round (${language})`);
  checkSays(sails, texts, lives ?? stays?.island, content, tell);
  if (!moves) return;
  checkWish(moves.wish, tell);
  for (const language of LANGUAGES)
    if (!texts[language].wish || !texts[language].glad) tell(`says nothing about moving in (${language})`);
  const suits = Object.values(content.houses).some(({ house }) => {
    const plan = unpack(house);
    return plan && fulfils(plan, moves.wish as HouseWish[]);
  });
  if (!suits) tell('likes none of the houses that can be copied');
  const { gift } = moves;
  if ('helps' in gift && !content.crafts[gift.helps]) tell(`there is no craft "${gift.helps}"`);
  const sources = Object.values(content.islands).flatMap((island) => island.sources.map((source) => source.id));
  if ('picks' in gift && !sources.includes(gift.picks)) tell(`there is no source "${gift.picks}"`);
}

/**
 * Whoever comes along in a boat has something to say wherever it goes, and nobody else has. lives: the island from which
 * they set out. more: only what is new since they have moved there.
 */
function checkSays(
  sails: boolean,
  texts: Readonly<Record<Language, { aboard?: Partial<Aboard> | undefined }>>,
  lives: string | undefined,
  { islands, start }: Catalogue,
  tell: (problem: string) => void,
  more = false,
): void {
  for (const language of LANGUAGES) {
    const { aboard } = texts[language];
    if (!sails && aboard) tell(`says something in a boat and never gets into one (${language})`);
    if (!sails) continue;
    if (!aboard && !more) tell(`has nothing to say in a boat (${language})`);
    if (lives === start.home && aboard?.gone) tell(`goes home from where they live (${language})`);
    if (lives !== undefined && lives !== start.home && !aboard?.gone)
      tell(`goes home from a visit without anybody saying so (${language})`);
    for (const [island, { at = {} }] of Object.entries(aboard?.islands ?? {})) {
      if (!islands[island]) tell(`says something about "${island}", which is no island`);
      for (const stop of Object.keys(at))
        if (!islands[island]?.stops.includes(stop))
          tell(`has gone to see "${stop}" on "${island}", which is not there`);
    }
  }
}

/** Whatever somebody waits for can be done, on the island where they want to stay. */
function checkStay(
  who: string,
  { island, list, after }: NonNullable<Character['stays']>,
  { islands, quests }: Catalogue,
  tell: (problem: string) => void,
): void {
  if (!islands[island]) tell(`there is no island "${island}"`);
  else if (!islands[island].lists.some(({ id }) => id === list)) tell(`"${island}" has no list "${list}"`);
  if (after !== undefined && quests[after]?.island !== island) tell(`"${island}" has no quest "${after}"`);
  if (Object.values(quests).some(({ leaves }) => leaves === who)) tell('is called like something that a quest leaves');
}

/** What talks can refer to: whatever quests have left behind, whoever has come to stay, and every morning there may be. */
const traces = ({ quests, cast, islands }: Catalogue): string[] => [
  ...Object.values(quests).map(({ leaves }) => leaves),
  ...Object.values(cast).flatMap(({ id, stays }) => (stays ? [id] : [])),
  ...Object.values(islands).flatMap(({ dawn }) => dawn?.leaves ?? []),
];
/** Whatever goes somewhere else because of a note needs somebody who takes that note. */
function checkNotes(
  talks: Readonly<Record<string, Talk>>,
  known: Iterable<string>,
  tell: (problem: string) => void,
): void {
  const taken = new Set(known);
  for (const [id, talk] of Object.entries(talks)) {
    const notes = Object.values(talk).map(({ note }) => note);
    for (const note of Object.values(talk).flatMap(({ noted }) => Object.keys(noted ?? {})))
      if (!taken.has(note) && !notes.includes(note)) tell(`talk "${id}": nothing notes "${note}"`);
  }
}

/** Whoever lives somewhere can be visited there, has something to tell and something to say to a present. */
function checkHome(
  home: HomeContent,
  content: Catalogue,
  tell: (problem: string) => void,
  island = content.cast[home.id]?.lives,
): void {
  const { goods, cast, islands } = content;
  const { lives, moves, stays } = cast[home.id] ?? {};
  if (lives === undefined && !moves && !stays) tell(`nobody called "${home.id}" lives anywhere`);
  if (home.house !== undefined) {
    const plan = unpack(home.house);
    if (moves) tell('moves into a house that is built for them and has one already');
    if (!plan || plan.flaws().length) tell('this house cannot stand');
    else if (!plan.things.some(({ what }) => what === 'shelf')) tell('has no shelf for presents');
  }
  const { inside, outside } = home.talks;
  const indoors = home.house !== undefined || moves !== undefined;
  const furniture = home.house === undefined ? undefined : unpack(home.house)?.things.map(({ what }) => what);
  for (const language of LANGUAGES) {
    const { things, book } = home.texts[language];
    for (const what of Object.keys(things))
      if (!indoors || (furniture && !furniture.includes(what))) tell(`describes a ${what} that is not there`);
    if (book && !indoors) tell('has written a book and has no house where one could find it');
  }
  if (indoors !== Object.keys(inside).length > 0)
    tell(indoors ? 'says nothing in the house' : 'talks in a house and has none');
  if (!Object.keys(outside).length) tell('says nothing out of doors');
  for (const id of Object.keys(inside)) if (outside[id]) tell(`talk "${id}" is there twice`);
  const { habits } = home;
  // Whoever has a roof goes out only to do something, and nobody could hear what they say there.
  if (indoors && !habits.some(({ when, seasons, weathers }) => when.includes('day') && !seasons && !weathers))
    tell('has nothing to do out of doors on a common day');
  // Whoever has no house and is only there by day sleeps then, and has something to do at night elsewhere.
  if (home.nocturnal && !home.there && !habits.some(({ when }) => when.includes('night')))
    tell('has nothing to do at night');
  if (home.there && indoors) tell('has a house, and is not there at all at some times of the day');
  if (home.there && stays) tell('comes to stay, and is not there at all at some times of the day');
  if (home.there && Object.values(islands).some(({ host }) => host === home.id))
    tell('has an island, and nobody answers the bell at some times of the day');
  for (const [n, { id }] of habits.entries())
    if (habits.findIndex((habit) => habit.id === id) < n) tell(`habit "${id}" is there twice`);
  const about = island ?? stays?.island ?? content.start.home;
  for (const { id, weathers, seasons } of habits)
    if (!comes(content, about, weathers ?? WEATHERS, seasons)) tell(`habit "${id}" waits for a day that never comes`);
  if (inside.hello || outside.hello) tell('says "hello" more than once');
  if (inside.parting || outside.parting) tell('says "parting" more than once');
  if (Boolean(home.there) !== Boolean(home.parting))
    tell(home.there ? 'leaves without a word' : 'takes leave and never goes');
  const { hello, parting } = home;
  const talks = { ...inside, ...outside, ...(hello && { hello }), ...(parting && { parting }) };
  checkNotes(talks, traces(content), tell);
  const { yard } = home;
  if (yard) {
    if (![...content.outdoors.pieces, ...content.outdoors.paving].some((one) => one.id === yard.what))
      tell(`wishes for "${yard.what}", which nobody can put up`);
    if (!islands[island ?? '']?.map?.doors[home.id]) tell('has no door to put anything near');
  }
  for (const good of home.loves) if (!goods[good]) tell(`there is no good "${good}"`);
  const loves = home.flower === undefined ? home.loves : [...home.loves, 'flower'];
  if (home.flower !== undefined && !content.garden.colours.some(({ id }) => id === home.flower))
    tell(`there is no colour "${home.flower}"`);
  for (const language of LANGUAGES) {
    const { out, away, habits: notes, loved, lines } = home.texts[language];
    if (indoors && !(out && away)) tell(`leaves no note on the door (${language})`);
    if (Boolean(yard) !== Boolean(home.texts[language].yard))
      tell(`wishes for something without saying so (${language})`);
    if (Boolean(home.there) !== Boolean(home.texts[language].goes))
      tell(home.there ? `leaves without a word (${language})` : `takes leave and never goes (${language})`);
    for (const id of Object.keys(notes)) if (!habits.some((habit) => habit.id === id)) tell(`has no habit "${id}"`);
    for (const good of loves) if (!loved[good]) tell(`says nothing about "${good}" (${language})`);
    for (const good of Object.keys(loved)) if (!loves.includes(good)) tell(`does not love "${good}"`);
    checkTalks(talks, lines, cast, tell);
  }
}

/** Whoever comes home has a house waiting on another island, and a quest there that ends with them in it. */
function checkMoved(one: Moved, content: Catalogue, tell: (problem: string) => void): void {
  const { cast, homes, islands, quests } = content;
  const { lives, moves, sails = false, stays } = cast[one.id] ?? {};
  if (moves || stays) tell('waits for another home already');
  checkSays(sails, one.texts, one.island, content, tell, true);
  if (!islands[one.island]) tell(`there is no island "${one.island}"`);
  else if (lives === one.island) tell('has been at home there all the time');
  if (quests[one.after]?.island !== one.island) tell(`"${one.island}" has no quest "${one.after}"`);
  const { inside = {}, outside = {} } = homes[one.id]?.talks ?? {};
  for (const id of [...Object.keys(one.talks.inside), ...Object.keys(one.talks.outside)])
    if (inside[id] || outside[id]) tell(`talk "${id}" has been heard where they lived before`);
  checkHome(one, content, tell, one.island);
}

/** Every island is drawn whole and has sea around it, and whoever has a place out there is not in anybody's way. */
function checkChart({ islands, sea }: Catalogue, tell: (problem: string) => void): void {
  const { left, right, top, bottom } = sea.world;
  if (Math.min(right - left, bottom - top) < 2 * APART) {
    tell('is too small to sail on');
    return;
  }
  const all = Object.values(islands);
  for (const [n, { id, place }] of all.entries()) {
    if (Math.min(place.x - left, right - place.x, place.z - top, bottom - place.z) < SHORE)
      tell(`"${id}" lies too close to the edge`);
    for (const other of all.slice(n + 1))
      if (far(sea.world, place, other.place) < APART) tell(`"${id}" and "${other.id}" lie too close together`);
  }
  for (const { id, place } of sea.encounters)
    for (const island of all)
      if (place && far(sea.world, place, island.place) < SHORE) tell(`"${id}" is in the way of "${island.id}"`);
}

function checkQuest(quest: Quest, content: Catalogue, tell: (problem: string) => void): void {
  const { goods, islands, cast, sea, start } = content;
  if (!islands[quest.island] || quest.island === start.home) tell(`cannot happen on "${quest.island}"`);
  twice(tell, quest.steps);
  const used = new Set<string>();
  const talkOf = (id: string) => {
    used.add(id);
    if (!quest.talks[id]) tell(`there is no talk "${id}"`);
  };
  for (const [n, { at, takes, talk, wait, needs }] of quest.steps.entries()) {
    if (at !== undefined && !islands[at]) tell(`there is no island "${at}"`);
    for (const good of [...Object.keys(takes), ...Object.keys(quest.reward.goods)])
      if (!goods[good]) tell(`there is no good "${good}"`);
    talkOf(talk);
    if (wait !== undefined) talkOf(wait);
    for (const need of needs) {
      if (n === 0 && ('met' in need || 'nights' in need))
        tell('the first step waits for something that starts with it');
      if ('met' in need) {
        talkOf(need.talk);
        if (!sea.encounters.some(({ id }) => id === need.met)) tell(`nobody meets "${need.met}" at sea`);
      }
      if ('crew' in need && !cast[need.crew]?.sails) tell(`"${need.crew}" does not come along in a boat`);
      if ('house' in need) checkWish(need.house, tell);
    }
  }
  const notes = Object.values(quest.talks).flatMap((talk) => Object.values(talk).flatMap(({ note }) => note ?? []));
  for (const id of Object.keys(quest.talks)) if (!used.has(id)) tell(`talk "${id}" is never heard`);
  checkNotes(quest.talks, [...notes, ...traces(content)], tell);
  for (const language of LANGUAGES) {
    const { goals = {}, lines } = quest.texts[language];
    for (const step of Object.keys(goals))
      if (!quest.steps.some((one) => one.id === step)) tell(`a goal is told for "${step}", and there is no such step`);
    checkTalks(quest.talks, lines, cast, tell);
  }
}

/** Several talks that share one table of lines, each under its own name. */
function checkTalks(
  talks: Readonly<Record<string, Talk>>,
  lines: Lines,
  cast: Catalogue['cast'],
  tell: (problem: string) => void,
): void {
  for (const [id, talk] of Object.entries(talks)) checkTalk(talk, lines, `${id}.`, cast, tell);
  for (const line of Object.keys(lines))
    if (!talks[line.split('.')[0] ?? '']) tell(`line "${line}" belongs to no talk`);
}

/** A talk begins, has a line for everything, leads everywhere it promises and comes to an end. */
function checkTalk(
  talk: Talk,
  lines: Lines,
  prefix: string,
  cast: Catalogue['cast'],
  tell: (problem: string) => void,
): void {
  const where = (id: string) => `bubble "${prefix}${id}"`;
  const expected = new Set<string>();
  for (const [id, node] of Object.entries(talk)) {
    if (!cast[node.who]) tell(`${where(id)}: nobody is called "${node.who}"`);
    for (const to of nextOf(node)) if (!talk[to]) tell(`${where(id)} leads to "${to}", which is not there`);
    if (node.ask && (node.go || node.noted)) tell(`${where(id)} asks and goes on at the same time`);
    if (node.stop && nextOf(node).length) tell(`${where(id)} breaks off and goes on at the same time`);
    expected.add(prefix + id);
    node.ask?.forEach((_, n) => {
      const answer = `${prefix}${id}.${n + 1}`;
      expected.add(answer);
      if ((lines[answer]?.length ?? 0) > ANSWER_MAX) tell(`answer "${answer}" is longer than ${ANSWER_MAX} letters`);
    });
  }
  for (const line of expected) if (!lines[line]) tell(`line "${line}" is missing`);
  for (const line of Object.keys(lines))
    if (line.startsWith(prefix) && !expected.has(line)) tell(`line "${line}" is never said`);

  if (!talk.begin) {
    tell(`${where('begin')} is missing`);
    return;
  }
  const [open, done] = [new Set<string>(), new Set<string>()];
  let ends = false;
  const visit = (id: string): void => {
    const node = talk[id];
    if (!node || done.has(id)) return;
    if (open.has(id)) {
      tell(`${where(id)} comes round again`);
      return;
    }
    open.add(id);
    if (!nextOf(node).length && !node.stop) ends = true;
    nextOf(node).forEach(visit);
    open.delete(id);
    done.add(id);
  };
  visit('begin');
  for (const id of Object.keys(talk)) if (!done.has(id)) tell(`${where(id)} is never reached`);
  if (!ends) tell(`talk "${prefix}begin" only ever breaks off`);
}
