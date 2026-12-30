/*
 * Where one votes on the law that holds next: a sheet for each of the two there are to choose from, with a stroke for
 * everybody who wants it, and a box. One chooses on a card, and then a slip of paper goes in. The box stands outside or in
 * a room. It works the same everywhere.
 */
import * as rules from '@wimpelbucht/rules/play';
import { Kit, slab } from '../kit.js';
import { seen } from './drawn.js';
import { votesPanel } from './panels.js';
import { content, store } from './store.js';
import { text } from './words.js';

/** The slip of paper, and the stroke on it. Metres. */
const [SLIP, STROKE] = [
  [0.24, 0.32, 0.012],
  [0.1, 0.03, 0.016],
];
/** In the light and in the shade. */
const [PAPER, INK] = [
  ['#FFFDF4', '#D8D0E6'],
  ['#C03A38', '#8E2440'],
];

function slip() {
  const kit = new Kit();
  kit.add(slab(...SLIP, 0.012, 0.004, 1, 1), PAPER);
  for (const turn of [45, -45]) kit.add(slab(...STROKE, 0.008, 0.002, 1, 1), INK, { r: [0, 0, turn] });
  return kit.mesh();
}

/**
 * isle: whose laws. votes: the place for it out of the pack. ground: what it stands on, a land or a room, which writes on the
 * two sheets. chapter(): where one walks about. counts(): somebody makes the stroke. thanks(words): somebody says something.
 */
export function ballot(game, { isle, votes, ground, chapter, counts, thanks }) {
  const { stage, eye, noise, actors } = game;
  const { you } = actors;
  const about = content.islands[isle];
  const words = text(about).laws;
  const titles = Object.fromEntries(about.laws.map((law) => [law.id, text(law).title]));
  const place = ground.place(votes);
  /** What stands on the sheets until the slip is in the box. */
  let waits = false;
  /** How often somebody has been thanked. */
  let times = 0;

  function look() {
    const [w, h] = stage.size;
    const { points, look: at, ...view } = ground.view(votes.view, w < h);
    eye.show(points, at, { ...view, margins: h < 520 ? [80, 14, 20] : [170, w < 700 ? 14 : 50, 90], pace: 2.2 });
  }
  function refresh() {
    const { law } = store.world.islands[isle];
    if (waits) return;
    const count = rules.votesFor(law);
    ground.poll(law.next.map((id, n) => ({ title: titles[id], votes: count[n] })));
  }

  return {
    thing: {
      id: 'votes',
      ...seen(place),
      stop: 0.35,
      large: true,
      offer: () => ({ buttons: [{ act: 'votes', label: words.box, icon: 'ballot', main: true }] }),
    },
    refresh,
    DO: {
      /** Whoever chooses sees the sheets as well. */
      votes() {
        chapter().open(() => votesPanel(isle));
        game.stageTalk(look);
      },
      async vote(law) {
        const walks = chapter();
        waits = true;
        const outcome = walks.attempt({ do: 'vote', law });
        if (!outcome.ok) {
          waits = false;
          return;
        }
        await walks.scene(look, async () => {
          const { walk } = walks;
          walk.turnTo = Math.atan2(place.body.x - you.at.x, place.body.z - you.at.z);
          noise.page();
          const paper = { thing: slip(), big: 1 };
          await walks.flights.send(
            [paper],
            () => you.palm(),
            () => ground.point(votes.slot),
            { mine: true, wait: 0.5, long: 0.8 },
          );
          waits = false;
          refresh();
          noise.put();
          counts();
          await game.wait(0.7);
          await thanks(words.thanks[(store.world.day + times) % words.thanks.length]);
          game.talk.hush();
          times += 1;
        });
      },
    },
  };
}
