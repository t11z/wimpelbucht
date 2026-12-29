/*
 * What somebody thinks of a house. Everything here asks the plan alone: who would move in, what the
 * builder has to say, and what the house would cost. No graphics, so each rule can be tested.
 */

import { windowsOf } from './defaults.js';
import { BORDERS, field, keyOf, LEVELS, N, OPEN, parse, roomKey, SHUT, sidesOf, WAY } from './plan.js';
import { needsStair, roofsOf } from './shape.js';

/** Panes behind one pattern of windows. */
const PANES = { keins: 0, eins: 1, zwei: 2, breit: 1, rund: 1, erker: 1 };
const OUTSIDE = new Set(['ground', 'air', 'terrace', 'roof']);

/** Everything that is asked for more than once, counted in one go. */
export function facts(plan) {
  const out = {
    rooms: plan.rooms().length,
    doors: 0,
    porches: 0,
    balconies: 0,
    loggias: 0,
    windows: 0,
    portholes: 0,
    bays: 0,
    stairs: 0,
    halls: 0,
    terraces: 0,
    yards: 0,
    open: 0,
    walls: 0,
    high: Math.max(...plan.high),
    roofs: roofsOf(plan),
  };
  for (const key of BORDERS) {
    const context = plan.context(key);
    if (!context) continue;
    const state = plan.of(key);
    if (context === 'above') {
      if (state === WAY) out.stairs += 1;
      if (state === OPEN) out.halls += 1;
    } else if (context === 'sky') {
      if (state === WAY) out.terraces += 1;
      if (state === OPEN) out.yards += 1;
    } else if (OUTSIDE.has(context)) {
      out.walls += 1;
      if (state === SHUT) {
        const pattern = context === 'roof' && windowsOf(plan, key) !== 'keins' ? 'rund' : windowsOf(plan, key);
        out.windows += PANES[pattern];
        if (pattern === 'rund') out.portholes += 1;
        if (pattern === 'erker') out.bays += 1;
      } else if (state === OPEN) out.open += 1;
      if (context === 'ground' && state === WAY) out.doors += 1;
      if (context === 'ground' && state === OPEN) out.porches += 1;
      if (context === 'air' && state === WAY) out.balconies += 1;
      if (context === 'air' && state === OPEN) out.loggias += 1;
    }
  }
  for (let k = 0; k < N; k += 1) for (let i = 0; i < N; i += 1) if (needsStair(plan, i, k)) out.stairs += 1;
  out.things = {};
  for (const t of plan.things) out.things[t.what] = (out.things[t.what] ?? 0) + 1;
  return out;
}

/** Is the left half the mirror image of the right one? */
export function even(plan) {
  const flip = (key) => {
    const { axis, i, k, j } = parse(key);
    return keyOf(axis, axis === 'x' ? N - i : N - 1 - i, k, j);
  };
  for (let k = 0; k < N; k += 1) if (plan.high[field(0, k)] !== plan.high[field(N - 1, k)]) return false;
  return BORDERS.every((key) => {
    const context = plan.context(key);
    if (!context) return true;
    if (plan.of(key) !== plan.of(flip(key))) return false;
    return !OUTSIDE.has(context) || plan.of(key) !== SHUT || windowsOf(plan, key) === windowsOf(plan, flip(key));
  });
}
/** Three rooms in a row with no wall between them. */
const track = (plan) => {
  for (let j = 0; j < LEVELS; j += 1)
    for (let n = 0; n < N; n += 1) {
      if ([1, 2].every((i) => plan.context(keyOf('x', i, n, j)) === 'room' && plan.of(keyOf('x', i, n, j)) === OPEN))
        return true;
      if ([1, 2].every((k) => plan.context(keyOf('z', n, k, j)) === 'room' && plan.of(keyOf('z', n, k, j)) === OPEN))
        return true;
    }
  return false;
};
const together = (plan, ...list) =>
  plan.things.some((t) =>
    list.every((what) => plan.things.some((o) => o.what === what && o.i === t.i && o.k === t.k && o.j === t.j)),
  );

