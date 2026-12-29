/* Recipes for a start. A recipe is all there is to know about a figure, and it is what gets saved. */

const nothing = () => ({
  top: { kind: 'nichts', a: '#4FA7E0', b: '#FFFFFF', print: 'uni' },
  bottom: { kind: 'nichts', a: '#4F5FCC', b: '#FFD24A', print: 'uni' },
  shoes: { kind: 'nichts', a: '#E2574C', b: '#FFF3E8', print: 'uni' },
  hat: { kind: 'nichts', a: '#FFD24A', b: '#E0527B', print: 'uni' },
  eyewear: { kind: 'nichts', a: '#E0527B', b: '#FFD24A', print: 'uni' },
  neck: { kind: 'nichts', a: '#E2574C', b: '#FFF3E8', print: 'uni' },
});

/** Washed out by the sea: a figure as white as paper. */
export const blank = () => ({
  size: 1,
  belly: 1,
  legs: 1,
  body: 1,
  headSize: 1,
  build: 'birne',
  coat: 'glatt',
  feet: 'pfote',
  skull: 'rund',
  snout: 'keine',
  ears: 'keine',
  horns: 'keine',
  tail: 'keiner',
  back: 'nichts',
  pattern: 'uni',
  faceMark: 'keine',
  bellyMark: false,
  tips: 'keine',
  eyes: 'rund',
  eyeSize: 1,
  pupils: 'rund',
  lashes: false,
  brows: 'normal',
  teeth: 'keine',
  cheeks: 'rot',
  hair: 'keine',
  colours: {
    fur: '#FBFAFF',
    light: '#FFFFFF',
    mark: '#D9DDF0',
    hair: '#D9DDF0',
    horn: '#E9E4F2',
    nose: '#8A86A6',
    iris: '#8C93B8',
  },
  wear: nothing(),
  voice: { pitch: 330, timbre: 'bright', pace: 1.05 },
});

const make = (change, wear = {}) => {
  const r = blank();
  const { colours, voice, ...rest } = change;
  Object.assign(r, rest);
  Object.assign(r.colours, { nose: '#3E2317' }, colours);
  Object.assign(r.voice, voice);
  for (const [place, how] of Object.entries(wear)) Object.assign(r.wear[place], how);
  return r;
};

