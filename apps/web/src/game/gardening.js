/*
 * What one does in the garden and at Gigi's stand: the cards at the lower edge, the pages on the bench,
 * and what the buttons set in motion. ashore.js takes it as the own part of the bay.
 */
import * as rules from '@wimpelbucht/rules/play';
import { STAR } from '../voyage/bench.js';
import { PETALS } from './flowers.js';
import { HIGH, placeOf } from './garden.js';
import { GARDEN } from './mine.js';
import { atPerson, hasTools } from './offers.js';
import { choice, head, swapPanel, tiles } from './panels.js';
import { ware } from './pictures.js';
import { content, store } from './store.js';
import { count, join, nights, SEASONS, stars, text } from './words.js';

const { garden: about } = content;
const SEEDS = about.plants.map(({ seed }) => seed);
const ROW = 'garden-row';
const plantOf = (id) => about.plants.find((plant) => plant.id === id);
const colourOf = (id) => text(about.colours.find((colour) => colour.id === id)).name;
/** "Tulpe in Rot", as soon as one can see it. */
const nameOf = (bed) => {
  const { one } = text(plantOf(bed.plant));
  return bed.colour && rules.colourKnown(content, bed) ? `${one} in ${colourOf(bed.colour)}` : one;
};
/** A short name for what comes of a seed: flowers by their own, all others by what one picks from them. */
const shortOf = ({ fruit, ...plant }) => {
  const { name, one } = text(fruit ? content.goods[Object.keys(fruit)[0]] : plant);
  return name ?? one;
};
const whenOf = (plant) =>
  plantOf(plant)
    .seasons.map((season) => SEASONS[season])
    .join(' und ');
const ALWAYS = 4;
/** So many kinds of seeds lie beside a free bed. All others are in the list. */
const KINDS = 5;
/** What goes into the ground there, as one sees it for a moment. */
const GRAIN = {
  tulipbulb: ['#C98A54', '#9C6236'],
  sunflowerseed: ['#5A5064', '#38303F'],
  dahliatuber: ['#B98058', '#8C5838'],
  helleboreseed: ['#4B4350', '#2D2732'],
  rhubarbroot: ['#C25A5A', '#94393F'],
  brambleroot: ['#8A6242', '#64432B'],
  hazelrod: ['#A5774E', '#7B5433'],
  rosestock: ['#7E9A54', '#5A7438'],
  seedpotato: ['#E0B978', '#B88D4E'],
  peaseed: ['#A9D26A', '#7DA944'],
  tomatoseed: ['#F4DDA0', '#D1B06A'],
  pumpkinseed: ['#FFF1CF', '#DCC79A'],
  kaleseed: ['#6B5A72', '#463A4C'],
};
const EARTH = ['#A2703F', '#83562F'];
const nameOfFlower = (good) => {
  const { plant, colour } = rules.flowerOf(content, good);
  return `${text(plantOf(plant)).one} in ${colourOf(colour)}`;
};
const seasonNow = () => rules.skyOver(content, store.world, content.start.home).season;
/** Is this a colour that nobody can buy, and does the player know? */
const isRare = (bed) => Boolean(bed?.colour) && rules.colourKnown(content, bed) && !about.seeds.includes(bed.colour);
/** What is at hand and would grow now. */
const inTime = () =>
  about.plants
    .filter(({ seed, seasons }) => store.reach[seed] > 0 && seasons.includes(seasonNow()))
    .map(({ seed }) => seed);
/** Flowers that are at hand and that Gigi has not seen yet. */
const fresh = () =>
  rules.flowersOf(content).filter(({ good }) => store.reach[good] > 0 && !store.me.shown.includes(good));

