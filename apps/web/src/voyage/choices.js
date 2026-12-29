/*
 * All there is to choose from in Fluffi's sewing room. The pictures of the options are taken once
 * by check/bilder-kind.cjs, in exactly this order, so these lists are the only source. What a
 * child looks like is free, and so are plain clothes, glasses and hearing aids. Dressing up costs
 * stars, at a price that stands on the card.
 */
import { child, EYES, HAIRS, SKINS } from '../recipes.js';

/* Pieces of the picture an option is shown in: [x0, y0, x1, y1] in units of the drawings. */
const HEAD = [-150, 214, 150, 514];
const FACE = [-86, 236, 86, 408];
const FEET = [-74, -8, 74, 140];

/** From where the child is looked at while a group is open. */
export const VIEWS = { whole: 'whole', head: 'head', feet: 'feet', behind: 'behind' };

export const GROUPS = {
  build: {
    title: 'Figur',
    box: [-215, -12, 215, 418],
    options: [
      ['schmal', 'Schmal'],
      ['birne', 'Mittel'],
      ['tonne', 'Breit'],
    ],
  },
  skull: {
    title: 'Kopfform',
    box: HEAD,
    view: 'head',
    also: { hair: 'stoppel' },
    options: [
      ['kind', 'Rund'],
      ['kind-breit', 'Breit'],
      ['kind-lang', 'Lang'],
      ['kind-herz', 'Herz'],
      ['kind-eckig', 'Eckig'],
      ['kind-pausbacke', 'Pausbacke'],
    ],
  },
  hair: {
    title: 'Frisur',
    box: [-165, 158, 165, 488],
    view: 'head',
    options: [
      ['kurz', 'Kurz'],
      ['struppig', 'Struppig'],
      ['scheitel', 'Scheitel'],
      ['locken', 'Locken'],
      ['afro', 'Afro'],
      ['pony', 'Pony'],
      ['lang', 'Lang'],
      ['wellen', 'Wellen'],
      ['zoepfe', 'Zöpfe'],
      ['zopf', 'Pferde\u00ADschwanz', { yaw: 118 }],
      ['rasta', 'Rasta'],
      ['bueschel', 'Puschel'],
      ['knoten', 'Zwei Knoten'],
      ['dutt', 'Dutt'],
      ['irokese', 'Irokese'],
      ['stoppel', 'Stoppeln'],
      ['keine', 'Ohne'],
    ],
  },
  eyes: {
    title: 'Augen',
    box: FACE,
    view: 'head',
    options: [
      ['rund', 'Rund'],
      ['gross', 'Groß'],
      ['mandel', 'Mandel'],
      ['muede', 'Müde'],
      ['knopf', 'Knöpfe'],
    ],
  },
  pupils: {
    title: 'Pupillen',
    box: [2, 280, 82, 360],
    view: 'head',
    also: { eyes: 'gross' },
    when: (r) => r.eyes !== 'knopf',
    options: [
      ['rund', 'Rund'],
      ['stern', 'Stern'],
      ['herz', 'Herz'],
    ],
  },
  lashes: {
    title: 'Wimpern',
    box: FACE,
    view: 'head',
    options: [
      [false, 'Ohne'],
      [true, 'Lang'],
    ],
  },
  brows: {
    title: 'Augenbrauen',
    box: FACE,
    view: 'head',
    options: [
      ['normal', 'Normal'],
      ['dick', 'Buschig'],
      ['keine', 'Ohne'],
    ],
  },
  snout: {
    title: 'Nase',
    box: [-24, 236, 96, 356],
    view: 'head',
    yaw: 24,
    options: [
      ['flach', 'Knopf'],
      ['himmel', 'Stups'],
      ['knubbel', 'Knubbel'],
      ['breit', 'Breit'],
      ['spitz', 'Spitz'],
      ['hoecker', 'Höcker'],
    ],
  },
  cheeks: {
    title: 'Backen',
    box: FACE,
    view: 'head',
    options: [
      ['rot', 'Rot'],
      ['punkte', 'Sprossen'],
      ['kreise', 'Kreise'],
      ['pflaster', 'Pflaster'],
      ['keine', 'Ohne'],
    ],
  },
  teeth: {
    title: 'Zähne',
    box: [-50, 228, 50, 328],
    view: 'head',
    mood: 'happy',
    options: [
      ['keine', 'Ohne'],
      ['luecke', 'Lücke'],
      ['hase', 'Hase'],
      ['zahn', 'Eckzahn'],
      ['spange', 'Spange'],
    ],
  },
  top: {
    title: 'Oberteil',
    place: 'top',
    box: [-150, -8, 150, 292],
    options: [
      ['shirt', 'Shirt'],
      ['pulli', 'Pulli'],
      ['kapuze', 'Kapuzen\u00ADpulli'],
      ['weste', 'Weste'],
      ['mantel', 'Regen\u00ADmantel'],
      ['matrose', 'Matrosen\u00ADhemd'],
      ['latz', 'Latzhose'],
      ['kleid', 'Kleid'],
    ],
  },
  bottom: {
    title: 'Unterteil',
    place: 'bottom',
    box: [-112, -8, 112, 216],
    when: (r) => r.wear.top.kind !== 'latz',
    options: [
      ['kurz', 'Kurze Hose'],
      ['lang', 'Lange Hose'],
      ['rock', 'Rock'],
    ],
  },
  shoes: {
    title: 'Schuhe',
    place: 'shoes',
    box: FEET,
    view: 'feet',
    options: [
      ['turnschuh', 'Turn\u00ADschuhe'],
      ['stiefel', 'Gummi\u00ADstiefel'],
      ['sandale', 'Sandalen'],
      ['socken', 'Zwei Socken'],
      ['nichts', 'Barfuß'],
    ],
  },
  hat: {
    title: 'Kopf',
    place: 'hat',
    box: [-150, 226, 150, 526],
    view: 'head',
    options: [
      ['nichts', 'Ohne'],
      ['kappe', 'Kappe'],
      ['pudel', 'Pudel\u00ADmütze'],
      ['stroh', 'Strohhut'],
      ['suedwester', 'Südwester'],
      ['kopftuch', 'Kopftuch'],
      ['schleife', 'Schleife'],
      ['blumen', 'Blumen\u00ADkranz'],
    ],
  },
  eyewear: {
    title: 'Brille',
    place: 'eyewear',
    box: [-115, 218, 115, 448],
    view: 'head',
    options: [
      ['nichts', 'Ohne'],
      ['rund', 'Rund'],
      ['eckig', 'Eckig'],
    ],
  },
  ear: {
    title: 'Ohren',
    place: 'ear',
    note: (r) =>
      r.wear.hat.kind === 'kopftuch'
        ? 'Unter dem Kopftuch sieht man die Ohren nicht. Aber du weißt ja, was du trägst.'
        : '',
    box: [-128, 262, 12, 402],
    view: 'head',
    yaw: 58,
    options: [
      ['nichts', 'Ohne'],
      ['hoergeraet', 'Hörgerät'],
      ['implantat', 'Cochlea'],
      ['ringe', 'Ohrringe'],
      ['muscheln', 'Muscheln'],
    ],
  },
  neck: {
    title: 'Hals',
    place: 'neck',
    box: [-125, 60, 125, 310],
    options: [
      ['nichts', 'Ohne'],
      ['schal', 'Schal'],
      ['tuch', 'Halstuch'],
      ['fliege', 'Fliege'],
      ['muschel', 'Muschel\u00ADkette'],
    ],
  },
};