/** Suggestions, each of them far from the twenty who already live here. */
export const IDEAS = {
  fuchs: make(
    {
      snout: 'fuchs',
      ears: 'spitz',
      tail: 'busch',
      coat: 'flauschig',
      faceMark: 'maske',
      bellyMark: true,
      tips: 'hell',
      skull: 'rund',
      colours: { fur: '#6FA8D8', light: '#FFF6EA', mark: '#35507A', iris: '#E8A33A', hair: '#35507A' },
      voice: { pitch: 370, timbre: 'bright' },
    },
    {
      neck: { kind: 'schal', a: '#FFC845', b: '#FFFFFF', print: 'ringel' },
      shoes: { kind: 'stiefel', a: '#E2574C', b: '#FFF3E8' },
    },
  ),
  kuh: make(
    {
      snout: 'maul',
      ears: 'kuh',
      horns: 'hoerner',
      tail: 'katze',
      build: 'tonne',
      feet: 'huf',
      pattern: 'kuh',
      skull: 'rund',
      colours: { fur: '#FFFFFF', light: '#FFC2CC', mark: '#4A3B55', horn: '#F1DDB4', iris: '#6B4A2B', nose: '#A0506A' },
      faceMark: 'schnauze',
      lashes: true,
      voice: { pitch: 160, timbre: 'warm', pace: 0.85 },
    },
    {
      top: { kind: 'latz', a: '#4F7FCC', b: '#E2574C', print: 'uni' },
      hat: { kind: 'stroh', a: '#F0D48A', b: '#E2574C' },
    },
  ),
  drache: make(
    {
      snout: 'baer',
      ears: 'keine',
      horns: 'zacken',
      tail: 'drache',
      back: 'drache',
      feet: 'krallen',
      build: 'birne',
      bellyMark: true,
      faceMark: 'schnauze',
      teeth: 'zahn',
      eyes: 'gross',
      pupils: 'schlitz',
      colours: { fur: '#A78BE8', light: '#FFE7A8', mark: '#FF8A5C', horn: '#FFF3D6', iris: '#F2B134', nose: '#5B3F9E' },
      voice: { pitch: 210, timbre: 'gruff' },
    },
    { neck: { kind: 'tuch', a: '#37B7A5', b: '#FFFFFF', print: 'punkte' } },
  ),
  hase: make(
    {
      snout: 'stups',
      ears: 'hase',
      tail: 'stummel',
      coat: 'flauschig',
      teeth: 'hase',
      build: 'schmal',
      bellyMark: true,
      tips: 'dunkel',
      skull: 'ei',
      colours: { fur: '#E8D3BC', light: '#FFF8EC', mark: '#A9785A', nose: '#E57F8F', iris: '#4DAA6A' },
      voice: { pitch: 494, timbre: 'soft' },
    },
    {
      top: { kind: 'pulli', a: '#4BAA6B', b: '#FFF3C4', print: 'sterne' },
      bottom: { kind: 'kurz', a: '#8A5633', b: '#5F3A22' },
      shoes: { kind: 'turnschuh', a: '#E2574C', b: '#FFD24A' },
    },
  ),
  mensch: make(
    {
      snout: 'flach',
      ears: 'mensch',
      hair: 'zoepfe',
      faceMark: 'keine',
      cheeks: 'punkte',
      teeth: 'luecke',
      build: 'schmal',
      feet: 'pfote',
      skull: 'rund',
      colours: { fur: '#C98A5E', light: '#E0A67C', mark: '#FFD24A', hair: '#3A2430', iris: '#6B4A2B' },
      voice: { pitch: 400, timbre: 'reedy' },
    },
    {
      top: { kind: 'mantel', a: '#FFC93C', b: '#4F5FCC' },
      bottom: { kind: 'lang', a: '#4F5FCC', b: '#7F8CF0' },
      shoes: { kind: 'stiefel', a: '#27BFB0', b: '#FFFFFF' },
    },
  ),
  ente: make(
    {
      snout: 'ente',
      ears: 'keine',
      tail: 'federn',
      back: 'federn',
      feet: 'watschel',
      build: 'kugel',
      legs: 0.6,
      skull: 'rund',
      hair: 'schopf',
      colours: { fur: '#FFE27A', light: '#FFF6D0', mark: '#F2A93B', horn: '#F58A3C', hair: '#FFD24A', iris: '#4F5FCC' },
      voice: { pitch: 466, timbre: 'reedy' },
    },
    {
      top: { kind: 'matrose', a: '#FFFFFF', b: '#3A6FC4', print: 'uni' },
      hat: { kind: 'papier', a: '#F4F1FF', b: '#E2574C', print: 'ringel' },
    },
  ),
  monster: make(
    {
      snout: 'keine',
      ears: 'elf',
      horns: 'fuehler',
      tail: 'ringel',
      build: 'kugel',
      coat: 'flauschig',
      pattern: 'punkte',
      eyes: 'gross',
      pupils: 'stern',
      teeth: 'hase',
      skull: 'birne',
      legs: 0.7,
      colours: { fur: '#58CBB6', light: '#D7FFF4', mark: '#FF7FA8', iris: '#FFB347', hair: '#FF7FA8' },
      voice: { pitch: 247, timbre: 'round' },
    },
    {
      neck: { kind: 'fliege', a: '#7E5BD0', b: '#FFD24A', print: 'punkte' },
      shoes: { kind: 'hasen', a: '#FFC2D4', b: '#FF7FA8' },
    },
  ),
  einhorn: make(
    {
      snout: 'maul',
      ears: 'spitz',
      horns: 'einhorn',
      tail: 'busch',
      hair: 'lang',
      feet: 'huf',
      lashes: true,
      eyes: 'gross',
      tips: 'dunkel',
      skull: 'ei',
      colours: {
        fur: '#FFF6FB',
        light: '#FFE1EE',
        mark: '#FF9CC4',
        horn: '#FFD66B',
        hair: '#8FC6F5',
        iris: '#7E5BD0',
        nose: '#D88AA8',
      },
      faceMark: 'schnauze',
      voice: { pitch: 311, timbre: 'round' },
    },
    { top: { kind: 'kleid', a: '#37B7A5', b: '#FFD24A', print: 'herzen' } },
  ),
};

/* ------------------------------------------------------------------ the player: a child */

/** Skin, hair and eyes as people have them, from light to dark. */
export const SKINS = [
  ['#FBDCC4', 'Sahne'],
  ['#F6CDA8', 'Pfirsich'],
  ['#EFBE92', 'Hafer'],
  ['#E0A878', 'Honig'],
  ['#CD8F62', 'Zimt'],
  ['#B47850', 'Karamell'],
  ['#96603F', 'Haselnuss'],
  ['#7A4A32', 'Kastanie'],
  ['#5F3A2A', 'Kakao'],
  ['#472B22', 'Bitterschokolade'],
];
export const HAIRS = [
  ['#241A20', 'Schwarz'],
  ['#3F2A24', 'Dunkelbraun'],
  ['#6B3E26', 'Braun'],
  ['#9A6236', 'Hellbraun'],
  ['#D9A24E', 'Dunkelblond'],
  ['#F2CB62', 'Blond'],
  ['#FBE7B8', 'Hellblond'],
  ['#B4522A', 'Kupfer'],
  ['#D8622C', 'Rot'],
  ['#B9BCCB', 'Silber'],
  ['#E0527B', 'Himbeere'],
  ['#8E5BD0', 'Lila'],
  ['#3E7FD6', 'Blau'],
  ['#2FA58C', 'Seetang'],
];
export const EYES = [
  ['#4A2E1E', 'Dunkelbraun'],
  ['#7A4B26', 'Braun'],
  ['#A9702E', 'Bernstein'],
  ['#5E8C3F', 'Grün'],
  ['#3F9A84', 'Petrol'],
  ['#3F7FC4', 'Blau'],
  ['#7D93B8', 'Grau'],
  ['#8557B8', 'Lila'],
];