/** Gigi and her stand are one: a word with her, what there is to plant, and the book with a page for every flower. */
export function atStand() {
  const [first, ...more] = fresh();
  const words = first
    ? `Die fehlt noch im Pflanzenbuch: ${nameOfFlower(first.good)}${more.length ? ` und ${more.length === 1 ? 'noch eine' : `${more.length} weitere`}` : ''}.`
    : '';
  const news =
    !store.me.greeted.includes(about.by) && Boolean(rules.homeTalk(content, store.world, store.me, about.by));
  const person = atPerson(about.by, { fresh: news }).buttons;
  const seeds = { act: 'seeds', label: 'Samen und Zwiebeln', say: 'Samen', icon: 'sprout', main: !news && !first };
  const book = { act: 'book', label: 'Pflanzenbuch', say: 'Buch', icon: 'book', main: !news && Boolean(first) };
  const [talk, gift] = person;
  const second = first ? [book, { ...seeds, plain: true }] : [seeds];
  const gifts = gift ? [gift] : [];
  return {
    words,
    buttons: (news ? [talk, ...second, ...gifts] : [...second, ...gifts, { ...talk, plain: true }]).slice(0, 3),
  };
}

/** chapter(): the chapter on the bay, which does what the buttons say. */
export function gardening(game, garden, chapter) {
  const { noise } = game;
  /** Whose hint is open in the plant book, and which plant one was about to dig out although its colour is rare. */
  let asked = null;
  let sure = null;

  const thirsty = () => rules.thirstyIn(content, store.world, store.me.garden);
  const isFlower = (n) => Boolean(store.me.garden.beds[n].colour);
  const ripe = () =>
    Object.entries(store.me.garden.beds)
      .filter(([, bed]) => rules.blooms(content, bed))
      .map(([n]) => Number(n));
  /**
   * What one can draw over the beds: seeds first where a free bed is meant, the can as long as anything is thirsty, and the
   * basket as long as anything is ripe. Whoever does not draw means this bed, or else the nearest one that needs it.
   */
  function toolsAt(n) {
    const { beds } = store.me.garden;
    if (garden.held !== null) return [];
    const [dry, open] = [thirsty(), ripe()];
    const here = placeOf(n);
    const far = (one) => Math.hypot(placeOf(one).x - here.x, placeOf(one).z - here.z);
    const nearest = (some) => some.reduce((a, b) => (far(b) < far(a) ? b : a));
    const seeds = beds[n] ? [] : inTime();
    const waits = rules.parentsOf(content, store.me.garden, n, seasonNow()).length > 0;
    return [
      ...seeds.slice(0, KINDS).map((seed) => ({
        act: `plant:${n}:${seed}`,
        label: `${text(content.goods[seed]).one} pflanzen`,
        say: shortOf(about.plants.find((plant) => plant.seed === seed)),
        ware: seed,
        tool: `bag:${seed}`,
        main: seeds.length === 1 && !waits,
      })),
      ...(dry.length
        ? [{ act: `sprinkle:${nearest(dry)}`, label: 'Gießen', icon: 'can', tool: 'can', main: dry.includes(n) }]
        : []),
      ...(open.length
        ? [
            {
              act: `pluck:${nearest(open)}`,
              label: open.some(isFlower) ? 'Pflücken' : 'Ernten',
              icon: 'basket',
              tool: 'basket',
              main: open.includes(n),
            },
          ]
        : []),
    ];
  }
  function atBed(n) {
    const { garden: mine } = store.me;
    const bed = mine.beds[n];
    const { held } = garden;
    if (held !== null) {
      const back = { act: 'drop', label: 'Zurückstellen', icon: 'shut', plain: true };
      if (held === n)
        return {
          title: `${nameOf(bed)} in der Hand.`,
          words: 'Geh zu einem anderen Beet, dort lässt es sich einsetzen.',
          buttons: [{ act: 'drop', label: 'Doch hier lassen' }],
        };
      return {
        title: `${nameOf(mine.beds[held])} in der Hand.`,
        buttons: [
          { act: `put:${n}`, label: bed ? 'Plätze tauschen' : 'Hier einsetzen', icon: 'sprout', main: true },
          back,
        ],
      };
    }
    if (!bed) {
      const parents = rules.parentsOf(content, mine, n, seasonNow());
      const seeds = SEEDS.filter((seed) => store.reach[seed] > 0);
      const names = [...new Set(parents.map(({ plant }) => text(plantOf(plant)).many))];
      const words = parents.length
        ? `Ringsum blühen ${join(names)}. Bleibt das Beet frei, wächst hier über Nacht vielleicht etwas Eigenes.`
        : seeds.length
          ? ''
          : 'Ein freies Beet. Samen, Zwiebeln und Saatkartoffeln hat Gigi, vorn am Steg.';
      // What grows now lies there. For everything else there is the list.
      const now = inTime().length;
      const buttons = [
        ...toolsAt(n),
        ...(seeds.length > Math.min(now, KINDS)
          ? [
              now
                ? { act: `choose:${n}`, label: 'Alle Samen', say: 'Mehr', icon: 'list', plain: true }
                : {
                    act: `choose:${n}`,
                    label: 'Etwas pflanzen',
                    say: 'Pflanzen',
                    icon: 'sprout',
                    main: !parents.length,
                  },
            ]
          : []),
      ];
      return { words, buttons };
    }
    const more = { act: `bed:${n}`, label: 'Mehr', icon: 'list', plain: true };
    const tools = toolsAt(n);
    if (rules.blooms(content, bed)) {
      const { fruit } = plantOf(bed.plant);
      const title = `${nameOf(bed)}${fruit ? `: ${count(...Object.entries(fruit)[0])}` : ' blüht.'}`;
      return { title, buttons: [...tools, more] };
    }
    if (!rules.growsNow(content, bed, seasonNow())) {
      // Making room for the season takes one touch per bed. What is dug out can be planted again next year.
      const seeds = isRare(bed) ? [] : inTime();
      const renew =
        seeds.length === 1
          ? [
              {
                act: `renew:${n}:${seeds[0]}`,
                label: `${text(content.goods[seeds[0]]).one} pflanzen`,
                ware: seeds[0],
                main: true,
                asks: true,
              },
            ]
          : seeds.length
            ? [{ act: `choose:${n}`, label: 'Neu bepflanzen', icon: 'sprout', main: true, asks: true }]
            : [];
      const words = `Weiter geht es im ${whenOf(bed.plant)}.${renew.length ? ` Machst du Platz, bekommst du ${count(plantOf(bed.plant).seed, 1)} zurück.` : ''}`;
      return { title: `${nameOf(bed)} ruht.`, words, buttons: [...tools, ...renew, more] };
    }
    const title = `${nameOf(bed)}: ${nights(rules.nightsLeft(content, bed, mine.wet || Boolean(bed.wet)))}.`;
    const words = tools.some(({ tool, main }) => tool === 'can' && main) ? 'Gegossen geht es doppelt so schnell.' : '';
    return { title, words, buttons: [...tools, more] };
  }
  /** Where the next row could be. */
  function atRow() {
    const { price } = content.shop[ROW];
    return {
      title: 'Platz für eine dritte Reihe',
      words: `Sie kostet ${stars(price)}, und du hast ${store.me.stars}.`,
      buttons: [
        { act: 'row', label: 'Reihe anlegen', icon: 'build', main: true, asks: true, off: store.me.stars < price },
      ],
    };
  }

  /* ---------------------------------------------------------------- pages on the bench */

  /** In a bed where something else rests, only what grows now is worth the trouble. */
  const seedPanel = (n) => {
    const taken = Boolean(store.me.garden.beds[n]);
    const mine = Object.fromEntries(
      (taken ? inTime() : SEEDS.filter((seed) => store.reach[seed] > 0)).map((seed) => [seed, store.reach[seed]]),
    );
    return {
      view: `choose ${n}`,
      body: `${head('Was kommt in dieses Beet?', 'Jede Pflanze wächst nur in ihrer Jahreszeit. Davor und danach ruht sie, verwelken kann hier nichts.')}${tiles(
        mine,
        `${taken ? 'renew' : 'plant'}:${n}`,
        (seed) => {
          const { id, seasons } = about.plants.find((plant) => plant.seed === seed);
          return seasons.length === ALWAYS
            ? '<small class="when is-now">Wächst immer</small>'
            : seasons.includes(seasonNow())
              ? '<small class="when is-now">Wächst jetzt</small>'
              : `<small class="when">Wächst im ${whenOf(id)}</small>`;
        },
      )}`,
    };
  };
  function bedPanel(n) {
    const bed = store.me.garden.beds[n];
    if (!bed) return seedPanel(n);
    const { seed, fruit } = plantOf(bed.plant);
    const open = rules.blooms(content, bed);
    const { tint } = about;
    const rare = isRare(bed);
    const cards = [
      choice({
        act: `lift:${n}`,
        picture: ware('field'),
        name: 'Umsetzen',
        words: 'Du nimmst die Pflanze in die Hand und setzt sie in ein anderes Beet. Das macht ihr nichts aus.',
      }),
      ...(open && bed.colour === tint.of
        ? [
            choice({
              act: `tint:${n}`,
              picture: ware(Object.keys(tint.takes)[0]),
              name: 'Mit Schmelzwasser gießen',
              words: 'Weiße Blumen trinken es sehr langsam und bekommen davon eine andere Farbe. Sie bleibt.',
              cost: tint.takes,
            }),
          ]
        : []),
      choice({
        act: `uproot:${n}`,
        picture: ware(seed),
        name: sure === n ? 'Wirklich ausgraben' : 'Ausgraben',
        words:
          sure === n
            ? `Diese Farbe steckt in keiner Tüte. Zurück bekommst du nur ${count(seed, 1)}.`
            : `${count(seed, 1)} kommt zurück ins Lager.${rare ? ' Die Farbe nicht.' : ''}`,
      }),
    ];
    const words = open
      ? fruit
        ? 'Trägt gerade. Was reif ist, wartet.'
        : 'Blüht, bis jemand sie pflückt.'
      : rules.growsNow(content, bed, seasonNow())
        ? 'Wächst gerade.'
        : `Ruht bis zum ${whenOf(bed.plant)}.`;
    return { view: `bed ${n}`, body: `${head(nameOf(bed), words)}<div class="choices">${cards.join('')}</div>` };
  }
  const seedsPanel = () =>
    swapPanel({
      title: 'Gigis Stand',
      verb: 'Tauschen',
      by: about.by,
      lead: 'Welche Farbe herauskommt, steht auf keiner Tüte.',
      foot: '<button type="button" class="act-button" data-do="book">Pflanzenbuch</button>',
    });
  /** Four kinds in nine colours. What has been shown is glued in, what is missing asks for its colour. */
  function bookPanel() {
    const { shown } = store.me;
    const all = rules.flowersOf(content);
    const page = ({ good, colour }) => {
      const name = nameOfFlower(good);
      const worth = about.colours.find(({ id }) => id === colour).stars;
      if (shown.includes(good)) return `<span class="leaf is-in" title="${name}">${ware(good)}</span>`;
      if (store.reach[good] > 0)
        return `<button type="button" class="leaf is-new" data-do="show:${good}" aria-label="${name} zeigen, ${stars(worth)}" title="${name} zeigen">${ware(good)}<b>${worth}${STAR}</b></button>`;
      return `<button type="button" class="leaf${asked === colour ? ' is-asked' : ''}" data-do="hint:${colour}" style="--petal:${PETALS[colour][0][0]};--deep:${PETALS[colour][0][1]}" aria-label="${name} fehlt noch" title="${name}">?</button>`;
    };
    const kinds = about.plants
      .filter(({ fruit }) => !fruit)
      .map(
        (plant) =>
          `<h3>${text(plant).many} <small>${whenOf(plant.id)}</small></h3><div class="leaves">${all
            .filter((flower) => flower.plant === plant.id)
            .map(page)
            .join('')}</div>`,
      );
    const hint = asked
      ? `<p class="gigi"><b>${colourOf(asked)}</b> „${text(about.colours.find(({ id }) => id === asked)).hint}“</p>`
      : '<p class="gigi">Tippe auf ein leeres Feld, dann verrät Gigi etwas über die Farbe.</p>';
    return {
      view: 'book',
      body: `${head('Pflanzenbuch', `${shown.length} von ${all.length} Blumen sind eingeklebt.`)}${kinds.join('')}<div class="acts"><button type="button" class="act-button" data-do="seeds">Samen und Zwiebeln</button></div>`,
      foot: hint,
    };
  }

  /* ---------------------------------------------------------------- what the buttons do */

  const attempt = (action, sound) => chapter().attempt(action, sound);
  /** Beside a bed, on the side that is nearer. What grows there is right in front of one then. */
  function beside(n, far = 0.62) {
    const { walk } = chapter();
    const { x, z } = placeOf(n);
    const way = (one) => Math.hypot(one.x - walk.at.x, one.z - walk.at.z);
    const [stand = null] = [
      { x, z: z - far },
      { x, z: z + far },
    ]
      .filter((one) => walk.terrain.free(one.x, one.z, 0.24))
      .sort((a, b) => way(a) - way(b));
    return { at: { x, z }, stand };
  }
  /** What has been dug out leaves a seed behind, and that falls into the basket. */
  const pulled = (outcome, n) => {
    const { x, y, z } = garden.above(n);
    noise.dig();
    chapter().reaper.shower(outcome, { x, y: y - 0.62, z });
  };
  const DO = {
    choose: (n) => chapter().open(() => seedPanel(Number(n))),
    plant(n, seed) {
      const bed = Number(n);
      chapter().work(
        { do: 'plant', bed, seed },
        ['plant', { ...beside(bed), tone: GRAIN[seed] }],
        ({ ok }) => ok && noise.sow(),
      );
    },
    renew(n, seed) {
      const bed = Number(n);
      chapter().work(
        { do: 'uproot', bed },
        ['lift', { ...beside(bed), rock: (k) => garden.loosen(bed, k) }],
        (outcome, calm) => {
          if (!outcome.ok) return;
          pulled(outcome, bed);
          if (calm) DO.plant(n, seed);
          else attempt({ do: 'plant', bed, seed }, noise.sow);
        },
      );
    },
    /** Without drawing, only this one. */
    sprinkle: (n) => chapter().round.add('can', `bed ${n}`),
    pluck: (n) => chapter().round.add('basket', `bed ${n}`),
    bed(n) {
      sure = null;
      chapter().open(() => bedPanel(Number(n)));
    },
    /** It is dug out, and carried on the head from then on. */
    lift(n) {
      const bed = Number(n);
      chapter().shut();
      chapter().jobs.begin('lift', { ...beside(bed), rock: (k) => garden.loosen(bed, k) }, () => {
        garden.hold(bed);
        noise.pick();
        chapter().changed();
      });
    },
    drop() {
      garden.hold(null);
      noise.put();
      chapter().changed();
    },
    put(n) {
      const [from, to] = [garden.held, Number(n)];
      if (from === null) return;
      garden.held = null;
      if (!attempt({ do: 'shift', bed: from, to }, noise.dig).ok) {
        garden.held = from;
        return;
      }
      garden.settled(to, from);
      chapter().jobs.begin('pat', beside(to));
    },
    /** Very cold water, and only for this one. */
    tint(n) {
      const bed = Number(n);
      const { at, stand } = beside(bed);
      const around = () =>
        Array.from({ length: 22 }, () => ({
          x: at.x + (Math.random() - 0.5) * 0.5,
          y: GARDEN.level + 0.2 + 0.25 * Math.random(),
          z: at.z + (Math.random() - 0.5) * 0.5,
        }));
      chapter().work({ do: 'tint', bed }, ['pour', { at, stand, spots: around }], ({ ok }) => {
        if (!ok) return;
        noise.star();
        garden.splash(bed);
      });
    },
    uproot(n) {
      const bed = store.me.garden.beds[n];
      if (isRare(bed) && sure !== Number(n)) {
        sure = Number(n);
        chapter().open(() => bedPanel(Number(n)));
        return;
      }
      chapter().work(
        { do: 'uproot', bed: Number(n) },
        ['lift', { ...beside(Number(n)), rock: (k) => garden.loosen(Number(n), k) }],
        (outcome) => outcome.ok && pulled(outcome, Number(n)),
      );
    },
    /** The ground is broken up, and all at once there is a whole row. */
    row() {
      const first = placeOf(rules.bedsOf(content, store.me));
      const { walk, reaper } = chapter();
      const half = Math.abs(GARDEN.x - first.x);
      const at = { x: GARDEN.x + Math.min(half, Math.max(-half, walk.at.x - GARDEN.x)), z: first.z };
      chapter().work({ do: 'buy', ware: ROW }, ['dig', { at, stand: { x: at.x, z: at.z - 0.95 } }], ({ ok }) => {
        if (!ok) return;
        noise.build();
        for (let k = -2; k <= 2; k += 1)
          reaper.flurry.burst(
            'crumb',
            { x: GARDEN.x + (k / 2) * half, y: GARDEN.level + 0.1, z: at.z },
            { tone: EARTH, many: 12, wide: 0.7, tall: 0.1, up: 2.6, out: 1, size: 1.4, floor: GARDEN.level + 0.05 },
          );
      });
    },
    seeds: () => chapter().open(seedsPanel),
    book: () => chapter().open(bookPanel),
    hint(colour) {
      asked = colour;
      noise.page();
      chapter().open(bookPanel);
    },
    /** Gigi takes it, looks at it, and in it goes. */
    show(good) {
      const { hand, hands, gained } = chapter();
      const outcome = hand({ do: 'show', good }, hands(about.by), {
        last() {
          noise.star();
          game.actors[about.by].feel('amazed', 3);
          gained(outcome);
        },
      });
    },
  };

  /** A flower jumps up as a whole. Fruit comes out of its plant one by one. */
  function jumps(outcome, n) {
    if (!outcome.ok) return;
    const { x, z } = placeOf(n);
    const flower = isFlower(n);
    chapter().reaper.shower(outcome, { x, y: garden.above(n).y - (flower ? 0.7 : 0.45), z }, { flower });
  }
  /** Beds that need something, as whoever goes round with a tool wants them, see tending.js. give(n): does it. left(): the rest. */
  function* round(beds, give, left, more = {}) {
    const { at } = chapter().walk;
    for (const n of beds) {
      const { x, z } = placeOf(n);
      const low = GARDEN.level + HIGH;
      yield {
        id: `bed ${n}`,
        patch: 'garden',
        x,
        y: low + 0.01,
        z,
        low,
        tall: garden.tall(n),
        far: Math.hypot(x - at.x, z - at.z),
        spot: () => beside(n, 0.7).stand ?? { x, z },
        nod: () => garden.nod(n),
        give: () => give(n),
        last: () => !left().length,
        ...more,
      };
    }
  }
  const beds = () => Array.from({ length: rules.bedsOf(content, store.me) }, (_, n) => n);
  const empty = () => beds().filter((n) => !store.me.garden.beds[n]);
  return {
    DO,
    /** The nearest free bed in which this seed could go. */
    bed(seed) {
      if (!SEEDS.includes(seed) || garden.held !== null) return null;
      const { at } = chapter().walk;
      const far = (n) => Math.hypot(placeOf(n).x - at.x, placeOf(n).z - at.z);
      const [n] = empty().sort((a, b) => far(a) - far(b));
      return n !== undefined && far(n) < 9 ? n : null;
    },
    *things() {
      const beds = rules.bedsOf(content, store.me);
      const needs = garden.held === null && (thirsty().length > 0 || ripe().length > 0);
      const sows = garden.held === null && inTime().length > 0;
      for (let n = 0; n < about.columns * about.most; n += 1) {
        const { x, z } = placeOf(n);
        const body = { x, z, r: 0.5, tall: 1.1 };
        // One walks on empty beds. Only what grows there is pointed at.
        const flat = !store.me.garden.beds[n];
        yield n < beds
          ? {
              id: `bed ${n}`,
              bed: n,
              x,
              z,
              r: 0.95,
              stop: 0.55,
              flat,
              top: flat ? 0.6 : 1.15,
              body,
              patch: needs || (flat && sows) ? 'garden' : null,
              offer: () => atBed(n),
            }
          : { id: 'garden row', x, z, r: 0.95, stop: 0.55, flat, top: 0.6, body, offer: atRow };
      }
    },
    /** The garden as a whole, if p lies in it and there is something for a tool to do. The bed that is nearest is meant. */
    patch(p) {
      if (Math.abs(p.x - GARDEN.x) > GARDEN.wide || Math.abs(p.z - GARDEN.z) > GARDEN.deep) return null;
      const far = (n) => Math.hypot(placeOf(n).x - p.x, placeOf(n).z - p.z);
      const n = beds().reduce((a, b) => (far(b) < far(a) ? b : a));
      if (far(n) > 1.15 || !hasTools(atBed(n))) return null;
      return {
        id: 'garden',
        patch: 'garden',
        bed: n,
        ...placeOf(n),
        r: 0.95,
        stop: 0.55,
        at: p,
        area: { x: GARDEN.x, y: GARDEN.level, z: GARDEN.z, wide: GARDEN.wide, deep: GARDEN.deep },
        offer: () => atBed(n),
      };
    },
    refresh() {
      garden.refresh();
      const season = seasonNow();
      game.shore.stand.dress(season);
      game.actors[about.by].figure.wear(season);
    },
    enter() {
      garden.held = null;
    },
    /** What is thirsty here, for the can. */
    dry: () =>
      round(
        thirsty(),
        (n) => {
          if (!attempt({ do: 'sprinkle', bed: n }).ok) return false;
          noise.water();
          garden.splash(n);
          return true;
        },
        thirsty,
      ),
    /** What is ripe here, for the basket. */
    ripe: () =>
      round(
        ripe(),
        (n) => {
          const outcome = attempt({ do: 'pluck', bed: n });
          jumps(outcome, n);
          return outcome.ok;
        },
        ripe,
      ),
    /** Where this seed could go, for the bag. */
    free: (seed) =>
      SEEDS.includes(seed) && store.reach[seed] > 0
        ? round(
            empty(),
            (n) => {
              if (!attempt({ do: 'plant', bed: n, seed }).ok) return false;
              const { x, z } = placeOf(n);
              noise.pat(1);
              chapter().reaper.flurry.burst(
                'crumb',
                { x, y: GARDEN.level + HIGH, z },
                { tone: EARTH, many: 7, wide: 0.16, tall: 0.04, up: 1.5, out: 0.7, floor: GARDEN.level + HIGH },
              );
              return true;
            },
            empty,
            { tone: GRAIN[seed] },
          )
        : [],
    /** Whoever goes away puts the plant back first. */
    leave() {
      garden.held = null;
      game.actors.you.load = 0;
    },
    move: (t, dt, { here }) =>
      garden.move(t, dt, { here: here?.bed ?? null, child: game.actors.you, wind: game.calm ? 0.4 : game.wind }),
  };
}
