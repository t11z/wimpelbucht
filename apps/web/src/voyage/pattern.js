/*
 * The looks of a child as a short code, its sewing pattern: it can be written down, passed on and
 * put in somewhere else. The lists here only ever grow at their end and never change their order,
 * because a code that somebody has kept has to stay readable. What a child is called is not in it.
 */
import { child } from '../recipes.js';

/** No I, L, O and U: they are read as 1, 1, 0 and V. */
const SIGNS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** Every code of a figure begins with it. Should the order below ever have to change, the next one takes another letter. */
const FIRST = 'F';

const SKIN = [
  '#FBDCC4',
  '#F6CDA8',
  '#EFBE92',
  '#E0A878',
  '#CD8F62',
  '#B47850',
  '#96603F',
  '#7A4A32',
  '#5F3A2A',
  '#472B22',
];
const HAIR = [
  '#241A20',
  '#3F2A24',
  '#6B3E26',
  '#9A6236',
  '#D9A24E',
  '#F2CB62',
  '#FBE7B8',
  '#B4522A',
  '#D8622C',
  '#B9BCCB',
  '#E0527B',
  '#8E5BD0',
  '#3E7FD6',
  '#2FA58C',
];
const IRIS = ['#4A2E1E', '#7A4B26', '#A9702E', '#5E8C3F', '#3F9A84', '#3F7FC4', '#7D93B8', '#8557B8'];
const CLOTH = [
  '#FFFFFF',
  '#FFF3C4',
  '#FFD24A',
  '#F2943A',
  '#E2574C',
  '#E0527B',
  '#F7A8C4',
  '#CDB4F2',
  '#A978E0',
  '#4F5FCC',
  '#4FA7E0',
  '#9BDCF2',
  '#27BFB0',
  '#4BAA6B',
  '#A6CF5F',
  '#8A5A3C',
  '#8FA3BF',
  '#3A3350',
  '#FFE9C2',
  '#FFC93C',
  '#4F7FCC',
  '#3A6FC4',
  '#FFE1EA',
  '#FF9CC4',
  '#FFE1EE',
  '#FFF3E8',
  '#FFC2D4',
  '#FF7FA8',
  '#F0D48A',
  '#F4F1FF',
  '#8C9BF2',
  '#2F2A3C',
  '#D8473C',
  '#7E5BD0',
  '#E0702E',
  '#5B3A2E',
  '#8FC6F5',
  '#8A5633',
  '#E9D3A8',
  '#A78BE8',
  '#FF8A5C',
  '#58CBB6',
  '#7F8CF0',
  '#6B4530',
];
/** [field, bits, what there is]. */
const BODY = [
  ['build', 3, ['schmal', 'birne', 'tonne']],
  ['skull', 4, ['kind', 'kind-breit', 'kind-lang', 'kind-herz', 'kind-eckig', 'kind-pausbacke']],
  [
    'hair',
    5,
    [
      'kurz',
      'struppig',
      'scheitel',
      'locken',
      'afro',
      'pony',
      'lang',
      'wellen',
      'zoepfe',
      'zopf',
      'rasta',
      'bueschel',
      'knoten',
      'dutt',
      'irokese',
      'stoppel',
      'keine',
    ],
  ],
  ['eyes', 4, ['rund', 'gross', 'mandel', 'muede', 'knopf']],
  ['pupils', 3, ['rund', 'stern', 'herz']],
  ['lashes', 1, [false, true]],
  ['brows', 3, ['normal', 'dick', 'keine']],
  ['snout', 4, ['flach', 'himmel', 'knubbel', 'breit', 'spitz', 'hoecker']],
  ['cheeks', 4, ['rot', 'punkte', 'kreise', 'pflaster', 'keine']],
  ['teeth', 4, ['keine', 'luecke', 'hase', 'zahn', 'spange']],
];
const DYES = [
  ['fur', 5, SKIN],
  ['hair', 5, HAIR],
  ['iris', 5, IRIS],
  ['mark', 6, CLOTH],
];
const PRINTS = ['uni', 'ringel', 'punkte', 'karo', 'sterne', 'herzen', 'wellen'];
/** What there is to wear. A piece that everybody has to wear stands without "nichts". */
const WEAR = {
  top: ['shirt', 'pulli', 'kapuze', 'weste', 'mantel', 'matrose', 'latz', 'kleid'],
  bottom: ['kurz', 'lang', 'rock', 'tutu'],
  shoes: ['nichts', 'turnschuh', 'stiefel', 'sandale', 'socken', 'hasen'],
  mask: ['nichts', 'hase', 'spitz', 'fuehler', 'kiemen', 'einhorn', 'geweih'],
  hat: ['nichts', 'kappe', 'pudel', 'stroh', 'suedwester', 'kopftuch', 'schleife', 'blumen', 'papier', 'topf', 'krone'],
  eyewear: ['nichts', 'rund', 'eckig', 'klappe', 'taucher', 'stern'],
  ear: ['nichts', 'hoergeraet', 'implantat', 'ringe', 'muscheln'],
  neck: ['nichts', 'schal', 'tuch', 'fliege', 'muschel', 'umhang'],
  back: ['nichts', 'falter', 'federn', 'drache', 'panzer'],
  tail: ['nichts', 'busch', 'stummel', 'drache', 'flosse'],
};
/** The lists, for the check that nothing in the sewing room is missing here. */
export const KNOWN = {
  body: Object.fromEntries(BODY.map(([name, , list]) => [name, list])),
  dyes: { fur: SKIN, hair: HAIR, iris: IRIS, cloth: CLOTH },
  wear: WEAR,
  prints: PRINTS,
};

