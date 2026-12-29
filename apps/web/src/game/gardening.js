/*
 * What one does in the garden and at Gigi's stand: the cards at the lower edge, the pages on the bench,
 * and what the buttons set in motion. ashore.js takes it as the own part of the bay.
 */
import * as rules from '@wimpelbucht/rules/play';
import { STAR } from '../voyage/bench.js';
import { PETALS } from './flowers.js';
import { placeOf } from './garden.js';
import { GARDEN } from './mine.js';
import { atPerson } from './offers.js';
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
const whenOf = (plant) =>
  plantOf(plant)
    .seasons.map((season) => SEASONS[season])
    .join(' und ');
const ALWAYS = 4;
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
  const isThirsty = (n) => thirsty().includes(n);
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
      const buttons =
        seeds.length === 1
          ? [
              {
                act: `plant:${n}:${seeds[0]}`,
                label: `${text(content.goods[seeds[0]]).one} pflanzen`,
                ware: seeds[0],
                main: !parents.length,
              },
            ]
          : seeds.length
            ? [{ act: `choose:${n}`, label: 'Etwas pflanzen', icon: 'sprout', main: !parents.length }]
            : [];
      return { words, buttons };
    }
    const more = { act: `bed:${n}`, label: 'Mehr', icon: 'list', plain: true };
    if (rules.blooms(content, bed)) {
      const { fruit } = plantOf(bed.plant);
      const { held: out, kind } = chapter().reaper.basket;
      const pluck = {
        act: `pluck:${n}`,
        label: fruit ? `${count(...Object.entries(fruit)[0])} ernten` : 'Pflücken',
        icon: 'basket',
        main: true,
        // Fruit is there to be picked. Whether a flower is, only its gardener knows.
        now: Boolean(fruit) || (out && kind === 'flower'),
      };
      return { title: `${nameOf(bed)}${fruit ? '' : ' blüht.'}`, buttons: [pluck, more] };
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
      return { title: `${nameOf(bed)} ruht.`, words, buttons: [...renew, more] };
    }
    const title = `${nameOf(bed)}: ${nights(rules.nightsLeft(content, bed, mine.wet || Boolean(bed.wet)))}.`;
    if (isThirsty(n))
      return {
        title,
        words: 'Gegossen geht es doppelt so schnell.',
        buttons: [{ act: `sprinkle:${n}`, label: 'Gießen', icon: 'drop', main: true, now: true }, more],
      };
    return { title, buttons: [more] };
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
              picture: ware('meltwater'),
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
    sprinkle: (n) => chapter().can.water(`bed ${n}`),
    /** The one that is meant is picked by hand, with the basket on the other arm. */
    pluck(n) {
      const bed = Number(n);
      const action = { do: 'pluck', bed };
      if (store.can(action)) chapter().reaper.basket.take(kindOf(bed));
      chapter().work(action, ['pick', { at: placeOf(bed), rock: (k) => garden.loosen(bed, k) }], (outcome) =>
        jumps(outcome, bed),
      );
    },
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

  /** Flowers are one thing and fruit is another: only in bloom flowers have seedlings and guests, so nobody picks them by the way. */
  const kindOf = (n) => (store.me.garden.beds[n].colour ? 'flower' : 'crop');
  const ripe = (kind) =>
    Object.entries(store.me.garden.beds)
      .filter(([n, bed]) => rules.blooms(content, bed) && kindOf(n) === kind)
      .map(([n]) => Number(n));
  /** A flower jumps up as a whole. Fruit comes out of its plant one by one. */
  function jumps(outcome, n) {
    if (!outcome.ok) return;
    const { x, z } = placeOf(n);
    const flower = kindOf(n) === 'flower';
    chapter().reaper.shower(outcome, { x, y: garden.above(n).y - (flower ? 0.7 : 0.45), z }, { flower });
  }
  /** Beds that need something, for whoever goes round with the can or the basket. give(n, loud): does it. */
  function* round(beds, high, give, left) {
    const { at } = chapter().walk;
    for (const n of beds) {
      const { x, z } = placeOf(n);
      yield {
        id: `bed ${n}`,
        x,
        y: GARDEN.level + high,
        z,
        far: Math.hypot(x - at.x, z - at.z),
        give: (loud) => give(n, loud),
        last: () => !left().length,
      };
    }
  }
  return {
    DO,
    /** The nearest free bed in which this seed could go. */
    bed(seed) {
      if (!SEEDS.includes(seed) || garden.held !== null) return null;
      const { at } = chapter().walk;
      const free = Array.from({ length: rules.bedsOf(content, store.me) }, (_, n) => n).filter(
        (n) => !store.me.garden.beds[n],
      );
      const far = (n) => Math.hypot(placeOf(n).x - at.x, placeOf(n).z - at.z);
      const [n] = free.sort((a, b) => far(a) - far(b));
      return n !== undefined && far(n) < 9 ? n : null;
    },
    *things() {
      const beds = rules.bedsOf(content, store.me);
      const dry = garden.held === null ? thirsty() : [];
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
              offer: () => atBed(n),
              stand: dry.includes(n) ? () => chapter().can.spot({ x, z }) : null,
            }
          : { id: 'garden row', x, z, r: 0.95, stop: 0.55, flat, top: 0.6, body, offer: atRow };
      }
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
    /** What is thirsty here, for the can. loud: somebody has asked for it, so it is said if it does not work. */
    dry: () =>
      round(
        thirsty(),
        0.18,
        (n, loud) => {
          const action = { do: 'sprinkle', bed: n };
          const { ok } = loud ? attempt(action) : store.act(action);
          if (!ok) return false;
          noise.water();
          garden.splash(n);
          return true;
        },
        thirsty,
      ),
    /** What is ripe here, for the basket: 'flower' or 'crop'. */
    ripe: (kind) =>
      round(
        garden.held === null ? ripe(kind) : [],
        0.5,
        (n) => {
          const outcome = store.act({ do: 'pluck', bed: n });
          jumps(outcome, n);
          return outcome.ok;
        },
        () => ripe(kind),
      ),
    /** Whoever goes away puts the plant back first. */
    leave() {
      garden.held = null;
      game.actors.you.load = 0;
    },
    move: (t, dt, { here }) =>
      garden.move(t, dt, { here: here?.bed ?? null, child: game.actors.you, wind: game.calm ? 0.4 : game.wind }),
  };
}