/** What hangs in the shop: place, piece, name, price in stars. */
export const SHOP = [
  ['mask', 'hase', 'Hasen\u00ADohren', 3],
  ['mask', 'spitz', 'Fuchs\u00ADohren', 3],
  ['mask', 'fuehler', 'Fühler', 2],
  ['mask', 'kiemen', 'Kiemen', 4],
  ['mask', 'einhorn', 'Einhorn', 5],
  ['mask', 'geweih', 'Geweih', 4],
  ['hat', 'papier', 'Papierhut', 1],
  ['hat', 'topf', 'Kochtopf', 2],
  ['hat', 'krone', 'Krone', 5],
  ['eyewear', 'klappe', 'Augen\u00ADklappe', 1],
  ['eyewear', 'taucher', 'Taucher\u00ADbrille', 2],
  ['eyewear', 'stern', 'Stern\u00ADbrille', 3],
  ['back', 'falter', 'Falter\u00ADflügel', 5],
  ['back', 'federn', 'Schwingen', 5],
  ['back', 'drache', 'Drachen\u00ADflügel', 5],
  ['back', 'panzer', 'Panzer', 4],
  ['neck', 'umhang', 'Umhang', 3],
  ['tail', 'busch', 'Fuchs\u00ADschwanz', 3],
  ['tail', 'stummel', 'Puschel', 2],
  ['tail', 'drache', 'Drachen\u00ADschwanz', 4],
  ['tail', 'flosse', 'Flosse', 4],
  ['bottom', 'tutu', 'Tutu', 3],
  ['shoes', 'hasen', 'Hasen\u00ADpantoffeln', 3],
];
const SHOWN = {
  mask: { box: [-190, 214, 190, 594], view: 'head' },
  hat: { box: [-150, 226, 150, 526], view: 'head' },
  eyewear: { box: [-115, 218, 115, 448], view: 'head' },
  back: { box: [-240, 20, 240, 500], yaw: 156, view: 'behind' },
  neck: { box: [-215, -8, 215, 422], yaw: 150, view: 'behind' },
  tail: { box: [-190, -10, 190, 370], yaw: 150, view: 'behind' },
  bottom: { box: [-112, -8, 112, 216], view: 'whole' },
  shoes: { box: FEET, view: 'feet' },
};
export const viewOfPiece = (place) => SHOWN[place].view;
export const priceOf = (place, kind) => SHOP.find(([p, k]) => p === place && k === kind)?.[3] ?? 0;
export const nameOfPiece = (place, kind) =>
  SHOP.find(([p, k]) => p === place && k === kind)?.[2] ?? GROUPS[place]?.options.find(([id]) => id === kind)?.[1];

