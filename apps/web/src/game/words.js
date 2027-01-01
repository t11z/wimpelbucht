/* What the page says besides the talks: names of goods, reasons, news. Short sentences, never a scolding. */
import * as rules from '@wimpelbucht/rules/play';
import { text } from '../content.js';
import { content, ME, store } from './store.js';

export { text };
/** What a resident is called, or somebody of the household. */
export const nameOf = (id) =>
  content.cast[id] ? text(content.cast[id]).name : (store.link?.members[id]?.about?.name ?? 'jemand Neues');

/** The same in the middle of a sentence: "die Tante" lives here, and one talks to "der Tante". */
const inside = (id, how) => (content.cast[id] && text(content.cast[id]).calls?.[how]) ?? nameOf(id);
export const isWho = (id) => inside(id, 'is');
export const toWhom = (id) => inside(id, 'to');
/** Whom something is lacking on an island, or where, if nobody lives there. */
export const lacksIt = (island) => {
  const { host } = content.islands[island];
  return host ? toWhom(host) : callsOf(island).in;
};

/** The same, and oneself by the own name. */
export const giverOf = (id) => (id === store.by && store.self.name) || nameOf(id);

/** The name of an island in a sentence: { is, in, to, from }. */
export const callsOf = (island) => text(content.islands[island]).calls;
/** Some of it lies about under another name, and then the sentence about it begins in another way. */
export const alike = (source) => (source?.texts ? text(source).alike : undefined);
/** What the things on an island are called, and what they say. Not every island has words of its own for all of them. */
export const signsOf = (island) => ({
  empty: 'Leer. Vielleicht ist morgen etwas drin.',
  swap: 'Tauschplatz',
  way: 'Zum Tauschplatz',
  bare: 'Ein Mast ohne Wimpel',
  how: `Hier hisst, wer ${callsOf(island).in} etwas erlebt hat. Eine Lieferung für die Liste genügt.`,
  plot: 'Der Platz gehört nur dir.',
  ...text(content.islands[island]).signs,
});

/** A single one of something, as a title: "Linker Gummistiefel". */
export const titleOf = (good) => {
  const { one } = text(content.goods[good]);
  return one[0].toUpperCase() + one.slice(1);
};
/** "3 Bretter". */
/** A time that somebody has needed, from hundredths of a second. */
export const secondsOf = (hundredths, digits = 2) => (hundredths / 100).toFixed(digits).replace('.', ',');
export const count = (good, n) => `${n} ${n === 1 ? text(content.goods[good]).one : text(content.goods[good]).many}`;
export const join = (parts) =>
  parts.length > 1 ? `${parts.slice(0, -1).join(', ')} und ${parts.at(-1)}` : (parts[0] ?? '');
/** "3 Bretter, 2 Steine und 1 Decke". */
export const list = (goods) => join(Object.entries(goods).map(([good, n]) => count(good, n)));
export const nights = (n) => (n === 1 ? 'noch eine Nacht' : `noch ${n} Nächte`);
/** When something begins that happens in the evening. */
export const inNights = (n) => ['heute Abend', 'morgen Abend'][n] ?? `in ${n} Tagen`;
export const stars = (n) => `${n} ${n === 1 ? 'Stern' : 'Sterne'}`;

const GENERAL = {
  unknown: 'Das geht hier nicht.',
  asleep: 'Erst aufwachen.',
  awake: 'Du bist doch wach.',
  'at-sea': 'Erst anlegen.',
  'on-land': 'Das geht nur auf See.',
  elsewhere: 'Das geht nur zu Hause in der Bucht.',
  'not-yours': 'Dieser Platz gehört jemand anderem.',
  taken: 'Hier steht schon etwas.',
  empty: 'Hier ist noch nichts.',
  picked: 'Hier liegt heute nichts mehr.',
  climate: 'Das gedeiht auf dieser Insel nicht.',
  season: 'Das gibt es zu einer anderen Jahreszeit.',
  'no-room': 'So viel passt nicht ins Boot.',
  enough: 'Für heute ist es genug.',
  ripe: 'Das ist schon reif.',
  unripe: 'Das ist noch nicht reif.',
  wet: 'Hier ist heute schon gegossen.',
  fed: 'Hier ist schon gedüngt.',
  'no-house': 'So bleibt es nicht stehen.',
  housed: 'Hat schon ein Zuhause.',
  owned: 'Das gehört dir schon.',
  'not-yet': 'Dafür fehlt noch etwas.',
  over: 'Das ist schon geschafft.',
  'broken-off': 'Ein andermal gern.',
  'nothing-lived': 'Dafür musst du hier erst etwas erleben.',
  hoisted: 'Dein Wimpel hängt schon.',
  away: 'Gerade ist niemand da.',
  colour: 'Das trinken nur weiße Blumen.',
  shown: 'Die klebt schon im Pflanzenbuch.',
  way: 'Der Weg bleibt frei.',
  ground: 'Hier hält das nicht.',
  house: 'Das ist zu dicht am Haus.',
  drawing: 'Dafür fehlt dir noch die Zeichnung.',
  pennant: 'Hier darfst du gestalten, sobald dein Wimpel weht.',
  flower: 'In den Kübel gehört erst eine Blume.',
  stove: 'Dafür brauchst du einen Herd in deinem Haus.',
  fire: 'Am Feuer sitzt gerade niemand.',
  full: 'Alle vier Grundstücke der Bucht sind vergeben.',
  inedible: 'Das kann man nicht essen. Es wurde schon versucht.',
  steered: 'Anlegen kann nur, wer am Steuer steht.',
};