/** A child in plain clothes. Whatever is not said stays as it is here. */
export function child(change = {}) {
  const r = blank();
  Object.assign(r, {
    human: true,
    build: 'schmal',
    skull: 'kind',
    snout: 'flach',
    ears: 'mensch',
    feet: 'pfote',
    hair: 'kurz',
    cheeks: 'rot',
    teeth: 'keine',
    brows: 'normal',
    size: 1.08,
    legs: 1.02,
    colours: {
      fur: '#E0A878',
      light: '#4FC3B4',
      mark: '#FFD24A',
      hair: '#6B3E26',
      horn: '#FFD24A',
      nose: '#3E2317',
      iris: '#7A4B26',
    },
  });
  Object.assign(r.wear, {
    top: { kind: 'shirt', a: '#4FA7E0', b: '#FFFFFF', print: 'ringel' },
    bottom: { kind: 'kurz', a: '#4F5FCC', b: '#7F8CF0', print: 'uni' },
    shoes: { kind: 'turnschuh', a: '#E2574C', b: '#FFFFFF', print: 'uni' },
  });
  const merge = (to, from) => {
    for (const [k, v] of Object.entries(from))
      if (v && typeof v === 'object') merge((to[k] ??= {}), v);
      else to[k] = v;
    return to;
  };
  return merge(r, change);
}

/** Children to start from, each of them somebody. */
export const CHILDREN = {
  mira: () =>
    child({
      hair: 'zoepfe',
      skull: 'kind',
      cheeks: 'punkte',
      teeth: 'luecke',
      colours: { fur: '#E0A878', hair: '#B4522A', iris: '#5E8C3F', mark: '#FFD24A' },
      wear: {
        top: { kind: 'latz', a: '#4F7FCC', b: '#FFD24A', print: 'uni' },
        shoes: { kind: 'stiefel', a: '#27BFB0', b: '#FFFFFF' },
      },
    }),
  jonte: () =>
    child({
      hair: 'struppig',
      skull: 'kind-breit',
      colours: { fur: '#FBDCC4', hair: '#F2CB62', iris: '#3F7FC4' },
      wear: {
        top: { kind: 'pulli', a: '#4BAA6B', b: '#FFF3C4', print: 'ringel' },
        bottom: { kind: 'kurz', a: '#8A5633', b: '#5F3A22' },
        shoes: { kind: 'turnschuh', a: '#E2574C', b: '#FFFFFF' },
      },
    }),
  ayo: () =>
    child({
      hair: 'afro',
      skull: 'kind-lang',
      colours: { fur: '#5F3A2A', hair: '#241A20', iris: '#4A2E1E' },
      wear: {
        top: { kind: 'shirt', a: '#FFC93C', b: '#E2574C', print: 'sterne' },
        bottom: { kind: 'lang', a: '#37508F', b: '#FFC93C' },
        shoes: { kind: 'turnschuh', a: '#27BFB0', b: '#FFD24A' },
      },
    }),
  lin: () =>
    child({
      hair: 'knoten',
      skull: 'kind',
      lashes: true,
      colours: { fur: '#F6CDA8', hair: '#241A20', iris: '#4A2E1E', mark: '#E2574C' },
      wear: {
        top: { kind: 'matrose', a: '#FFFFFF', b: '#3A6FC4', print: 'uni' },
        bottom: { kind: 'rock', a: '#E2574C', b: '#FFFFFF', print: 'uni' },
        shoes: { kind: 'turnschuh', a: '#3A6FC4', b: '#FFFFFF' },
      },
    }),
  sami: () =>
    child({
      hair: 'locken',
      skull: 'kind-pausbacke',
      brows: 'dick',
      colours: { fur: '#B47850', hair: '#241A20', iris: '#7A4B26' },
      wear: {
        top: { kind: 'mantel', a: '#FFC93C', b: '#4F5FCC', print: 'uni' },
        bottom: { kind: 'lang', a: '#4F5FCC', b: '#7F8CF0' },
        shoes: { kind: 'stiefel', a: '#E2574C', b: '#FFFFFF' },
      },
    }),
  juna: () =>
    child({
      hair: 'rasta',
      skull: 'kind-herz',
      colours: { fur: '#7A4A32', hair: '#241A20', iris: '#4A2E1E', mark: '#E0527B', light: '#FFD24A' },
      wear: {
        top: { kind: 'kleid', a: '#A978E0', b: '#FFFFFF', print: 'punkte' },
        bottom: { kind: 'kurz', a: '#7E5BD0', b: '#7E5BD0' },
        shoes: { kind: 'nichts' },
      },
    }),
};