/** How each piece looks on its picture and when it is put on for the first time. */
export const FIRST = {
  shirt: ['#4FA7E0', '#FFFFFF', 'ringel'],
  pulli: ['#E2574C', '#FFE9C2', 'sterne'],
  kapuze: ['#4BAA6B', '#FFF3C4', 'uni'],
  weste: ['#8A5A3C', '#FFD24A', 'uni'],
  mantel: ['#FFC93C', '#4F5FCC', 'uni'],
  latz: ['#4F7FCC', '#FFD24A', 'uni'],
  kleid: ['#A978E0', '#FFFFFF', 'punkte'],
  matrose: ['#FFFFFF', '#3A6FC4', 'uni'],
  kurz: ['#4BAA6B', '#FFD24A', 'uni'],
  lang: ['#4F5FCC', '#FFD24A', 'uni'],
  rock: ['#E0527B', '#FFE1EA', 'karo'],
  tutu: ['#FF9CC4', '#FFE1EE', 'uni'],
  stiefel: ['#E2574C', '#FFF3E8', 'uni'],
  turnschuh: ['#27BFB0', '#FFD24A', 'uni'],
  sandale: ['#E2574C', '#FFD24A', 'uni'],
  socken: ['#E2574C', '#4FA7E0', 'ringel'],
  hasen: ['#FFC2D4', '#FF7FA8', 'uni'],
  kappe: ['#E2574C', '#FFD24A', 'uni'],
  pudel: ['#4F5FCC', '#FFD24A', 'uni'],
  stroh: ['#F0D48A', '#E2574C', 'uni'],
  suedwester: ['#FFD24A', '#4F5FCC', 'uni'],
  kopftuch: ['#27BFB0', '#FFF3C4', 'uni'],
  papier: ['#F4F1FF', '#E2574C', 'uni'],
  krone: ['#FFD24A', '#E0527B', 'uni'],
  schleife: ['#E0527B', '#FFD24A', 'punkte'],
  topf: ['#8FA3BF', '#E2574C', 'uni'],
  blumen: ['#E0527B', '#8C9BF2', 'uni'],
  rund: ['#3A3350', '#FFD24A', 'uni'],
  eckig: ['#3A6FC4', '#FFD24A', 'uni'],
  stern: ['#E0527B', '#FFD24A', 'uni'],
  taucher: ['#27BFB0', '#3A3350', 'uni'],
  klappe: ['#2F2A3C', '#FFD24A', 'uni'],
  hoergeraet: ['#E0527B', '#FFD24A', 'uni'],
  implantat: ['#27BFB0', '#FFFFFF', 'uni'],
  ringe: ['#FFD24A', '#FFD24A', 'uni'],
  muscheln: ['#F7A8C4', '#FFFFFF', 'uni'],
  schal: ['#E2574C', '#FFF3E8', 'ringel'],
  tuch: ['#D8473C', '#FFFFFF', 'punkte'],
  fliege: ['#7E5BD0', '#FFD24A', 'punkte'],
  muschel: ['#F7A8C4', '#FFF3E8', 'uni'],
  umhang: ['#D8473C', '#FFD24A', 'uni'],
  'mask hase': ['#FFFFFF', '#F7A8C4'],
  'mask spitz': ['#E0702E', '#5B3A2E'],
  'mask fuehler': ['#4BAA6B', '#E0527B'],
  'mask kiemen': ['#8FC6F5', '#FF9CC4'],
  'mask einhorn': ['#FFFFFF', '#FFD24A'],
  'mask geweih': ['#8A5633', '#E9D3A8'],
  'back falter': ['#FFD24A', '#E0527B'],
  'back federn': ['#FFFFFF', '#8FC6F5'],
  'back drache': ['#A78BE8', '#FF8A5C'],
  'back panzer': ['#8A5633', '#4BAA6B'],
  'tail busch': ['#E0702E', '#FFFFFF'],
  'tail stummel': ['#FFFFFF', '#F7A8C4'],
  'tail drache': ['#A78BE8', '#FF8A5C'],
  'tail flosse': ['#58CBB6', '#FFD24A'],
};
export const firstOf = (place, kind) => FIRST[`${place} ${kind}`] ?? FIRST[kind] ?? ['#FFFFFF', '#E0527B', 'uni'];