/** Who would move in, and when. "wish" is what they ask for, "glad" what they say once they have it. */
export const WISHES = [
  {
    id: 'mimi',
    voice: { pitch: 520, pace: 0.8, timbre: 'soft' },
    name: 'Mimi',
    wish: 'Ähm ... nur ein Zimmer, wenn es geht. In großen Häusern höre ich immer mich selbst.',
    glad: 'Ich glaube ... das ist genau richtig. Man hört sogar den Tee.',
    test: (p, f) => f.rooms === 1,
  },
  {
    id: 'theo',
    voice: { pitch: 131, pace: 0.7, timbre: 'round' },
    name: 'Theo',
    wish: 'Drei Zimmer und keine Treppe. Vor hundert Jahren hatte ich eine. Ich war nie oben.',
    glad: 'Alles auf einer Höhe. Ich mache mich gleich auf den Weg. Rechne im Frühling mit mir.',
    test: (p, f) => f.rooms >= 3 && !f.stairs,
  },
  {
    id: 'gigi',
    voice: { pitch: 300, pace: 0.85, timbre: 'soft' },
    name: 'Gigi',
    wish: 'Eine Halle über zwei Stockwerke. Sitzen kann ich überall. Aufstehen nirgends.',
    glad: 'Hier darf der Kopf mit hinein. Ich stelle einen Efeu daneben, dann wachsen wir um die Wette.',
    test: (p, f) => f.halls > 0,
  },
  {
    id: 'luna',
    voice: { pitch: 262, pace: 0.82, timbre: 'round' },
    name: 'Luna',
    wish: 'Eine Kuppel. Wo fängt bei einem runden Dach eigentlich oben an?',
    glad: 'Nun ist auch drinnen ein wenig Himmel. Wem gehört er jetzt?',
    test: (p, f) => f.roofs.some((r) => r.form === 'kuppel'),
  },
  {
    id: 'knurr',
    voice: { pitch: 185, pace: 0.95, timbre: 'gruff' },
    name: 'Käpt’n Knurr',
    wish: 'Drei Bullaugen, potz Fischgräte! Durch eckige Fenster sieht das Meer so zahm aus.',
    glad: 'Bei meinem Dreispitz, ein Schiff! Nur etwas weit oben am Strand.',
    test: (p, f) => f.portholes >= 3,
  },
  {
    id: 'okto',
    voice: { pitch: 330, pace: 1.05, timbre: 'round' },
    name: 'Okto',
    wish: (f) => `Genau acht Fenster, dann malt jeder Arm ein anderes Bild. Ich zähle ${f.windows}.`,
    glad: 'Acht! Zwei Arme malen, drei winken, zwei halten die Farbe, und einer sucht den Pinsel.',
    test: (p, f) => f.windows === 8,
  },
  {
    id: 'pixel',
    voice: { pitch: 720, pace: 1.1, timbre: 'beep' },
    name: 'Pixel',
    wish: 'Links genau wie rechts, mit mindestens drei Zimmern. Alles andere müsste ich gerade rücken.',
    glad: 'Piep! Abweichung: null. So schön war noch keine Null.',
    test: (p, f) => f.rooms >= 3 && even(p),
  },
  {
    id: 'funki',
    voice: { pitch: 247, pace: 1.15, timbre: 'gruff' },
    name: 'Funki',
    wish: 'Klinker! Überall Klinker! Holz hatte ich schon mal. Ha... hatschi!',
    glad: 'Klinker! Hier darf ich niesen, so laut ich will! HATSCHI!',
    test: (p) => p.rooms().every((r) => p.wish('stoff', roomKey(...r)) === 'klinker'),
  },
  {
    id: 'nimbi',
    voice: { pitch: 392, pace: 0.88, timbre: 'soft' },
    name: 'Nimbi',
    wish: 'Ein Dach zum Draufstehn hätt ich gern. Da sind die Wolken nicht so fern.',
    glad: 'Hier oben weht’s, hier oben geht’s. Oh. Das hat sich gereimt.',
    test: (p, f) => f.terraces > 0,
  },
  {
    id: 'kiki',
    voice: { pitch: 554, pace: 1.25, timbre: 'reedy' },
    name: 'Kiki',
    wish: 'Einen Balkon! Oder eine Loggia! Loggia! Hast du das gehört? Loggia!',
    glad: 'Von hier hört mich die ganze Bucht! Guten Morgen, Bucht! Loggia!',
    test: (p, f) => f.balconies + f.loggias > 0,
  },
  {
    id: 'lotte',
    voice: { pitch: 196, pace: 1.2, timbre: 'round' },
    name: 'Lotte',
    wish: 'Ein Zimmer ohne Dach. Dann kann mir die Decke nicht auf den Kopf fallen! Haha!',
    glad: 'Kein Dach! Da ist ja noch Luft nach oben! Haha! Luft! Nach oben!',
    test: (p, f) => f.yards > 0,
  },
  {
    id: 'suri',
    voice: { pitch: 415, pace: 1.1, timbre: 'reedy' },
    name: 'Suri',
    wish: 'Drei Stockwerke. Von ganz oben sieht man mehr Spuren.',
    glad: 'Dahinten geht jemand. Er geht einfach so. Verdächtig.',
    test: (p, f) => f.high === 3,
  },
  {
    id: 'flora',
    voice: { pitch: 350, pace: 1.15, timbre: 'bright' },
    name: 'Flora',
    wish: 'Zwei Haustüren. Eine zum Losgehen und eine, falls ich etwas vergessen habe.',
    glad: 'Aha! Vorne raus und hinten wieder rein. Das spart mir jeden Tag eine Hausecke.',
    test: (p, f) => f.doors >= 2,
  },
  {
    id: 'zipp',
    voice: { pitch: 440, pace: 1.3, timbre: 'bright' },
    name: 'Zipp',
    wish: 'Drei Zimmer am Stück und keine Wand dazwischen. Zack, Rennbahn!',
    glad: 'Elf Meter! Und zack, zurück! Zweiundzwanzig! Und zack!',
    test: track,
  },
  {
    id: 'sputnik',
    voice: { pitch: 294, pace: 1.05, timbre: 'bright' },
    name: 'Sputnik',
    wish: 'Eine Zipfelmütze als Dach. Roger, das ist eine Antenne.',
    glad: 'Antenne steht. Haus an Mannschaft: Alle an Bord? Roger.',
    test: (p, f) => f.roofs.some((r) => r.form === 'zipfel'),
  },
  {
    id: 'bolle',
    voice: { pitch: 138, pace: 0.85, timbre: 'warm' },
    name: 'Bolle',
    wish: 'Herd und Tisch in einem Zimmer. Kuchen verreist nicht gern.',
    glad: 'Vom Ofen zum Tisch sind es zwei Schritte. Das hält jeder Kuchen aus.',
    test: (p) => together(p, 'herd', 'tisch'),
  },
  {
    id: 'quibbel',
    voice: { pitch: 311, pace: 1.2, timbre: 'gruff' },
    name: 'Quibbel',
    wish: 'Eine Badewanne. Meine habe ich weggezaubert. Das Wasser leider nicht.',
    glad: 'Abrakahoppla, eine Wanne! Ich fasse sie nicht an. Jedenfalls nicht mit dem Zauberstab.',
    test: (p, f) => (f.things.wanne ?? 0) > 0,
  },
  {
    id: 'hugo',
    voice: { pitch: 220, pace: 1, timbre: 'warm' },
    name: 'Hugo',
    wish: 'Drei Truhen oder Schränke. Für den Anfang. Ich habe eine Liste.',
    glad: 'Drei! Ich setze sie auf die Liste der Sachen, in die andere Sachen kommen.',
    test: (p, f) => (f.things.truhe ?? 0) + (f.things.schrank ?? 0) >= 3,
  },
];