/** The same at the jars beside Hugo's charts. */
const JARS = {
  stars: 'Du hast gerade keinen Stern. Auf dem Meer treiben welche, und wer Listen abarbeitet, bekommt auch welche.',
  owned: 'Das Glas ist schon voll. Dein Stern bleibt bei dir.',
  empty: 'Von dir ist kein Stern mehr im Glas.',
  'not-yet': 'Diese Karte klemmt noch. Erst braucht die Bucht ein Update.',
  unknown: 'Diese Karte liegt nicht mehr hier.',
};

/** Why something does not work, as a sentence. outcome: {reason, goods} from the rules. */
export function because({ reason, goods }, action = {}) {
  if (action.do === 'pool' && JARS[reason]) return JARS[reason];
  if (reason === 'enough' && ['put', 'pave'].includes(action.do))
    return 'Mehr trägt diese Insel nicht. Erst muss etwas anderes weg.';
  if (reason === 'no-room' && action.do === 'stash') return 'Hier ist kein Platz mehr frei.';
  if (reason === 'wet' && action.do === 'tend') return 'Sie hat heute schon getrunken.';
  if (reason === 'missing')
    return `Es ${Object.values(goods).length === 1 && Object.values(goods)[0] === 1 ? 'fehlt' : 'fehlen'} noch ${list(goods)}.`;
  if (reason === 'stars') return 'Dafür fehlen dir noch Sterne.';
  if (reason === 'wish')
    return action.who
      ? `${nameOf(action.who)} wünscht sich ein anderes Haus.`
      : 'Dann müsste wieder ausziehen, wer hier wohnt.';
  if (reason === 'enough' && action.do === 'serve') return 'Für heute Abend steht schon etwas auf dem Brett.';
  if (reason === 'not-yet' && action.do === 'celebrate') return 'Das Fest beginnt erst am Abend.';
  if (reason === 'over' && action.do === 'prepare') return 'Dafür ist schon alles beisammen.';
  if (reason === 'enough' && ['deliver', 'prepare'].includes(action.do)) return 'So viel wird nicht mehr gebraucht.';
  if (reason === 'enough' && action.do === 'trade') return 'Morgen geht der Tausch weiter.';
  if (reason === 'enough' && action.do === 'make') return 'Für heute hat die Werkstatt genug getan.';
  if (reason === 'enough' && action.do === 'give') return 'Ein Geschenk am Tag reicht. Sonst wird das Regal voll.';
  if (reason === 'enough' && action.do === 'catch') return 'Drei Funde am Tag. Der Rest treibt morgen noch.';
  if (reason === 'taken' && action.do === 'carry') return 'Das hast du schon in der Hand.';
  if (reason === 'empty' && ['carry', 'eat'].includes(action.do)) return 'In deiner Hand ist gerade nichts.';
  if (action.do === 'board' && ['away', 'unknown'].includes(reason)) return 'Dieses Boot ist schon unterwegs.';
  if (reason === 'sleeps') return `${nameOf(action.who)} schläft gerade.`;
  if (reason === 'away' && action.who) return `${nameOf(action.who)} ist gerade woanders.`;
  return GENERAL[reason] ?? GENERAL.unknown;
}