export const PRINTS = [
  ['uni', 'Uni'],
  ['ringel', 'Ringel'],
  ['punkte', 'Punkte'],
  ['karo', 'Karo'],
  ['sterne', 'Sterne'],
  ['herzen', 'Herzen'],
  ['wellen', 'Wellen'],
];
/** What a print makes no sense on. */
export const PLAIN = new Set([
  'tutu',
  'hasen',
  'sandale',
  'rund',
  'eckig',
  'stern',
  'taucher',
  'klappe',
  'muschel',
  'blumen',
  'krone',
  'topf',
  'hoergeraet',
  'implantat',
  'ringe',
  'muscheln',
]);

/** Colours of cloth. Skin, hair and eyes have lists of their own. */
export const COLOURS = [
  ['#FFFFFF', 'Weiß'],
  ['#FFF3C4', 'Vanille'],
  ['#FFD24A', 'Sonne'],
  ['#F2943A', 'Möhre'],
  ['#E2574C', 'Tomate'],
  ['#E0527B', 'Himbeere'],
  ['#F7A8C4', 'Rosa'],
  ['#CDB4F2', 'Flieder'],
  ['#A978E0', 'Lila'],
  ['#4F5FCC', 'Nachtblau'],
  ['#4FA7E0', 'Welle'],
  ['#9BDCF2', 'Himmel'],
  ['#27BFB0', 'Lagune'],
  ['#4BAA6B', 'Wiese'],
  ['#A6CF5F', 'Apfel'],
  ['#8A5A3C', 'Nuss'],
  ['#8FA3BF', 'Nebel'],
  ['#3A3350', 'Tinte'],
];
export { EYES, HAIRS, SKINS };
export const TIES = COLOURS.filter(([, name]) =>
  ['Sonne', 'Möhre', 'Tomate', 'Himbeere', 'Lila', 'Welle', 'Lagune', 'Wiese', 'Weiß'].includes(name),
);

export const TIMBRES = [
  ['bright', 'Hell'],
  ['warm', 'Warm'],
  ['soft', 'Weich'],
  ['round', 'Rund'],
  ['gruff', 'Rau'],
  ['reedy', 'Quäkig'],
  ['bubble', 'Blubbernd'],
  ['beep', 'Piepsig'],
];
/** Where the slider of the pitch runs: low, high. Beeps need to lie higher to be beeps. */
export const pitches = (timbre) => (timbre === 'beep' ? [480, 960] : [190, 520]);