/** What Bodo remarks, the first that fits and has not been said yet. "from" is the plan before the change. */
export const REMARKS = [
  {
    id: 'stair-house',
    test: (p, f) => f.high === 3 && f.rooms === 3 && p.high.filter(Boolean).length === 1,
    text: 'Drei Stockwerke und auf jedem ein Zimmer. Du wohnst in einer Treppe.',
  },
  {
    id: 'fort',
    test: (p, f) => f.doors >= 5 && !f.windows,
    text: 'Fünf Türen und kein Fenster. Erwartest du jemanden, oder versteckst du dich?',
  },
  {
    id: 'dark',
    test: (p, f) => !f.windows && !f.open && f.rooms > 1,
    text: 'Kein einziges Fenster. Ich hoffe, du magst Überraschungen.',
  },
  {
    id: 'umbrella',
    test: (p, f) => f.rooms === 1 && f.porches >= 3,
    text: 'Eine Wand weniger, und es wäre ein Schirm.',
  },
  {
    id: 'full',
    test: (p, f) => f.rooms === 27,
    text: 'Siebenundzwanzig Zimmer. Nächster Schritt: jemanden finden, der fegt.',
  },
  { id: 'soup', test: (p) => together(p, 'herd', 'wanne'), text: 'Badewanne neben dem Herd. Du wirst mitgekocht.' },
  {
    id: 'chimney',
    test: (p, f) => f.things.herd > 0,
    text: 'Herd drin, Schornstein drauf. Den Schritt habe ich dir abgenommen.',
  },
  {
    id: 'piano',
    test: (p) => p.things.some((t) => t.what === 'klavier' && t.j === 2),
    text: 'Ein Klavier unterm Dach. Schritt eins: Ich habe Rücken.',
  },
  { id: 'cap', test: (p, f) => f.roofs.some((r) => r.form === 'zipfel'), text: 'Das Haus trägt Mütze. Friert es?' },
  {
    id: 'dome',
    test: (p, f) => f.roofs.some((r) => r.form === 'kuppel'),
    text: 'Eine Kuppel. Da rollt der Schnee von allein herunter. Auf dich, wenn du gerade gehst.',
  },
  {
    id: 'glass',
    test: (p, f) => f.roofs.some((r) => r.form === 'glas'),
    text: 'Hinter so hohen Wänden wird es finster. Da nehme ich Glas. Schritt zwei: Putzen.',
  },
  { id: 'yard', test: (p, f) => f.yards > 0, text: 'Ein Zimmer ohne Dach. Sehr hell. Bei Regen sehr nass.' },
  { id: 'hall', test: (p, f) => f.halls > 0, text: 'Eine Halle. Oben fehlt jetzt der Boden. Das steht so im Plan.' },
  {
    id: 'loggia',
    test: (p, f) => f.loggias > 0,
    text: 'Eine Loggia. Man sitzt draußen und ist trotzdem drin. Die Möwen sehen das anders.',
  },
  {
    id: 'terrace',
    test: (p, f) => f.terraces > 0,
    text: 'Eine Dachterrasse. Erst das Geländer, dann die Aussicht. In dieser Reihenfolge.',
  },
  {
    id: 'balcony',
    test: (p, f) => f.balconies > 0,
    text: 'Ein Balkon. Er hält. Ich habe zweimal draufgeschaut und einmal draufgestanden.',
  },
  { id: 'porch', test: (p, f) => f.porches > 0, text: 'Eine Veranda. Das ist eine Wand, die frei hat.' },
  { id: 'doors', test: (p, f) => f.doors >= 2, text: 'Zwei Haustüren. Dann weiß der Wind, wo er wieder hinausmuss.' },
  { id: 'bay', test: (p, f) => f.bays > 0, text: 'Ein Erker. Das Haus ist neugierig geworden.' },
  {
    id: 'beds',
    test: (p, f) => f.things.bett >= 2,
    text: 'Zwei Betten. In einem schnarcht immer einer. Das ist Baugesetz.',
  },
  {
    id: 'tall',
    test: (p, f) => f.high === 3,
    text: 'Drei Stockwerke. Wer oben den Schlüssel vergisst, hat Sport gemacht.',
  },
  {
    id: 'first',
    test: (p, f, from) => from && f.rooms > from.rooms().length,
    text: 'Ein Zimmer mehr. Das Dach habe ich gleich mitgenommen, es passt noch.',
  },
  {
    id: 'less',
    test: (p, f, from) => from && f.rooms < from.rooms().length,
    text: 'Abreißen ist auch Bauen. Nur rückwärts.',
  },
];