/** Writes and reads numbers bit by bit. */
class Bits {
  constructor(signs = '') {
    this.bits = [...signs].flatMap((s) => [16, 8, 4, 2, 1].map((b) => (SIGNS.indexOf(s) & b ? 1 : 0)));
    this.at = 0;
  }
  put(value, size) {
    for (let k = size - 1; k >= 0; k -= 1) this.bits.push(Math.floor(value / 2 ** k) % 2);
  }
  take(size) {
    let value = 0;
    for (let k = 0; k < size; k += 1) value = value * 2 + (this.bits[this.at + k] ?? Number.NaN);
    this.at += size;
    if (Number.isNaN(value)) throw new RangeError('The code is too short');
    return value;
  }
  get text() {
    let out = '';
    for (let i = 0; i < this.bits.length; i += 5)
      out += SIGNS[[0, 1, 2, 3, 4].reduce((n, k) => n * 2 + (this.bits[i + k] ?? 0), 0)];
    return out;
  }
}
/** Two signs that tell whether the others were copied correctly. */
function proof(signs) {
  let rest = 0x2a5;
  for (const s of signs)
    for (const b of [16, 8, 4, 2, 1]) {
      const over = ((rest >> 9) & 1) !== (SIGNS.indexOf(s) & b ? 1 : 0);
      rest = ((rest << 1) & 0x3ff) ^ (over ? 0x233 : 0);
    }
  return SIGNS[rest >> 5] + SIGNS[rest & 31];
}

/** A colour from a list, or else after the last number of the list the colour itself. */
const putColour = (bits, hex, size, list) => {
  const n = list.indexOf(hex.toUpperCase());
  bits.put(n < 0 ? 2 ** size - 1 : n, size);
  if (n < 0) bits.put(Number.parseInt(hex.slice(1), 16), 24);
};
const takeColour = (bits, size, list) => {
  const n = bits.take(size);
  return n === 2 ** size - 1 ? `#${bits.take(24).toString(16).padStart(6, '0').toUpperCase()}` : known(list, n);
};
const known = (list, n) => {
  if (n >= list.length) throw new RangeError('The code is from a later time');
  return list[n];
};
/** What cannot be seen anyway is left out: what is under dungarees, and a hat under a costume. */
const hidden = (wear, place) =>
  (place === 'bottom' && wear.top.kind === 'latz') || (place === 'hat' && (wear.mask?.kind ?? 'nichts') !== 'nichts');

/** The code of a recipe. turn: from where it is looked at, in degrees, if that matters. */
export function codeOf(r, turn = 0) {
  const bits = new Bits();
  for (const [name, size, list] of BODY) bits.put(Math.max(0, list.indexOf(r[name])), size);
  bits.put(Math.min(15, Math.max(0, Math.round((r.size - 1) * 100))), 4);
  for (const [name, size, list] of DYES) putColour(bits, r.colours[name], size, list);
  for (const [place, list] of Object.entries(WEAR)) {
    if (hidden(r.wear, place)) continue;
    const w = r.wear[place];
    const n = Math.max(0, list.indexOf(w?.kind));
    const bare = list[n] === 'nichts';
    if (list[0] === 'nichts') bits.put(bare ? 0 : 1, 1);
    if (bare) continue;
    bits.put(n, 5);
    putColour(bits, w.a, 6, CLOTH);
    putColour(bits, w.b, 6, CLOTH);
    bits.put(Math.max(0, PRINTS.indexOf(w.print)), 3);
  }
  const signs = FIRST + bits.text;
  const degrees = ((Math.round(turn) % 360) + 360) % 360;
  return (signs + proof(signs)).match(/.{1,4}/g).join('-') + (degrees > 10 && degrees < 350 ? `/${degrees}` : '');
}

/** Reads a code: { recipe, turn }, or null if it is none. Small letters, spaces and mistaken signs do no harm. */
export function readCode(text) {
  const [, body, turn] = /^([^/]*)(?:\/\s*(\d{1,3}))?\s*$/.exec(text.trim()) ?? [];
  const signs = (body ?? '')
    .toUpperCase()
    .replace(/[\s\u2010-\u2015\u00AD.-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/U/g, 'V');
  if (
    signs.length < 12 ||
    signs[0] !== FIRST ||
    [...signs].some((s) => !SIGNS.includes(s)) ||
    proof(signs.slice(0, -2)) !== signs.slice(-2)
  )
    return null;
  try {
    const bits = new Bits(signs.slice(1, -2));
    const r = { colours: {}, wear: {} };
    for (const [name, size, list] of BODY) r[name] = known(list, bits.take(size));
    r.size = (100 + bits.take(4)) / 100;
    for (const [name, size, list] of DYES) r.colours[name] = takeColour(bits, size, list);
    for (const [place, list] of Object.entries(WEAR)) {
      if (hidden(r.wear, place)) continue;
      const bare = list[0] === 'nichts' && !bits.take(1);
      r.wear[place] = bare
        ? { kind: 'nichts' }
        : {
            kind: known(list, bits.take(5)),
            a: takeColour(bits, 6, CLOTH),
            b: takeColour(bits, 6, CLOTH),
            print: known(PRINTS, bits.take(3)),
          };
    }
    return { recipe: child(r), turn: Number(turn ?? 0) % 360 };
  } catch {
    return null;
  }
}
