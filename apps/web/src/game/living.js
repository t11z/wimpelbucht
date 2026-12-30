import * as rules from '@wimpelbucht/rules/play';
import { ball, Kit, limb, OPEN, turned } from '../kit.js';
import { drape, heightAt } from '../land.js';
import { feasting } from './feasting.js';
import { DRAGON, LOGS, LUMBER } from './habits.js';
import { burning, draft, FIRE, Hearth, skewer } from './hearth.js';
import { hasMoved } from './offers.js';
import { TONES } from './sites.js';
import { content, store } from './store.js';
import { suppers } from './supper.js';

/** Whoever has a hand free holds a stick over the fire. The others hold a cup, a book or a needle. */
const BAKERS = ['bolle', 'bodo', 'funki', 'hugo', 'pixel'];
const [SNOW, COAL, CARROT, TWIG, BARK, CUT] = [
  ['#FFFFFF', '#DCE4FA'],
  ['#4A4870', '#35335A'],
  ['#F2913D', '#D9762A'],
  ['#8A5633', '#64391C'],
  ['#A56B42', '#7E4C2A'],
  ['#E8B877', '#C48F56'],
];

/** Three balls would have been a snowman. This one has a tail, spikes and small wings. */
function dragon() {
  const kit = new Kit();
  kit
    .add(ball(0.52, 0.44, 0.5, 26), SNOW, { p: [0, 0.32, 0] })
    .add(ball(0.36, 0.36, 0.34, 24), SNOW, { p: [0, 0.86, 0.06] })
    .add(ball(0.33, 0.27, 0.33, 24), SNOW, { p: [0, 1.32, 0.12] });
  kit.add(ball(0.19, 0.13, 0.17, 18), SNOW, { p: [0, 1.24, 0.39] });
  for (const s of [-1, 1]) {
    kit
      .add(ball(0.035, 0.035, 0.03, 10), COAL, { p: [s * 0.13, 1.41, 0.37] })
      .add(ball(0.018, 0.015, 0.02, 8), COAL, { p: [s * 0.06, 1.28, 0.55] });
    kit.add(
      turned(
        [
          [0.06, 0],
          [0.03, 0.12],
          [0.001, 0.24],
        ],
        10,
      ),
      CARROT,
      { p: [s * 0.17, 1.54, 0.06], r: [-14, 0, -s * 16] },
    );
    kit.add(limb([s * 0.28, 0.96, -0.1], [s * 0.86, 1.32, -0.24], 0.024, 0.014, 6), TWIG);
    for (const k of [0.45, 0.75])
      kit.add(
        limb(
          [s * (0.28 + 0.58 * k), 0.96 + 0.36 * k, -0.1 - 0.14 * k],
          [s * (0.34 + 0.6 * k), 0.68 + 0.28 * k, -0.12 - 0.14 * k],
          0.014,
          0.008,
          5,
        ),
        TWIG,
      );
    kit.add(ball(0.15, 0.1, 0.2, 14), SNOW, { p: [s * 0.3, 0.06, 0.36] });
  }
  for (const [n, [y, z, r]] of [
    [1.56, -0.05, 0.075],
    [1.28, -0.2, 0.085],
    [0.98, -0.29, 0.095],
    [0.6, -0.46, 0.1],
  ].entries())
    kit.add(
      turned(
        [
          [r, 0],
          [r * 0.55, r],
          [0.001, r * 2.1],
        ],
        10,
      ),
      SNOW,
      { p: [0, y, z], r: [-40 - n * 14, 0, 0] },
    );
  let [x, y, z] = [0, 0.2, -0.45];
  for (let n = 0; n < 6; n += 1) {
    const r = 0.24 - n * 0.032;
    kit.add(ball(r, r * 0.9, r, 16), SNOW, { p: [x, y, z] });
    [x, y, z] = [x + 0.1 + n * 0.025, Math.max(0.05, y - 0.045), z - 0.2 + n * 0.035];
  }
  const mesh = kit.mesh([0, 0, 0], OPEN);
  mesh.rotation.y = -0.5;
  return mesh;
}
/** A pile of logs, a block to work on, and next to it something that will be something else. */
function lumber() {
  const kit = new Kit();
  const round = (p, r = 0.13, long = 1.1) => {
    kit.add(limb([p[0] - long / 2, p[1], p[2]], [p[0] + long / 2, p[1], p[2]], r, r, 12), BARK);
    for (const s of [-1, 1])
      kit.add(
        turned(
          [
            [r * 0.9, 0],
            [r * 0.86, 0.01],
            [0.001, 0.012],
          ],
          14,
        ),
        CUT,
        { p: [p[0] + (s * long) / 2 + s * r * 0.62, p[1], p[2]], r: [0, 0, -s * 90] },
      );
  };
  for (const [z, y] of [
    [-0.42, 0.12],
    [-0.15, 0.12],
    [0.12, 0.12],
    [-0.28, 0.35],
    [-0.01, 0.35],
    [-0.15, 0.57],
  ])
    round([-0.35 + ((z * 7) % 0.08), y, z - 0.35]);
  kit
    .add(
      turned(
        [
          [0.25, 0],
          [0.215, 0.06],
          [0.225, 0.4],
          [0.2, 0.42],
          [0.001, 0.42],
        ],
        18,
      ),
      BARK,
      { p: [0.62, 0, 0.1] },
    )
    .add(
      turned(
        [
          [0.195, 0.424],
          [0.001, 0.426],
        ],
        18,
      ),
      CUT,
      { p: [0.62, 0, 0.1] },
    );
  kit.add(limb([0.62, 0.45, 0.02], [0.62, 0.45, 0.2], 0.055, 0.05, 9), CUT);
  draft(kit, [1.5, 0, -0.45]);
  return kit.mesh([0, 0, 0], OPEN);
}

