/*
 * Whoever has come with a pack goes home once Okto has painted them: their portraits hang on the island they live on, each in
 * a frame and a place of its own, like the ancestors along the stairs of an old house. Whoever taps on one sees all of them
 * on the bench, just as at Okto's (album.js).
 */
import { PORTRAIT } from '@wimpelbucht/packs/haunts';
import * as THREE from 'three';
import { ball, Kit, limb, slab, VEIL } from '../kit.js';
import { art } from '../packs/art.js';
import { pinned } from '../packs/papers.js';
import { album, before, HALLS, hung } from './album.js';
import { CH, CW, leaf } from './gallery.js';
import { soon } from './shots.js';
import { content } from './store.js';
import { text } from './words.js';

const DEG = Math.PI / 180;
const [WIDE, TALL] = PORTRAIT;
/** How wide a frame is and how far it stands out, and how far above it the nail is. Metres. */
const [RIM, DEEP, NAIL] = [0.042, 0.036, 0.13];
/** No two frames side by side are of the same kind. */
const FRAMES = [
  ['#8E5A34', '#6B3F25', 0.1],
  ['#F0C252', '#CB9532', 0.4],
  ['#FFF6E6', '#D8C8BE', 0.1],
  ['#2FA89A', '#1F8479', 0.2],
  ['#C9574F', '#9E3B3C', 0.2],
];
const [IRON, STRING] = [
  ['#5A5F78', '#3E4258', 0.4],
  ['#EBDCB6', '#BFA97E'],
];
/** Whoever has hung them has never owned a spirit level. Degrees. */
const LEANS = [1.6, -2.2, 0.7, -0.9, 2.4, -1.5, 0.4];
/** One stands so far in front of a portrait and so far beside it, on the lower side, or one would hide it. Metres. */
const [OFF, ASIDE] = [1, 0.72];

function frame(tone) {
  const kit = new Kit();
  const [w, h] = [WIDE / 2 + RIM / 2, TALL / 2 + RIM / 2];
  for (const s of [-1, 1])
    kit
      .add(slab(WIDE + 2 * RIM, RIM, DEEP, 0.008, 0.006, 2), tone, { p: [0, s * h, 0] })
      .add(slab(RIM, TALL, DEEP, 0.008, 0.006, 2), tone, { p: [s * w, 0, 0] })
      .add(limb([0, h + NAIL, -0.004], [s * w * 0.7, h, -0.004], 0.005, 0.005, 5), STRING);
  kit.add(ball(0.016, 0.016, 0.02, 10), IRON, { p: [0, h + NAIL, 0.004] });
  return kit.mesh([0, 0, 0], VEIL);
}

/** island: which one. land: how it looks, see land.js. */
export function ancestors(game, { island: id, land, chapter }) {
  const about = content.islands[id];
  const all = HALLS.get(id) ?? [];
  let chosen = null;
  /** The one that the camera is held in front of. */
  let seen = null;

  const halls = new Map(
    all.map((who, n) => {
      const { at, turn, lean = 0 } = art.islands[id].portraits[who];
      const [s, c] = [Math.sin(turn * DEG), Math.cos(turn * DEG)];
      const group = new THREE.Group();
      group.position.set(...at);
      group.rotation.set(-lean * DEG, turn * DEG, LEANS[n % LEANS.length] * DEG, 'YXZ');
      group.visible = false;
      land.group.add(group);
      const show = pinned(group, { at: [0, 0, 0.004], size: PORTRAIT }, (ctx, w, h) => {
        ctx.scale(w / CW, h / CH);
        leaf(ctx, who, 1);
      });
      const middle = land.spot([at[0], at[2]]);
      const spot = land.spot([at[0] + s * OFF - c * ASIDE, at[2] + c * OFF + s * ASIDE]);
      return [
        who,
        {
          who,
          group,
          show,
          tone: FRAMES[n % FRAMES.length],
          on: false,
          at: new THREE.Vector3(middle.x, at[1], middle.z),
          south: { x: s, z: c },
          thing: {
            id: `portrait ${who}`,
            ...spot,
            r: 0.9,
            stop: 0.15,
            idle: true,
            look: new THREE.Vector3(middle.x, at[1], middle.z),
            top: at[1] + 0.5,
            body: { ...middle, y: at[1] - 0.38, r: 0.32, tall: 0.76 },
            offer: () => ({ buttons: [{ act: `portrait:${who}`, label: 'Ansehen', icon: 'frame', main: true }] }),
          },
        },
      ];
    }),
  );
  /** Hangs somebody up as soon as their picture is there. */
  async function hang(one) {
    await soon('wild', one.who);
    if (!one.on || one.group.visible) return;
    if (!one.group.children.length) one.group.add(frame(one.tone));
    one.show(one.who);
    one.group.visible = true;
  }

  const walls = [{ id, name: text(about).name, ids: all }];
  function panel() {
    const has = hung();
    return album({
      title: text(about).portraits.hall,
      lead: `${all.filter((who) => has.includes(who)).length} von ${all.length} Porträts hängen. Gemalt hat sie Okto.`,
      walls,
      wall: id,
      chosen,
    });
  }
  function open() {
    const { noise } = game;
    noise.page();
    chapter().open(panel);
    game.stageTalk(() => before(game, [seen], { nearest: 2, pace: 3.4 }));
  }
  return {
    *things() {
      for (const { group, thing } of halls.values()) if (group.visible) yield thing;
    },
    DO: {
      portrait(who) {
        chosen = who;
        seen = halls.get(who);
        open();
      },
      sheet(who) {
        chosen = chosen === who ? null : who;
        const one = halls.get(who);
        if (chosen && one.group.visible) seen = one;
        open();
      },
    },
    refresh() {
      const has = hung();
      for (const one of halls.values()) {
        const on = has.includes(one.who);
        if (on === one.on) continue;
        one.on = on;
        if (on) hang(one);
        else one.group.visible = false;
      }
    },
  };
}