const tied = new Set(['zoepfe', 'zopf', 'bueschel', 'dutt', 'knoten', 'rasta']);
/** The tabs, and what lies in each of their sections. */
export const TABS = [
  {
    id: 'koerper',
    name: 'Körper',
    sections: [
      {
        name: 'Figur',
        view: 'whole',
        parts: [
          { colour: 'fur', title: 'Haut', set: 'skins' },
          { grid: 'build', title: 'Figur' },
          { slide: 'size', title: 'Größe', min: 1, max: 1.14, ends: ['etwas kleiner', 'etwas größer'] },
        ],
      },
      { name: 'Kopfform', view: 'head', parts: [{ grid: 'skull' }] },
    ],
  },
  {
    id: 'haare',
    name: 'Haare',
    sections: [
      { name: 'Frisur', view: 'head', parts: [{ grid: 'hair' }] },
      {
        name: 'Farbe',
        view: 'head',
        parts: [
          { colour: 'hair', set: 'hairs' },
          { colour: 'mark', title: 'Haargummi', set: 'ties', when: (r) => tied.has(r.hair) },
        ],
      },
    ],
  },
  {
    id: 'gesicht',
    name: 'Gesicht',
    sections: [
      {
        name: 'Augen',
        view: 'head',
        parts: [
          { grid: 'eyes' },
          { colour: 'iris', title: 'Augenfarbe', set: 'eyes', when: (r) => r.eyes !== 'knopf' },
          { grid: 'pupils', title: 'Pupillen' },
          { grid: 'lashes', title: 'Wimpern' },
        ],
      },
      { name: 'Brauen', view: 'head', parts: [{ grid: 'brows' }] },
      { name: 'Nase', view: 'head', parts: [{ grid: 'snout' }] },
      { name: 'Backen', view: 'head', parts: [{ grid: 'cheeks' }] },
      { name: 'Zähne', view: 'head', mood: 'happy', parts: [{ grid: 'teeth' }] },
    ],
  },
  {
    id: 'kleidung',
    name: 'Kleidung',
    sections: [
      { name: 'Oben', view: 'whole', parts: [{ wear: 'top' }] },
      { name: 'Unten', view: 'whole', parts: [{ wear: 'bottom' }] },
      { name: 'Schuhe', view: 'feet', parts: [{ wear: 'shoes' }] },
    ],
  },
  {
    id: 'extras',
    name: 'Extras',
    sections: [
      { name: 'Brille', view: 'head', parts: [{ wear: 'eyewear' }] },
      { name: 'Ohren', view: 'head', yaw: 44, parts: [{ wear: 'ear' }] },
      { name: 'Kopf', view: 'head', parts: [{ wear: 'hat' }] },
      { name: 'Hals', view: 'whole', parts: [{ wear: 'neck' }] },
    ],
  },
  { id: 'laden', name: 'Laden', sections: [{ view: 'whole', parts: [{ shop: true }] }] },
  { id: 'stimme', name: 'Stimme', sections: [{ view: 'whole', parts: [{ voices: true }] }] },
];

/** Whoever shows the options: warm middle tones, so that every colour can be told apart. */
const MANNEQUIN = {
  hair: 'kurz',
  colours: { fur: '#E0A878', hair: '#6B3E26', iris: '#3F9A84', mark: '#E0527B' },
  wear: {
    top: { a: '#E9E4F6', b: '#CFC8E6', print: 'uni' },
    bottom: { a: '#CFC8E6', b: '#B9B1D6', print: 'uni' },
    shoes: { a: '#CFC8E6', b: '#FFFFFF' },
  },
};

/** Every picture in its order: [key, recipe, how it is looked at]. */
export function pictures() {
  const all = [];
  const look = ({ box, yaw = 0, mood }, more) => ({ box, yaw, mood, ...more });
  for (const [name, group] of Object.entries(GROUPS))
    for (const [id, , more] of group.options) {
      const r = child(structuredClone(MANNEQUIN));
      Object.assign(r, group.also);
      if (group.place) {
        const [a, b, print = 'uni'] = firstOf(name, id);
        r.wear[name] = { kind: id, a, b, print };
        if (name === 'ear') r.hair = 'dutt';
      } else r[name] = id;
      all.push([`${name} ${id}`, r, look(group, more)]);
    }
  for (const [place, id] of SHOP) {
    const r = child(structuredClone(MANNEQUIN));
    const [a, b, print = 'uni'] = firstOf(place, id);
    r.wear[place] = { kind: id, a, b, print };
    all.push([`${place} ${id}`, r, look(SHOWN[place])]);
  }
  return all;
}

/* ------------------------------------------------------------------ rules and surprises */