/* ------------------------------------------------------------------ what it would cost */

const COLOURS = {
  creme: 'Creme',
  mint: 'Mint',
  sonne: 'Sonnengelb',
  rosa: 'Rosa',
  himmel: 'Himmelblau',
  lavendel: 'Lavendel',
  apfel: 'Apfelgrün',
  koralle: 'Koralle',
  holz: 'Holzlack',
  tinte: 'Tintenblau',
};
export const GOODS = {
  bretter: ['Bretter', 'Brett', 'von der Baumhausinsel'],
  steine: ['Steine', 'Stein', 'liegen an deinem Strand'],
  klinker: ['Klinker', 'Klinker', 'brennt Bolle nach dem Brot'],
  ziegel: ['Dachziegel', 'Dachziegel', 'brennt Bolle nach dem Brot'],
  schilf: ['Rollen Schilf', 'Rolle Schilf', 'wächst im Watt'],
  glas: ['Scheiben Glas', 'Scheibe Glas', 'aus Flaschen, in denen keine Post war'],
  wolle: ['Knäuel Wolle', 'Knäuel Wolle', 'von der Garteninsel'],
  farbe: ['Eimer Farbe', 'Eimer Farbe', 'von Knurrs Kutter'],
};
/** The shopping list: how much of what the house is made of. The same plan always costs the same. */
export function bill(plan) {
  const n = Object.fromEntries(Object.keys(GOODS).map((key) => [key, 0]));
  const paints = new Map();
  for (const key of BORDERS) {
    const context = plan.context(key);
    if (!context) continue;
    const state = plan.of(key);
    const [a, b] = sidesOf(key);
    const room = plan.isRoom(...a) ? a : b;
    if (context === 'sky') {
      if (state === WAY) n.bretter += 6;
      if (state === SHUT) {
        const place = roomKey(...a);
        const form = plan.wish('dach', place);
        if (form === 'zipfel') n.wolle += 6;
        else if (plan.wish('ziegel', place) === 'reet') n.schilf += 2;
        else n.ziegel += 8;
      }
    } else if (context === 'above') n.bretter += [4, 7, 0][state];
    else if (context === 'room') n.bretter += [3, 2, 1][state];
    else {
      const hard = plan.wish('stoff', roomKey(...room)) === 'klinker';
      if (hard && state !== OPEN) n.klinker += 9;
      else n.bretter += [5, 4, 2][state];
      if (state === SHUT)
        n.glas += { keins: 0, eins: 1, zwei: 2, breit: 3, rund: 1, erker: 3 }[
          context === 'roof' && windowsOf(plan, key) !== 'keins' ? 'rund' : windowsOf(plan, key)
        ];
      if (state === WAY) n.glas += 2;
      if (context === 'ground') n.steine += state === SHUT ? 4 : 6;
    }
  }
  for (const room of plan.rooms()) {
    if (plan.wish('stoff', roomKey(...room)) === 'klinker') continue;
    const colour = plan.wish('wand', roomKey(...room)) ?? 'creme';
    paints.set(colour, (paints.get(colour) ?? 0) + 1);
  }
  for (const thing of plan.things) {
    n.bretter += { teppich: 0, sofa: 2, lampe: 1, wanne: 0, herd: 0, pflanze: 0 }[thing.what] ?? 3;
    if (thing.what === 'herd' || thing.what === 'wanne') n.steine += 6;
    n.wolle += { bett: 2, sofa: 3, teppich: 4, tisch: 1, stuhl: 1 }[thing.what] ?? 0;
  }
  const out = Object.entries(n)
    .filter(([, v]) => v)
    .map(([id, count]) => ({ id, count, name: GOODS[id][count === 1 ? 1 : 0], from: GOODS[id][2] }));
  for (const [colour, rooms] of paints)
    out.push({
      id: 'farbe',
      colour,
      count: Math.ceil(rooms / 2),
      name: `Eimer ${COLOURS[colour]}`,
      from: GOODS.farbe[2],
    });
  return out;
}