export const SEASONS = { spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter' };
export const WEATHERS = { sun: 'Sonne', cloud: 'Wolken', rain: 'Regen', wind: 'Wind', fog: 'Nebel', snow: 'Schnee' };
/** What the first morning of a season says. */
const TURNS = {
  spring: 'Der Frühling ist da. Die Bäume blühen, ohne dass es ihnen jemand gesagt hat.',
  summer: 'Der Sommer ist da. In den Hecken hängen Brombeeren.',
  autumn: 'Der Herbst ist da. Die Blätter haben sich umgezogen.',
  winter: 'Der Winter ist da. Jemand hat über Nacht alles weiß gestrichen.',
};
/** What the weather means for whoever gets up. */
const SKIES = {
  sun: 'Die Sonne scheint. Felder gießt sie nicht.',
  cloud: 'Wolken, so weit man sieht. Sonst nichts Neues am Himmel.',
  rain: 'Es regnet. Felder und Garten gießen sich heute selbst.',
  wind: 'Es weht ein starker Wind.',
  fog: 'Nebel. Die Bucht ist noch da, man sieht sie nur nicht.',
  snow: 'Es schneit.',
};
/** What there is twice as much of when the weather suits a source. */
export const doubled = (island, weather) =>
  content.islands[island].sources
    .filter(({ more }) => more === weather)
    .map((source) => text(source).more)
    .join(' ');
export const weatherWords = (island, weather) => [SKIES[weather], doubled(island, weather)].filter(Boolean).join(' ');
/** The time of day, as one would say it. */
export function hourWords(minutes) {
  const names = [
    [540, 'früh am Morgen'],
    [720, 'Vormittag'],
    [840, 'Mittag'],
    [1080, 'Nachmittag'],
    [1260, 'Abend'],
  ];
  return names.find(([until]) => minutes < until)?.[1] ?? 'Nacht';
}

const HOURS = ['zwölf', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf'];
/** What a clock says, as one reads it out: "Viertel nach drei", "fünf vor halb vier", "ein Uhr". */
export function clockWords(minutes) {
  const all = Math.round(minutes / 5) * 5;
  const at = all % 60;
  const hour = Math.floor(all / 60) % 12;
  const [now, next] = [HOURS[hour], HOURS[(hour + 1) % 12]];
  if (!at) return `${now === 'eins' ? 'ein' : now} Uhr`;
  if (at <= 20) return `${{ 5: 'fünf', 10: 'zehn', 15: 'Viertel', 20: 'zwanzig' }[at]} nach ${now}`;
  if (at < 40) return `${{ 25: 'fünf vor halb', 30: 'halb', 35: 'fünf nach halb' }[at]} ${next}`;
  return `${{ 40: 'zwanzig', 45: 'Viertel', 50: 'zehn', 55: 'fünf' }[at]} vor ${next}`;
}
/** "Bolles", and "Klaus'" should he ever move here. */
export const whose = (id) => nameOf(id).replace(/$/, /[sxzß]$/.test(nameOf(id)) ? '’' : 's');

/**
 * Lines for the morning: what kind of day it is, who has done what in the night, and what is ripe.
 * bay, here: { season, date, weather } there and in this place. left: what is said about somebody who was here for a visit.
 */
export function morning(news, world, at, { bay, here, left }) {
  const lines = [];
  if (bay.date === 1 && world.day > 1) lines.push(TURNS[bay.season]);
  lines.push(weatherWords(at, here.weather));
  for (const { what, who, island, goods } of news) {
    if (what !== 'gift' || island !== at) continue;
    const found = Object.keys(goods).length ? list(goods) : '';
    const gift = content.cast[who].moves.gift;
    if (gift.waters) lines.push(`${nameOf(who)} hat alle Felder gegossen.`);
    else if (gift.picks)
      lines.push(
        found
          ? `${nameOf(who)} hat ${found} vom Strand mitgebracht.`
          : `${nameOf(who)} war am Strand. Da lag nichts mehr.`,
      );
    else lines.push(`${nameOf(who)} hilft heute mit.`);
  }
  // Somebody who comes to stay is news everywhere.
  for (const { what, who, island } of news)
    if (what === 'stays')
      lines.push(`${island === at ? '' : `${text(content.islands[island]).name}: `}${text(content.cast[who]).came}`);
  // Whoever was here for a visit is at home again, and nobody has seen them go.
  for (const { what, who, island } of news) if (what === 'gone' && island === at && left(who)) lines.push(left(who));
  // The garden lies in the bay, and only whoever wakes up there sees it.
  if (bay.date === 1 && world.day > 1 && at === content.start.home) {
    const asleep = Object.values(world.players[ME].garden.beds).filter(
      (bed) => !rules.growsNow(content, bed, bay.season),
    ).length;
    if (asleep)
      lines.push(
        `Im Garten ${asleep === 1 ? 'ruht jetzt eine Pflanze' : `ruhen jetzt ${asleep} Pflanzen`}. Was im ${SEASONS[bay.season]} wächst, hat Gigi am Steg.`,
      );
  }
  for (const { what, who, blooms, sprouts } of news) {
    if (what !== 'garden' || who !== ME || at !== content.start.home) continue;
    if (blooms)
      lines.push(
        blooms === 1
          ? 'Im Garten ist über Nacht etwas aufgegangen.'
          : `Im Garten sind über Nacht ${blooms} Pflanzen aufgegangen.`,
      );
    if (sprouts)
      lines.push(
        sprouts === 1
          ? 'In einem freien Beet steht ein Sämling. Gepflanzt hat ihn niemand.'
          : `In freien Beeten stehen ${sprouts} Sämlinge. Gepflanzt hat sie niemand.`,
      );
  }
  const ripe = {};
  for (const { use } of world.islands[at].plots) {
    if (use?.kind !== 'field' || !use.crop) continue;
    if (use.grown >= content.crops[use.crop].days) ripe[use.crop] = (ripe[use.crop] ?? 0) + 1;
  }
  for (const [crop, n] of Object.entries(ripe)) {
    const { name } = text(content.crops[crop]);
    lines.push(n === 1 ? `Ein Feld ist reif: ${name}.` : `${n} Felder sind reif: ${name}.`);
  }
  return lines;
}