/** chapter(): the bay, once it is there. */
export function living(game, chapter) {
  const { shore, actors } = game;
  const hearth = new Hearth(TONES);
  const [snow, wood] = [dragon(), lumber()];
  snow.position.set(DRAGON.x, heightAt(DRAGON.x, DRAGON.z), DRAGON.z);
  wood.position.set(LUMBER.x, heightAt(LUMBER.x, LUMBER.z), LUMBER.z);
  wood.rotation.y = LUMBER.turn;
  drape(wood.geometry, LUMBER);
  drape(snow.geometry, { ...DRAGON, turn: snow.rotation.y });
  shore.land.add(hearth.group, snow, wood);
  const supper = suppers(game, hearth, chapter);
  const feast = feasting(game, chapter);
  const sticks = new Map();
  let cracks = 0;
  /** The first time somebody sits down with a stick, it is cut to the length of the arm. */
  function stick(who) {
    if (!sticks.has(who)) {
      const { figure } = actors[who];
      actors[who].palm();
      const mesh = skewer(actors[who].reaches).mesh([0, 0, 0], OPEN);
      const [x, , z] = figure.grip ?? [0, 0, 6];
      mesh.position.set(x, 0, z - 6);
      figure.armR.add(mesh);
      sticks.set(who, mesh);
    }
    return sticks.get(who);
  }

  return {
    hearth,
    DO: { ...supper.DO, ...feast.DO },
    *things() {
      yield* supper.things();
      yield* feast.things();
    },
    enter: feast.enter,
    leave: feast.leave,
    /** Is there a fire tonight? */
    refresh() {
      const { world } = store;
      const { season } = rules.skyOver(content, world, content.start.home);
      const fire = burning(content, world);
      const who = fire.lit
        ? Object.keys(actors).filter((one) => rules.whereabouts(content, world, one)?.habit === 'fire')
        : [];
      hearth.look({ ...fire, who });
      supper.refresh();
      feast.refresh();
      shore.camp.leave(hasMoved('flora'));
      shore.lend(feast.lamp ?? (hearth.bright ? { x: FIRE.x, y: heightAt(FIRE.x, FIRE.z) + 0.75, z: FIRE.z } : null));
      chapter().terrain.put('vacant', {
        circles: shore.vacant.show(Object.values(world.players).map(({ lot }) => lot)),
      });
      snow.visible = season === 'winter' && game.weather.lying(content.start.home) > 0.8;
      chapter().terrain.put('living', {
        circles: [
          ...hearth.solid.circles,
          ...supper.solid,
          ...feast.solid,
          ...LOGS,
          ...(snow.visible ? [{ ...DRAGON, r: 0.6 }] : []),
        ],
      });
    },
    move(t, dt) {
      hearth.move(t, dt, game.wind);
      supper.move(t, dt);
      if (hearth.power > 0.5 && t > cracks) {
        cracks = t + 0.1 + Math.random() ** 3 * 1.5;
        const far = Math.hypot(actors.you.at.x - FIRE.x, actors.you.at.z - FIRE.z);
        if (far < 13) game.noise.crackle(1 - far / 13);
      }
      for (const who of BAKERS) {
        const one = chapter().folk.here.get(who);
        // Whoever has a bowl on the knees needs both hands.
        const holds = Boolean(one) && one.plan.habit === 'fire' && one.seat > 0.9 && !one.track && !store.home.pot;
        if (!holds && !sticks.has(who)) continue;
        stick(who).visible = holds;
        actors[who].give = holds ? 0.94 : 0;
      }
      feast.move(t, dt);
    },
  };
}