/** What is really worn: dungarees and dresses take the place of other pieces, and nobody goes without. */
export function dressed(r) {
  const out = structuredClone(r);
  const w = out.wear;
  if (!GROUPS.top.options.some(([k]) => k === w.top.kind)) w.top.kind = 'shirt';
  if (!['kurz', 'lang', 'rock', 'tutu'].includes(w.bottom.kind)) w.bottom.kind = 'kurz';
  if (w.top.kind === 'latz') w.bottom.kind = 'nichts';
  if (w.top.kind === 'kleid' && ['rock', 'tutu'].includes(w.bottom.kind)) w.bottom.kind = 'nichts';
  // One thing on the head at a time.
  if ((w.mask?.kind ?? 'nichts') !== 'nichts') w.hat.kind = 'nichts';
  return out;
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const CLOTH = [
  ['#4FA7E0', '#FFFFFF', '#4F5FCC', '#E2574C'],
  ['#FFD24A', '#E2574C', '#3A6FC4', '#27BFB0'],
  ['#E2574C', '#FFF3C4', '#3A3350', '#FFD24A'],
  ['#27BFB0', '#FFFFFF', '#8A5A3C', '#F2943A'],
  ['#A978E0', '#FFD24A', '#4F5FCC', '#E0527B'],
  ['#4BAA6B', '#FFF3C4', '#8A5A3C', '#E2574C'],
  ['#F7A8C4', '#FFFFFF', '#A978E0', '#4F5FCC'],
  ['#F2943A', '#FFF3C4', '#4BAA6B', '#3A3350'],
  ['#9BDCF2', '#E0527B', '#E0527B', '#FFFFFF'],
];
/** A child out of the box of scraps. Skin, hair and eyes fall as they do in life, clothes in colours that get along. */
export function surprise() {
  const [a, b, c, d] = pick(CLOTH);
  const top = pick(GROUPS.top.options)[0];
  const hair = pick(GROUPS.hair.options)[0];
  const piece = (kind, x, y, print = 'uni') => ({ kind, a: x, b: y, print: PLAIN.has(kind) ? 'uni' : print });
  const rare = (chance, place) => (Math.random() < chance ? pick(GROUPS[place].options.slice(1))[0] : 'nichts');
  const dyed = Math.random() < 0.2;
  return child({
    build: pick(['schmal', 'schmal', 'birne', 'tonne']),
    skull: pick(GROUPS.skull.options)[0],
    size: Math.round(104 + Math.random() * 8) / 100,
    hair,
    eyes: pick(['rund', 'rund', 'gross', 'mandel', 'mandel', 'muede', 'knopf']),
    lashes: Math.random() < 0.35,
    brows: pick(['normal', 'normal', 'normal', 'dick', 'keine']),
    snout: pick(GROUPS.snout.options)[0],
    cheeks: pick(['rot', 'rot', 'punkte', 'kreise', 'pflaster', 'keine']),
    teeth: pick(['keine', 'keine', 'luecke', 'hase', 'zahn', 'spange']),
    colours: {
      fur: pick(SKINS)[0],
      hair: dyed ? pick(HAIRS.slice(10))[0] : pick(HAIRS.slice(0, 9))[0],
      iris: pick(EYES.slice(0, 7))[0],
      mark: pick(TIES)[0],
    },
    wear: {
      top: piece(top, a, b, pick(['uni', 'ringel', 'punkte', 'karo', 'sterne', 'herzen', 'wellen'])),
      bottom: piece(pick(['kurz', 'lang', 'rock']), c, b),
      shoes: piece(pick(['turnschuh', 'turnschuh', 'stiefel', 'sandale', 'socken', 'nichts']), d, b, 'ringel'),
      hat: piece(rare(0.35, 'hat'), d, a),
      eyewear: piece(rare(0.28, 'eyewear'), pick(TIES)[0], '#FFD24A'),
      ear: piece(rare(0.24, 'ear'), pick(TIES)[0], '#FFFFFF'),
      neck: piece(rare(0.3, 'neck'), d, '#FFFFFF', 'punkte'),
    },
    voice: { timbre: pick(TIMBRES.slice(0, 7))[0], pitch: 230 + Math.round(Math.random() * 230), pace: 1.05 },
  });
}

/** How the sea has left somebody: green hair, two different socks, and a fish in the hood. */
export function washed() {
  const r = surprise();
  r.hair = pick(['struppig', 'wellen', 'locken']);
  r.colours.hair = '#2FA58C';
  Object.assign(r.wear.top, { kind: 'kapuze', a: pick(['#4FA7E0', '#FFC93C', '#E2574C']), b: '#FFF3C4', print: 'uni' });
  Object.assign(r.wear.bottom, { kind: 'kurz', a: '#8A5A3C', b: '#6B4530', print: 'uni' });
  Object.assign(r.wear.shoes, { kind: 'socken', a: '#E2574C', b: '#A6CF5F', print: 'ringel' });
  for (const place of ['hat', 'eyewear', 'neck', 'ear']) r.wear[place].kind = 'nichts';
  return r;
}
