/* What happens out on the water while nobody is looking. */
import * as THREE from 'three';
import { whale } from '../../bay.js';
import { Boat } from '../../voyage/boat.js';
import { herring } from '../../voyage/creatures.js';
import { grand, gull } from '../../voyage/piano.js';
import { creature } from '../fauna/index.js';
import { arc, clamp, cues, from, mix, smooth } from './beats.js';
import {
  arm,
  duck,
  finish,
  flaglet,
  floe,
  lights,
  mark,
  OUT,
  paperShip,
  periscope,
  suitcase,
  turtle,
} from './props.js';

const TAU = Math.PI * 2;
const RIGHT = Math.PI / 2;

/* ------------------------------------------------------------------ the whale */

const wal = {
  id: 'wal',
  rank: 1,
  tune: 'waltz',
  at: OUT,
  when: { phase: ['day', 'evening'] },
  tip: 'Bei Tageslicht, wenn es sich allein fühlt.',
  log: 'Ein Wal hat getanzt. Danach war er es nicht.',
  make(stage) {
    const { noise } = stage;
    const giant = whale();
    giant.visible = true;
    const [tilt, turn] = [new THREE.Group(), new THREE.Group()];
    tilt.add(giant);
    turn.add(tilt);
    stage.add(turn);
    const { spout } = giant.userData;
    const pose = { y: -3.4, yaw: 0, lean: 0, jet: 0, sway: 1 };
    // From straight in front one sees only the belly. A little to the side there is an eye as well.
    const [FRONT, SIDE] = [-RIGHT, 0.8];
    const puff = () => {
      noise.puff();
      pose.puff = 0;
    };
    stage.look({ y: 1.5, wide: 9 });
    return {
      always(t, dt) {
        pose.puff = (pose.puff ?? 9) + dt;
        const jet = arc(pose.puff, 0, 0.9);
        spout.visible = jet > 0.03;
        spout.scale.set(1, Math.max(0.01, jet * (1 + 0.08 * Math.sin(t * 21))), 1);
        turn.position.set(0, pose.y + pose.sway * 0.06 * Math.sin(t * 1.5), 0);
        turn.rotation.y = pose.yaw;
        tilt.rotation.z = pose.lean + pose.sway * 0.025 * Math.sin(t * 1.2);
      },
      beats: [
        {
          say: 'Ein Wal. Er guckt, ob jemand guckt.',
          secs: 5.6,
          on: () => (stage.splash(0, 0.4, 2.2), noise.water()),
          play: (() => {
            const at = cues([1.9, puff]);
            return (t) => {
              at(t);
              Object.assign(pose, {
                y: mix(-3, 0.12, from(t, 0.1, 1.5)),
                yaw: 0.75 * Math.sin(Math.max(0, t - 1) * 1.5) * from(t, 1, 1.6),
                lean: 0.2 * arc(t, 0, 1.6),
              });
            };
          })(),
        },
        {
          say: 'Niemand da.',
          secs: 3.4,
          play: (() => {
            const at = cues([1.9, () => (stage.splash(0.4, 0.3, 1.8), noise.plop(0))]);
            return (t) => {
              at(t);
              Object.assign(pose, {
                y: mix(0.12, -3.2, from(t, 1, 2.6)),
                yaw: pose.yaw * (1 - from(t, 0, 0.8)),
                lean: -0.45 * from(t, 0.9, 2),
              });
            };
          })(),
        },
        {
          say: 'Dann los!',
          secs: 6.8,
          on: () => stage.look({ y: 2.5, wide: 10 }),
          play: (() => {
            const at = cues(
              [
                0.55,
                () => (
                  stage.splash(0, 0, 3),
                  noise.jump(),
                  stage.burst('drop', { x: 0, y: 0.6, z: 0 }, { many: 40, wide: 1.4, up: 5, out: 2.4, size: 2.4 })
                ),
              ],
              ...[1.5, 2.1, 2.6, 3.1, 3.6, 4.2].map((s) => [s, () => (stage.splash(0, 0, 1.5), noise.swish())]),
            );
            return (t) => {
              at(t);
              const up = clamp((t - 0.5) / 0.8);
              Object.assign(pose, {
                lean: RIGHT,
                sway: 0.4,
                y: mix(-4.4, 2.3, 1 - (1 - up) ** 3) + 0.3 * arc(t, 0.9, 1.6),
                yaw: FRONT + TAU * 3 * from(t, 1.1, 5.4),
              });
            };
          })(),
        },
        {
          say: 'Und eine Verbeugung. Für niemanden.',
          secs: 5,
          play: (t) => {
            const down = from(t, 0.7, 1.7) - from(t, 2.8, 3.7);
            Object.assign(pose, {
              yaw: FRONT + SIDE * (from(t, 0, 0.7) - from(t, 3.6, 4.4)),
              y: 2.3 - 0.35 * down,
              lean: RIGHT - 0.9 * down,
            });
          },
        },
        {
          say: 'Da sieht er dich.',
          secs: 4.6,
          play: (() => {
            const at = cues([1.55, () => ((stage.quiet = true), noise.squeak(true))], [3.6, puff]);
            return (t) => {
              at(t);
              // Another bow, to the side this time, and in the middle of it he notices.
              const down = from(t, 0.2, 1.1) - from(t, 1.35, 1.6);
              Object.assign(pose, {
                yaw: FRONT - SIDE * from(t, 0, 0.8),
                lean: RIGHT - 0.8 * down - 0.2 * from(t, 1.35, 1.6),
                y: 2.3 - 0.3 * down,
                sway: t > 1.6 ? 0 : 0.4,
              });
            };
          })(),
        },
        {
          say: 'Er geht. Sehr langsam. Als wäre er eine Boje.',
          secs: 7,
          play: (() => {
            const at = cues([5.6, () => (stage.splash(0, 0, 1.3), noise.plop(0))]);
            return (t) => {
              at(t);
              Object.assign(pose, {
                yaw: FRONT - SIDE,
                lean: RIGHT - 0.2,
                sway: 0,
                y: mix(2.3, -3.7, clamp((t - 0.7) / 5.4)),
              });
            };
          })(),
        },
        {
          say: 'Da war nie ein Wal.',
          secs: 4.6,
          on: () => ((stage.quiet = false), stage.look({ y: 1.1, wide: 9, pace: 1 })),
          play: (() => {
            const at = cues([1.7, () => (stage.splash(0.3, 0, 0.7), noise.bubble())], [2.1, () => noise.bubble()]);
            return (t) => {
              at(t);
              pose.y = -5;
            };
          })(),
        },
      ],
    };
  },
};

/* ------------------------------------------------------------------ five ducks */

const enten = {
  id: 'enten',
  rank: 2,
  tune: 'stroll',
  at: OUT,
  when: { phase: ['day', 'evening'], not: ['rain'] },
  tip: 'Am Tag, solange es trocken bleibt.',
  log: 'Fünf Enten hatten eine Chefin aus Papier. Es ging dann auch ohne.',
  make(stage) {
    const { noise } = stage;
    const ship = paperShip();
    const flock = [
      ['#FFD24A', '#F0AE32', 0.4],
      ['#FFFFFF', '#D5DAF0', 0.3],
      ['#F2B47A', '#D38C4E', 0.3],
      ['#FFE48A', '#EDBE48', 0.4],
      ['#FFD24A', '#F0AE32', 0.4],
    ].map((tone, n) => ({ ...duck(tone), n, size: [1.5, 1.42, 1.5, 1.4, 1.08][n], x: -20, z: 0, face: RIGHT }));
    stage.add(ship.group, ...flock.map((one) => one.group));
    const lead = { x: -4.6, z: -0.4, face: RIGHT, speed: 1, wet: 0 };
    const trail = Array.from({ length: 90 }, (_, i) => [lead.x - (90 - i) * 0.12, lead.z]);
    // ring: they swim in a circle, meet: they look at each other, round: how far the circle has turned.
    let ring = 0;
    let meet = 0;
    let round = 0;
    let camera = 0;
    /** The place so many metres behind the ship, along the way it has taken. */
    const behind = (far) => {
      let left = far;
      let [x, z] = [lead.x, lead.z];
      for (let i = trail.length - 1; i >= 0; i -= 1) {
        const [px, pz] = trail[i];
        const step = Math.hypot(px - x, pz - z);
        if (step >= left) return [mix(x, px, left / step), mix(z, pz, left / step)];
        left -= step;
        [x, z] = [px, pz];
      }
      return [x, z];
    };
    stage.look({ x: -7, y: 0.5, wide: 9.2, pitch: 0.24 });
    return {
      always(t, dt) {
        lead.x += Math.sin(lead.face) * lead.speed * dt;
        lead.z += Math.cos(lead.face) * lead.speed * dt;
        const [lx, lz] = trail.at(-1);
        if (Math.hypot(lead.x - lx, lead.z - lz) > 0.12) trail.push([lead.x, lead.z]);
        ship.group.position.set(lead.x, 0.12 + 0.03 * Math.sin(t * 2.1) - 1.05 * lead.wet ** 2, lead.z);
        ship.group.rotation.set(
          0.05 * Math.sin(t * 1.7) + 0.5 * lead.wet,
          lead.face,
          0.06 * Math.sin(t * 1.3) + 0.35 * lead.wet,
          'YXZ',
        );
        ship.hull.scale.set(1 + 0.35 * lead.wet, 1 - 0.45 * lead.wet, 1 + 0.12 * lead.wet);
        round += dt * 0.62 * Math.max(0, ring - meet);
        for (const one of flock) {
          const [tx, tz] = behind(1.35 + one.n * 0.98);
          const a = round - one.n * (TAU / 5);
          const far = mix(1.75, 1.05, meet);
          const [mx, mz] = [lead.x + 2.6, lead.z + 0.4];
          const [x, z] = [mix(tx, mx + Math.sin(a) * far, ring), mix(tz, mz + Math.cos(a) * far * 0.9, ring)];
          const [dx, dz] = [x - one.x, z - one.z];
          const moves = dt > 0 && Math.hypot(dx, dz) > 0.12 * dt;
          const want = meet > 0.4 ? Math.atan2(mx - x, mz - z) : Math.atan2(dx, dz);
          if (moves || meet > 0.4)
            one.face += Math.atan2(Math.sin(want - one.face), Math.cos(want - one.face)) * Math.min(1, dt * 7);
          Object.assign(one, { x, z });
          one.group.position.set(x, 0.015 * Math.sin(t * 3 + one.n * 1.9), z);
          one.group.rotation.set(0, one.face, 0.05 * Math.sin(t * 5.2 + one.n), 'YXZ');
          one.group.scale.setScalar(one.size);
          // In a talk one after the other nods.
          one.nod.rotation.set(
            0.07 * Math.sin(t * 4 + one.n * 1.3) + 0.4 * meet * Math.max(0, Math.sin(t * 6 - one.n * 1.9)) ** 3,
            0,
            0,
          );
        }
        camera += dt;
        if (camera > 0.2) {
          camera = 0;
          const middle =
            ring > 0.3
              ? { x: lead.x + 2.6, z: lead.z + 0.4 }
              : { x: lead.x - Math.sin(lead.face) * 2.6, z: lead.z - Math.cos(lead.face) * 1.6 };
          stage.look({ ...middle, y: 0.45, wide: ring > 0.3 ? 6 : 8.4, pitch: ring > 0.3 ? 0.42 : 0.24, pace: 1.6 });
        }
      },
      beats: [
        { say: 'Fünf Enten folgen einem Papierschiff.', secs: 5 },
        { say: 'Sie halten es für die Chefin.', secs: 4.6, on: () => noise.quack() },
        {
          say: 'Die Chefin kehrt um. Alle kehren um.',
          secs: 7.6,
          play: (t) => (lead.face = mix(RIGHT, -RIGHT, from(t, 0.6, 5.6))),
        },
        {
          say: 'Die Chefin weicht auf.',
          secs: 5.6,
          play: (() => {
            const at = cues(
              [3.4, () => (stage.splash(lead.x, lead.z, 0.6), noise.bubble())],
              [3.9, () => noise.plop(2)],
            );
            return (t) => {
              at(t);
              Object.assign(lead, { face: -RIGHT, speed: 1 - from(t, 0.4, 2.6), wet: from(t, 0.8, 4.6) });
            };
          })(),
        },
        {
          say: 'Kurze Beratung.',
          secs: 5.6,
          play: (() => {
            const at = cues([1.6, noise.quack], [2.5, noise.quack], [3.3, noise.quack], [4, noise.quack]);
            return (t) => {
              at(t);
              ring = from(t, 0.2, 1.8);
              meet = from(t, 0.6, 1.8);
            };
          })(),
        },
        {
          say: 'Jetzt folgt jede der Ente vor ihr. Niemand ist zuständig. Es läuft.',
          secs: 9,
          play: (t) => ((ring = 1), (meet = 1 - from(t, 0.2, 1.8))),
        },
      ],
    };
  },
};

/* ------------------------------------------------------------------ an island moves away */

const insel = {
  id: 'insel',
  rank: 4,
  tune: 'stroll',
  at: OUT,
  when: { phase: ['day', 'evening'] },
  tip: 'Am Tag. Auf der Karte steht sie nicht.',
  log: 'Eine Insel ist ausgewacht und umgezogen. Mit Untermieterin.',
  make(stage) {
    const { noise } = stage;
    const isle = turtle();
    const bird = gull();
    const [flight, trunk] = [new THREE.Group(), suitcase()];
    flight.add(bird.root);
    trunk.scale.setScalar(1.25);
    stage.add(isle.group, flight, trunk);
    const HOME = [0.6, 0.87, 0.75];
    const PLACE = [1.35, 0.52, 1.1];
    const way = { x: 0, speed: 0 };
    const pose = { neck: 0, yaw: RIGHT, lids: 0.55, nod: 0, breath: 0 };
    let next = 3;
    isle.blink(0.5);
    stage.look({ y: 1.3, wide: 8.4, pitch: 0.13 });
    const world = (px, py, pz) => {
      const p = stage.world(px, pz);
      return { x: p.x, y: py, z: p.z };
    };
    let look = world(-3, 1.5, 6);
    return {
      always(t, dt) {
        way.x += way.speed * dt;
        const calm = 1 + 0.006 * Math.sin(t * 0.9) + 0.035 * pose.breath;
        isle.shell.scale.set(calm, 1 + 0.02 * Math.sin(t * 0.9) + 0.14 * pose.breath, calm);
        isle.group.position.set(way.x, 0.03 * Math.sin(t * 0.8), 0);
        isle.crown.rotation.set(0.05 * Math.sin(t * 1.3), 0.03 * Math.sin(t * 0.7), 0.06 * Math.sin(t * 1.1 + 1));
        isle.neck.position.set(2.62, mix(-1.75, 0.42, pose.neck), 0.75);
        isle.neck.rotation.y = pose.yaw;
        isle.head.rotation.set(0.1 * Math.sin(t * 0.7) + pose.nod, 0, 0.04 * Math.sin(t * 0.5));
        if (t > next + 0.5) next = t + 2 + Math.random() * 2;
        isle.blink(Math.max(pose.lids, t > next ? arc(t, next, next + 0.5) : 0));
        isle.fins.forEach((fin, n) => {
          const beat = Math.min(1, way.speed / 0.5);
          fin.rotation.z = 0.12 * Math.sin(t * 1.6 + n) * (0.4 + beat);
          fin.rotation.y = (n % 2 ? -1 : 1) * (n < 2 ? 0.5 : -0.5) + 0.5 * beat * Math.sin(t * 2.6 + (n < 2 ? 0 : 1.4));
        });
        bird.move(dt, look);
      },
      beats: [
        {
          say: 'Eine Insel. Auf der Karte fehlt sie.',
          secs: 4.8,
          play: () => (flight.visible = trunk.visible = false),
        },
        {
          say: 'Eine Möwe zieht ein.',
          secs: 5.2,
          on: () => (flight.visible = trunk.visible = true),
          play: (() => {
            const flaps = cues(...[0, 0.9, 1.8, 2.6].map((s) => [s, () => (bird.feel('amazed', 0.4), noise.swish())]), [
              3.3,
              () => (
                noise.crate(),
                bird.feel('happy', 3),
                stage.burst('leaf', { x: PLACE[0], y: PLACE[1], z: PLACE[2] }, { many: 5, wide: 0.3, up: 0.9 })
              ),
            ]);
            return (t) => {
              flaps(t);
              const k = from(t, 0, 3.3);
              const down = 1 - k;
              flight.position.set(
                mix(-7.5, HOME[0], k),
                HOME[1] + 3.6 * down + 0.25 * Math.sin(t * 5) * down,
                mix(1.5, HOME[2], k),
              );
              flight.rotation.set(0.25 * arc(t, 0.2, 3), mix(RIGHT, 0.25, from(t, 2.9, 3.9)), 0);
              const held = 1 - from(t, 3, 3.3);
              trunk.position.set(
                mix(PLACE[0], flight.position.x, held),
                mix(PLACE[1], flight.position.y - 0.5, held),
                mix(PLACE[2], flight.position.z, held),
              );
              trunk.rotation.set(0, mix(-0.3, RIGHT, held), 0.2 * held * Math.sin(t * 4));
            };
          })(),
        },
        {
          say: 'Ruhige Lage. Meerblick nach allen Seiten.',
          secs: 5.4,
          play: (t) => (look = t < 1.6 ? world(-9, 1, 3) : t < 3.2 ? world(9, 1, 3) : world(0, 1.4, 9)),
        },
        {
          say: 'Die Insel muss niesen.',
          secs: 5.4,
          on: () => noise.sneeze(2.1),
          play: (() => {
            const at = cues(
              [
                2.1,
                () => (
                  stage.splash(2.7, 1.1, 2.2),
                  stage.burst(
                    'drop',
                    { x: 2.8, y: 0.3, z: 1 },
                    { many: 36, wide: 0.5, up: 3.4, out: 1.6, way: [2.4, 0.6], size: 2 },
                  ),
                  bird.feel('amazed', 2.6)
                ),
              ],
              [3.1, noise.crate],
            );
            return (t) => {
              at(t);
              pose.breath = from(t, 0.3, 2) - from(t, 2.05, 2.25);
              const s = Math.max(0, t - 2.1);
              const up = arc(t, 2.1, 3);
              flight.position.set(HOME[0], HOME[1] + 0.1 * pose.breath + 1.5 * up, HOME[2]);
              trunk.position.set(PLACE[0], PLACE[1] + 0.1 * pose.breath + 0.9 * arc(t, 2.12, 3.1), PLACE[2]);
              trunk.rotation.z = TAU * from(t, 2.12, 3.1);
              isle.palm.rotation.z =
                -0.32 * Math.exp(-s * 1.7) * Math.sin(s * 12) * (t > 2.1 ? 1 : 0) + 0.1 * pose.breath;
            };
          })(),
        },
        {
          say: 'Die Insel hat einen Kopf. Er ist eben erst aufgewacht.',
          secs: 7.4,
          on: () => stage.look({ x: 1.1, y: 1.1, wide: 7.4, pitch: 0.13, pace: 1.2 }),
          play: (() => {
            const at = cues([0.4, () => (stage.splash(2.7, 1, 1.5), noise.water())], [4.6, () => noise.creak(true)]);
            return (t) => {
              at(t);
              Object.assign(pose, {
                breath: 0,
                neck: from(t, 0.4, 2.4),
                lids: mix(1, 0.45, from(t, 2, 3.4)),
                yaw: mix(RIGHT - 0.3, -1.12, from(t, 3.8, 6.2)),
              });
              look = t > 2 ? world(2.7, 0.9, 0.9) : look;
            };
          })(),
        },
        {
          say: 'Man sieht sich an.',
          secs: 4.6,
          on: () => (stage.quiet = true),
          play: (t) => Object.assign(pose, { lids: t > 1.6 && t < 2.2 ? 1 : 0.4, yaw: -1.12, neck: 1 }),
        },
        {
          say: 'Man einigt sich.',
          secs: 4,
          on: () => (stage.quiet = false),
          play: (() => {
            const at = cues(
              [0.5, () => noise.under(0.2)],
              [1.6, () => (bird.feel('happy', 3), bird.hopTo(0), noise.tick())],
            );
            return (t) => {
              at(t);
              pose.nod = 0.42 * arc(t, 0.4, 1.3);
            };
          })(),
        },
        {
          say: 'Die Möwe wohnt jetzt am Meer. Jeden Tag an einem anderen.',
          secs: 9,
          on: () => (look = null),
          play: (() => {
            const at = cues(
              ...[2, 3, 4, 5, 6, 7].map((s) => [s, () => (stage.splash(way.x - 1.6, 1.8, 0.8), noise.water())]),
            );
            return (t) => {
              at(t);
              Object.assign(pose, { nod: 0, yaw: mix(-1.12, RIGHT, from(t, 0.2, 2)), lids: 0.35 });
              way.speed = 0.62 * from(t, 1.6, 4) * (way.x < 14 ? 1 : 0);
              flight.position.x = HOME[0] + way.x;
              trunk.position.x = PLACE[0] + way.x;
              flight.rotation.y = mix(0.25, RIGHT * 0.7, from(t, 2, 3));
            };
          })(),
        },
      ],
    };
  },
};

/* ------------------------------------------------------------------ somebody looks back */

const sehrohr = {
  id: 'sehrohr',
  rank: 6,
  tune: 'sneak',
  at: OUT,
  tip: 'Immer dann, wenn du nicht damit rechnest.',
  log: 'Wettgucken gegen ein Rohr. Eins zu null für dich. Rückspiel folgt.',
  make(stage) {
    const { noise } = stage;
    const tube = periscope();
    stage.add(tube.group);
    const pose = { y: -1.75, yaw: 0, lid: 0, lean: 0, z: 0, x: 0 };
    stage.look({ y: 0.75, wide: 4.6, pitch: 0.12 });
    const rise = () => (stage.splash(pose.x, pose.z, 0.7), noise.bubble());
    return {
      always(t) {
        tube.group.position.set(pose.x, pose.y + 0.02 * Math.sin(t * 1.7), pose.z);
        tube.group.rotation.z = 0.02 * Math.sin(t * 1.1);
        tube.top.rotation.set(pose.lean, pose.yaw, 0, 'YXZ');
        tube.shut(pose.lid);
      },
      beats: [
        {
          say: 'Da guckt etwas aus dem Wasser.',
          secs: 4.4,
          play: (() => {
            const at = cues([0.8, rise]);
            return (t) => (at(t), (pose.y = mix(-1.75, 0, from(t, 0.8, 2.2))), (pose.yaw = -0.5));
          })(),
        },
        {
          say: 'Es guckt nach links. Es guckt nach rechts.',
          secs: 5.8,
          play: (() => {
            const at = cues([0.3, () => noise.creak(true)], [2.6, () => noise.creak(true)]);
            return (t) => (at(t), (pose.yaw = mix(mix(-0.5, -1.45, from(t, 0.3, 1.3)), 1.45, from(t, 2.6, 4))));
          })(),
        },
        {
          say: 'Es guckt her.',
          secs: 3.4,
          play: (() => {
            const at = cues([0.95, () => ((stage.quiet = true), noise.squeak(true))]);
            return (t) => (
              at(t), Object.assign(pose, { yaw: mix(1.45, 0, from(t, 0.6, 1)), lean: -0.12 * arc(t, 0.95, 1.5) })
            );
          })(),
        },
        {
          say: 'Niemand will zuerst blinzeln.',
          secs: 6.6,
          on: () => stage.look({ y: 1.1, wide: 2.1, pitch: 0.06, pace: 0.45 }),
          play: (() => {
            const at = cues(...[1, 2, 3, 3.9, 4.7, 5.4, 6].map((s) => [s, () => noise.under(0.55)]));
            return (t) => (at(t), (pose.lean = 0.02 * Math.sin(t * 9) * from(t, 4.4, 6.4)));
          })(),
        },
        {
          say: 'Es hat geblinzelt.',
          secs: 3.6,
          play: (() => {
            const at = cues([0.35, noise.click], [1.5, () => (stage.quiet = false)]);
            return (t) => (
              at(t),
              Object.assign(pose, {
                lid: from(t, 0.3, 0.42) - from(t, 0.62, 0.8) + from(t, 0.95, 1.05) - from(t, 1.15, 1.3),
                lean: 0.3 * from(t, 1.6, 2.6),
              })
            );
          })(),
        },
        {
          say: 'Gewonnen!',
          secs: 4.8,
          on: () => (noise.yes(), stage.look({ y: 0.7, wide: 4.2, pitch: 0.12, pace: 1 })),
          play: (() => {
            const at = cues([2.6, () => (stage.splash(0, 0, 0.6), noise.plop(0))], [3.3, noise.bubble]);
            return (t) => (at(t), (pose.y = mix(0, -1.8, from(t, 0.8, 2.8))));
          })(),
        },
        {
          say: 'Es will eine Revanche.',
          secs: 6,
          on: () => ((stage.quiet = true), Object.assign(pose, { z: stage.near(1.5), y: -1.8, yaw: 0, lean: 0 })),
          play: (() => {
            const at = cues(
              [0.5, () => (stage.splash(pose.x, pose.z, 0.8), noise.jump())],
              [2.4, noise.click],
              [3, noise.click],
            );
            return (t) => (
              at(t),
              Object.assign(pose, {
                y: mix(-1.8, -0.06, 1 - (1 - clamp((t - 0.5) / 0.35)) ** 3),
                lid: arc(t, 2.35, 2.6) + arc(t, 2.95, 3.2),
                lean: 0.05 * Math.sin(t * 2),
              })
            );
          })(),
        },
      ],
    };
  },
};

/* ------------------------------------------------------------------ for eight hands */

/** Which arm has which key, from the lowest to the highest: note, hertz, place on the keyboard. The first arm has two of them. */
const KEYS = {
  c4: [277.18, -0.62, 0],
  d4: [311.13, -0.5, 0],
  f4: [369.99, -0.3, 1],
  c5: [554.37, -0.02, 2],
  d5: [622.25, 0.1, 3],
  e5: [698.46, 0.24, 4],
  f5: [739.99, 0.35, 5],
  a5: [932.33, 0.52, 6],
  b5: [987.77, 0.64, 7],
};
const ONE = 'f5 a5';
const TWO = 'e5 b5';
/** Everybody has played this once with two fingers. Each entry: how many beats, and which keys. */
const FLEAS = [
  [0.5, 'd5'],
  [0.5, 'c5'],
  [1, 'f4'],
  [1, ONE],
  [1, ONE],
  [0.5, 'd5'],
  [0.5, 'c5'],
  [1, 'f4'],
  [1, ONE],
  [1, ONE],
  [0.5, 'd5'],
  [0.5, 'c5'],
  [1, 'f4'],
  [1, ONE],
  [1, 'd4'],
  [1, ONE],
  [1, 'c4'],
  [1, TWO],
  [1, TWO],
  [0.5, 'd5'],
  [0.5, 'c5'],
  [1, 'c4'],
  [1, TWO],
  [1, TWO],
  [0.5, 'd5'],
  [0.5, 'c5'],
  [1, 'c4'],
  [1, TWO],
  [1, TWO],
  [0.5, 'd5'],
  [0.5, 'c5'],
  [1, 'c4'],
  [1, TWO],
  [1, 'd4'],
  [1, TWO],
  [1, 'f4'],
  [1, ONE],
  [1, ONE],
];
const klavier = {
  id: 'klavier',
  rank: 5,
  tune: null,
  at: OUT,
  tip: 'Man hört es nicht. Man muss es sehen.',
  log: 'Konzert für acht Hände. Auf der Bühne: einer.',
  make(stage) {
    const { noise } = stage;
    const piano = grand();
    stage.add(piano.group);
    const arms = [-2.1, -1.5, -0.95, -0.5, 0.55, 1, 1.55, 2.1].map((side, n) => {
      const { group, pivot } = arm(side, { high: 0.5 + 0.12 * (n % 3), out: 0.8 + 0.12 * (n % 2) });
      stage.add(group);
      return {
        group,
        pivot,
        n,
        x: Object.values(KEYS).filter(([, , who]) => who === n)[0][1],
        to: null,
        up: 0,
        hit: -9,
        sway: 0,
        lift: 0,
        clap: 0,
      };
    });
    let clock = 0;
    const strike = (keys, { wrong = false } = {}) => {
      for (const key of keys.split(' ')) {
        const [hz, x, n] = KEYS[key];
        Object.assign(arms[n], { x, hit: clock });
        noise.key(wrong ? hz * 1.06 : hz, { long: 0.5, level: 0.055 });
        piano.sing(clock, x / 0.6);
      }
    };
    /** The piece from a certain beat on, as cues. */
    const piece = (beat, { start = 0, first = 0, last = FLEAS.length } = {}) => {
      let at = start;
      return {
        list: FLEAS.slice(first, last).map(([long, keys]) => {
          const when = at;
          at += long * beat;
          return [when, () => strike(keys)];
        }),
        end: at,
      };
    };
    const whole = piece(0.33, { start: 0.6 });
    const again = piece(0.27, { start: 0.4, last: 26 });
    const rest = piece(0.27, { start: 5.2, first: 24 });
    stage.look({ y: 1.05, wide: 5, pitch: 0.2 });
    return {
      always(t, dt) {
        clock = t;
        piano.move(t);
        for (const one of arms) {
          const down = Math.max(0, 1 - (t - one.hit) / 0.2);
          const idle = 0.05 * Math.sin(t * 2.4 + one.n * 1.7);
          one.pivot.rotation.set(0.17 + idle * 0.7 - 0.17 * down + one.lift, one.clap, idle + one.sway);
          one.at = (one.at ?? one.x) + (one.x - (one.at ?? one.x)) * Math.min(1, dt * 26);
          one.group.position.set(one.at, 0.72 + mix(-2.3, 0, one.up) + piano.raft.position.y, 0.5);
          one.group.visible = one.up > 0.01;
        }
      },
      beats: [
        { say: 'Ein Klavier auf hoher See. Niemand spielt.', secs: 5 },
        {
          say: 'Fast niemand.',
          secs: 5.6,
          play: (() => {
            const at = cues([0.5, () => noise.bubble()], [2.9, () => strike('d5')], [3.5, () => noise.water()]);
            return (t) => (at(t), (arms[3].up = from(t, 0.5, 1.7) - from(t, 3.4, 4.1)));
          })(),
        },
        {
          say: 'Das Stück ist für acht Hände.',
          secs: 5.2,
          play: (() => {
            const at = cues(
              ...arms.map((_, n) => [0.4 + n * 0.32, () => (noise.plop(n), stage.splash(arms[n].x * 2.2, 1.35, 0.4))]),
            );
            return (t) => (at(t), arms.forEach((one, n) => (one.up = from(t, 0.4 + n * 0.32, 1.5 + n * 0.32))));
          })(),
        },
        {
          say: 'Es spielt: einer.',
          secs: whole.end + 0.8,
          on: () => stage.look({ y: 1.05, wide: 4.2, pitch: 0.3, pace: 0.5 }),
          play: cues(...whole.list),
        },
        {
          say: 'Arm sieben verspielt sich. Arm drei hat es gehört.',
          secs: rest.end + 1,
          play: (() => {
            const at = cues(
              ...again.list,
              [again.end + 0.05, () => strike('a5', { wrong: true })],
              [3.9, () => noise.pin()],
              ...rest.list,
            );
            return (t) => {
              at(t);
              // Everybody has stopped. The third one goes over and taps the seventh, and then they go on.
              const over = from(t, again.end + 0.7, 3.8) - from(t, 4.3, 5);
              const [three, seven] = [arms[2], arms[6]];
              if (over > 0) three.x = mix(KEYS.c5[1], KEYS.a5[1] - 0.12, over);
              Object.assign(three, { lift: 0.24 * over });
              Object.assign(seven, {
                lift: 0.3 * from(t, again.end + 0.2, again.end + 0.6) - 0.3 * from(t, 4.3, 5),
                sway: 0.16 * Math.exp(-3 * Math.max(0, t - 3.9)) * Math.sin(Math.max(0, t - 3.9) * 16),
              });
            };
          })(),
        },
        {
          say: 'Den Applaus macht er selbst.',
          secs: 5,
          on: () => stage.look({ y: 1.2, wide: 4.8, pitch: 0.2, pace: 1.4 }),
          play: (() => {
            let claps = 0;
            return (t) => {
              const on = from(t, 0.3, 0.9) - from(t, 4, 4.6);
              const beat = Math.sin(t * 15);
              if (on > 0.6 && Math.floor((t * 15) / TAU) > claps) {
                claps = Math.floor((t * 15) / TAU);
                stage.sound.tone(1300 + Math.random() * 500, { to: 420, seconds: 0.03, level: 0.04, type: 'square' });
              }
              arms.forEach((one, n) =>
                Object.assign(one, {
                  up: 1 + 0.2 * on,
                  lift: 0.26 * on,
                  clap: on * (n % 2 ? 1 : -1) * (0.16 + 0.16 * beat),
                }),
              );
            };
          })(),
        },
        {
          say: 'Eine Zugabe gibt es nicht. Er hat keine Hand mehr frei.',
          secs: 7,
          play: (() => {
            const at = cues(...arms.map((_, n) => [0.8 + n * 0.42, () => noise.plop(7 - n)]));
            return (t) => {
              at(t);
              arms.forEach((one, n) =>
                Object.assign(one, {
                  lift: 0.34 * arc(t, 0, 1.2 + n * 0.42),
                  clap: 0,
                  sway: n === 7 ? 0.3 * Math.sin(t * 7) * arc(t, 1, 4) : 0,
                  up: 1 - from(t, 0.8 + n * 0.42, 1.8 + n * 0.42),
                }),
              );
            };
          })(),
        },
      ],
    };
  },
};

/* ------------------------------------------------------------------ a regatta */

const regatta = {
  id: 'regatta',
  rank: 7,
  tune: 'gallop',
  at: OUT,
  when: { phase: ['day', 'evening'], not: ['fog'] },
  tip: 'Am Tag, bei freier Sicht.',
  log: 'Regatta. Erster: Schuh. Zweiter: Schirm. Die Wanne ist noch unterwegs.',
  make(stage) {
    const { noise } = stage;
    const make = (recipe, z, mood) => {
      const boat = new Boat().set({
        a: '#E0527B',
        b: '#FFD24A',
        c: '#FFF3C4',
        d: '#E0527B',
        print: 'ringel',
        bow: 'keine',
        sail: 'dreieck',
        ...recipe,
      });
      const bird = gull();
      boat.hull.add(bird.root);
      bird.root.position.set(0, boat.plan.deck, boat.plan.seats[0]);
      const holder = new THREE.Group();
      holder.add(boat.group);
      holder.position.z = z;
      stage.add(holder);
      return { boat, bird, holder, mood, x: 0, a: 0, b: 0, spin: 0, speed: 0 };
    };
    const umbrella = make(
      { hull: 'schirm', a: '#4F5FCC', b: '#FFF8EC', sail: 'dreieck', c: '#8C9BF2', d: '#4F5FCC', print: 'uni' },
      -4,
    );
    const tub = make(
      { hull: 'wanne', a: '#27BFB0', b: '#FFD24A', sail: 'hemd', c: '#FFF8EC', d: '#27BFB0', print: 'punkte' },
      0,
    );
    const shoe = make(
      { hull: 'schuh', a: '#E0527B', b: '#FFF8EC', sail: 'dreieck', c: '#FFD24A', d: '#E0527B', print: 'ringel' },
      4,
    );
    const all = [umbrella, tub, shoe];
    const START = -7;
    const GOAL = 7;
    const flag = finish();
    // Where it begins and where it ends there is a buoy on either side.
    for (const [x, z] of [
      [START, -7],
      [START, 6.6],
      [GOAL, -7],
      [GOAL, 6.6],
    ]) {
      const buoy = mark(x === START ? undefined : ['#27BFB0', '#1FA79B', 0.3]);
      buoy.position.set(x, 0, z);
      if (x === GOAL && z < 0) buoy.add(flag);
      stage.add(buoy);
    }
    for (const one of all) one.x = one.a = one.b = START - 1.4;
    /** Until the end of this beat each of them gets to its next place: umbrella, tub, shoe. */
    const go =
      (...places) =>
      () =>
        all.forEach((one, n) => Object.assign(one, { a: one.x, b: places[n] }));
    const sail = (_, k) => {
      for (const one of all) one.x = mix(one.a, one.b, k);
    };
    let camera = 0;
    stage.look({ x: START - 1, y: 1.3, wide: 13, pitch: 0.24, yaw: 0.5 });
    return {
      always(t, dt) {
        for (const one of all) {
          const was = one.holder.position.x;
          one.holder.position.x = one.x;
          if (dt > 0) one.speed += (Math.min(3, Math.abs(one.x - was) / dt) - one.speed) * Math.min(1, dt * 3);
          one.holder.rotation.y = RIGHT + one.spin;
          one.boat.move(t + one.holder.position.z, dt, { speed: one.speed * 2, wind: 0.3 });
          one.bird.move(dt, null);
          // The gull stands on its boat, whatever its own small steps say.
          one.bird.root.position.x = 0;
        }
        flag.rotation.y = 0.16 * Math.sin(t * 2.2);
        camera += dt;
        if (camera > 0.25) {
          camera = 0;
          const x = (Math.max(...all.map((one) => one.x)) + Math.min(...all.map((one) => one.x))) / 2;
          stage.look({
            x: Math.max(START - 1, Math.min(GOAL, x + 0.5)),
            y: 1.3,
            wide: 13,
            pitch: 0.24,
            yaw: 0.5,
            pace: 1.4,
          });
        }
      },
      beats: [
        { say: 'Eine Regatta. Am Start: ein Schirm, eine Wanne und ein Schuh.', secs: 6.4 },
        {
          say: 'Los!',
          secs: 3.8,
          on: () => (
            noise.strike(0),
            all.forEach(({ bird }) => bird.feel('happy', 2)),
            go(START - 1.3, START - 1.25, START - 1.35)()
          ),
          play: sail,
        },
        {
          say: 'Ohne Wind dauert das ein bisschen.',
          secs: 5.4,
          on: () => (
            (stage.quiet = true), umbrella.bird.feel('thinking', 5), go(START - 0.6, START - 0.4, START - 0.8)()
          ),
          play: sail,
        },
        {
          say: 'Die Wanne führt. Leider fährt sie im Kreis.',
          secs: 7,
          on: () => ((stage.quiet = false), tub.bird.feel('amazed', 5), go(-3.6, -1.4, -4.4)()),
          play: (t, k) => (sail(t, k), (tub.spin = TAU * 1.5 * from(t, 0.8, 7))),
        },
        {
          say: 'Der Schirm holt auf. Er ist für schlechtes Wetter gebaut.',
          secs: 6.4,
          on: go(1.8, 0.2, -0.4),
          play: (t, k) => (sail(t, k), (tub.spin = TAU * (1.5 + 1 * k))),
        },
        {
          say: 'Kurz vor dem Ziel guckt der Schirm sich um.',
          secs: 5.4,
          on: () => (umbrella.bird.feel('happy', 6), go(4.4, 1, 4.1)()),
          play: (t, k) => (sail(t, k), (tub.spin = TAU * (2.5 + 0.8 * k)), (umbrella.spin = -0.5 * arc(t, 1.2, 5.2))),
        },
        {
          say: 'Der Schuh gewinnt. Mit einer Schuhlänge Vorsprung.',
          secs: 9,
          on: () => (umbrella.bird.feel('amazed', 9), go(6.9, 2.4, 9.6)()),
          play: (() => {
            const at = cues([
              3.4,
              () => (
                noise.fanfare(),
                shoe.bird.feel('amazed', 6),
                stage.burst('petal', { x: GOAL + 1, y: 4, z: 3 }, { many: 40, wide: 2.4, up: 1.6, out: 1.4, size: 2.6 })
              ),
            ]);
            return (t, k) => (at(t), sail(t, 1 - (1 - k) ** 1.6), (tub.spin = TAU * (3.3 + 0.16 * t)));
          })(),
        },
      ],
    };
  },
};

/* ------------------------------------------------------------------ a state visit */

const hering = {
  id: 'hering',
  rank: 8,
  tune: 'parade',
  at: OUT,
  when: { phase: ['day', 'evening'] },
  tip: 'Wenn Norwegen Zeit hat. Norwegen hat meistens Zeit.',
  log: 'Staatsbesuch aus Norwegen. Dauer: sechs Zentimeter.',
  make(stage) {
    const { noise } = stage;
    const ice = floe();
    const fish = herring();
    const pennant = flaglet();
    pennant.group.position.set(0.72, 0.2, 0.28);
    ice.add(pennant.group);
    const guests = [0, 1, 2, 3].map((n) => ({ ...creature('sprat'), n }));
    stage.add(ice, fish.group, ...guests.map(({ group }) => group));
    for (const { group } of guests) group.visible = false;
    const pose = { x: -1.2, y: -0.6, z: 0.3, tilt: 0, flap: 0, wag: 0 };
    let leap = null;
    const START = -0.03;
    stage.look({ y: 0.5, wide: 4.2, pitch: 0.3 });
    return {
      always(t) {
        ice.position.set(0, 0.025 * Math.sin(t * 1.1), 0);
        ice.rotation.set(0.012 * Math.sin(t * 0.9), 0, 0.014 * Math.sin(t * 1.3));
        pennant.flies.rotation.y = 0.4 + 0.4 * Math.sin(t * 3.1);
        fish.flap(t, pose.flap);
        fish.group.position.set(pose.x, pose.y + ice.position.y, pose.z);
        fish.group.rotation.set(pose.tilt, RIGHT + pose.wag, fish.group.rotation.z, 'YXZ');
        for (const { group, live, n } of guests) {
          // They jump over the ice, two from either side.
          const k = leap === null ? 0 : (t - leap - n * 0.22) / 1.15;
          group.visible = k > 0 && k < 1;
          if (!group.visible) continue;
          const side = n % 2 ? 1 : -1;
          group.position.set(side * mix(1.9, -1.9, k), -0.3 + 1.75 * Math.sin(k * Math.PI), -0.55 - 0.2 * n);
          group.rotation.set(mix(-1, 1, k), -side * RIGHT, 0, 'YXZ');
          group.scale.setScalar(1.9);
          live({ t, wild: 1 });
        }
      },
      beats: [
        { say: 'Eine Eisscholle mit rotem Teppich. Ein Staatsbesuch!', secs: 5.6 },
        {
          say: 'Der Teppich ist 40 Zentimeter lang.',
          secs: 5,
          on: () => stage.look({ x: 0.02, y: 0.34, z: 0.3, wide: 1.15, pitch: 0.42, pace: 1.3 }),
        },
        {
          say: 'Norwegens Hering ist 34 Zentimeter lang.',
          secs: 5.4,
          on: () => (stage.splash(-0.7, 1.5, 0.5), noise.jump()),
          play: (() => {
            const at = cues([
              1.05,
              () => (
                noise.under(0.1),
                stage.burst(
                  'drop',
                  { x: START, y: 0.26, z: 0.3 },
                  { many: 14, wide: 0.12, up: 0.9, out: 0.7, size: 0.5 },
                )
              ),
            ]);
            return (t) => {
              at(t);
              const k = clamp((t - 0.15) / 0.9);
              Object.assign(pose, {
                x: mix(-1, START, k),
                y: mix(-0.2, 0.275, k) + 0.75 * Math.sin(k * Math.PI),
                z: mix(1.3, 0.3, k),
                tilt: mix(-1.1, 0.9, k) * (k < 1 ? 1 : 0),
                flap: k < 1 ? 1 : 0.9 * Math.exp(-2.2 * (t - 1.05)),
              });
            };
          })(),
        },
        {
          say: 'Bleiben sechs Zentimeter für den feierlichen Teil.',
          secs: 6.4,
          on: () => noise.fanfare(),
          play: (() => {
            const at = cues(...[1.4, 2.6, 3.8].map((s) => [s + 0.34, () => noise.under(0.3)]));
            return (t) => {
              at(t);
              const done = [1.4, 2.6, 3.8].reduce((sum, s) => sum + from(t, s, s + 0.34), 0);
              const up = [1.4, 2.6, 3.8].reduce((sum, s) => sum + arc(t, s, s + 0.34), 0);
              Object.assign(pose, { x: START + 0.02 * done, y: 0.275 + 0.055 * up, z: 0.3, tilt: 0, flap: 0.5 * up });
            };
          })(),
        },
        {
          say: 'Er winkt. Mit allem, was er hat.',
          secs: 5.6,
          on: () => stage.look({ x: 0.05, y: 0.7, z: 0.1, wide: 2.6, pitch: 0.24, pace: 1.6 }),
          play: (() => {
            const at = cues([1.1, () => (noise.jump(), noise.water())], [2.6, () => noise.water()]);
            return (t) => {
              at(t);
              if (t > 1.1 && leap === null) leap = stage.t;
              Object.assign(pose, {
                tilt: -1.15 * from(t, 0.2, 0.8) + 1.15 * from(t, 4.2, 4.7),
                y: 0.275 + 0.11 * (from(t, 0.2, 0.8) - from(t, 4.2, 4.7)),
                wag: 0.5 * Math.sin(t * 9) * arc(t, 0.6, 4.3),
                flap: 0.7 * arc(t, 0.6, 4.3),
              });
            };
          })(),
        },
        {
          say: 'Dann ist der Teppich zu Ende. Norwegen spricht von einem vollen Erfolg.',
          secs: 7,
          play: (() => {
            const at = cues([1.2, noise.jump], [2.15, () => (stage.splash(1.5, 1.2, 0.6), noise.plop(1))]);
            return (t) => {
              at(t);
              const k = clamp((t - 1.2) / 0.95);
              Object.assign(pose, {
                wag: 0,
                x: mix(START + 0.06, 1.5, k),
                z: mix(0.3, 1.2, k),
                y: mix(0.275, -0.35, k) + 0.65 * Math.sin(k * Math.PI),
                tilt: mix(0, 1.2, k),
                flap: k > 0 && k < 1 ? 1 : 0,
              });
            };
          })(),
        },
      ],
    };
  },
};

/* ------------------------------------------------------------------ whoever writes at night */

const LETTERS = {
  H: ['x..x', 'x..x', 'xxxx', 'x..x', 'x..x'],
  A: ['.xx.', 'x..x', 'xxxx', 'x..x', 'x..x'],
  L: ['x...', 'x...', 'x...', 'x...', 'xxxx'],
  O: ['.xx.', 'x..x', 'x..x', 'x..x', '.xx.'],
};
/** The dots of a letter, and where the n-th letter of the word stands. Seen from the side the rows have to be further apart. */
const dots = (letter) =>
  LETTERS[letter].flatMap((row, z) =>
    [...row].flatMap((c, x) => (c === 'x' ? [[(x - 1.5) * 0.62, (z - 2) * 0.88]] : [])),
  );
const SLOT = (n) => (n - 2) * 2.85;
const quallen = {
  id: 'quallen',
  rank: 3,
  tune: 'cradle',
  at: OUT,
  when: { phase: ['night'], not: ['fog'] },
  tip: 'Nur nachts. Sie haben Leuchtschrift.',
  log: 'Die Quallen haben Hallo gesagt. Mit etwas Anlauf.',
  make(stage) {
    const { noise } = stage;
    const all = [
      ['H', 0],
      ['A', 1],
      ['L', 2],
      ['L', 3],
      ['O', 4],
    ].flatMap(([letter, slot]) =>
      dots(letter).map(([x, z], n) => ({
        slot,
        x,
        z,
        n,
        late: slot === 2,
        seed: Math.random() * TAU,
        far: Math.random(),
      })),
    );
    const swarm = lights(all.length);
    stage.add(swarm);
    /** 0: they drift about, 1: they stand in line. late: where the late letter is, as [x, z] of its middle. */
    const state = { order: 0, late: [13, 2.5], rush: 0, laugh: 0, wave: -1, gone: 0 };
    const [matrix, place, turn, size] = [
      new THREE.Matrix4(),
      new THREE.Vector3(),
      new THREE.Quaternion(),
      new THREE.Vector3(),
    ];
    stage.look({ y: 0, wide: 16.4, pitch: 0.78 });
    return {
      always(t) {
        all.forEach((one, i) => {
          const { slot, x, z, seed, far, late, n } = one;
          const [wx, wz] = [
            ((far * 7.3 + slot * 0.2) % 1) * 15 - 7.5 + 0.8 * Math.sin(t * 0.33 + seed),
            ((far * 3.7 + seed) % 1) * 7 - 3.5 + 0.7 * Math.cos(t * 0.29 + seed * 2),
          ];
          let [px, pz] = [SLOT(slot) + x, z];
          if (late) {
            // Whoever is late does not keep in line quite as well as the others.
            const mess = 0.28 * state.rush;
            [px, pz] = [
              state.late[0] + x + mess * Math.sin(t * 5 + n * 2),
              state.late[1] + z + mess * Math.cos(t * 4.3 + n * 3),
            ];
          }
          const k = smooth(clamp(state.order * 1.5 - far * 0.5)) * (1 - smooth(clamp(state.gone * 1.4 - far * 0.4)));
          const q = late ? 1 - smooth(clamp(state.gone * 1.4 - far * 0.4)) : k;
          const beat = Math.sin(t * 1.9 + seed);
          const lit = arc(t - state.wave, slot * 0.22 + x * 0.08, slot * 0.22 + x * 0.08 + 0.6);
          place.set(
            mix(wx, px, q),
            0.03 + 0.03 * beat + 0.42 * state.laugh * Math.abs(Math.sin(t * 9 + slot)),
            mix(wz, pz, q),
          );
          const r = 0.84 + 0.07 * beat + 0.5 * lit;
          size.set(r, 0.7 + 0.12 * beat, r);
          swarm.setMatrixAt(i, matrix.compose(place, turn, size));
        });
        swarm.instanceMatrix.needsUpdate = true;
      },
      beats: [
        { say: 'Nachts leuchten hier die Quallen.', secs: 4.8 },
        { say: 'Heute haben sie etwas vor.', secs: 6, play: (t) => (state.order = clamp((t - 0.6) / 4.4)) },
        { say: 'HA LO. Da fehlt noch jemand.', secs: 4.6 },
        {
          say: 'Das L kommt zu spät. Es stellt sich hinten an.',
          secs: 6.8,
          on: () => stage.look({ x: 1.35, y: 0, wide: 20, pitch: 0.78, pace: 1.6 }),
          play: (() => {
            const at = cues(...[0.6, 1.1, 1.6, 2.1, 2.6, 3.1].map((s, n) => [s, () => noise.plop(n)]));
            return (t) => (
              at(t),
              Object.assign(state, {
                late: [mix(13, SLOT(5), from(t, 0.3, 4.2)), 2.5 * (1 - from(t, 1.8, 4.2))],
                rush: 1 - from(t, 3.4, 4.8),
              })
            );
          })(),
        },
        {
          say: 'HA LOL. Auch gut.',
          secs: 4.4,
          play: (() => {
            const at = cues(
              ...[0.9, 1.25, 1.6, 1.95, 2.3].map((s, n) => [
                s,
                () => noise.key(660 + (n % 2) * 110, { long: 0.12, level: 0.03 }),
              ]),
            );
            return (t) => (at(t), (state.laugh = arc(t, 0.8, 3.4)));
          })(),
        },
        {
          say: 'Es gehört aber nach vorn.',
          secs: 6.2,
          on: () => stage.look({ y: 0, wide: 16.4, pitch: 0.78, pace: 0.6 }),
          play: (() => {
            const at = cues(...[0.5, 1, 1.5, 2, 2.5, 3].map((s, n) => [s, () => noise.plop(6 - n)]));
            return (t) => {
              at(t);
              const k = from(t, 0.4, 4.6);
              // Round the back of everybody, so as not to disturb.
              Object.assign(state, {
                laugh: 0,
                late: [mix(SLOT(5), SLOT(2), from(t, 0.9, 4)), 4.9 * arc(t, 0.3, 4.8) ** 0.7],
                rush: arc(t, 0.4, 5) * (k < 1 ? 1 : 0),
              });
            };
          })(),
        },
        {
          say: 'HALLO!',
          secs: 5.4,
          on: () => Object.assign(state, { late: [SLOT(2), 0], rush: 0, wave: stage.t + 0.4 }),
          play: cues(
            ...[523, 659, 784, 988, 1175].map((hz, n) => [0.4 + n * 0.22, () => stage.sound.bell(hz, 0, 0.05)]),
            [2.6, () => (state.wave = stage.t)],
          ),
        },
        {
          say: 'Du sagst auch Hallo. Leise, es ist ja Nacht.',
          secs: 8,
          play: (t) => (state.gone = clamp((t - 2.6) / 5)),
        },
      ],
    };
  },
};

export const SEA = [wal, enten, quallen, insel, klavier, sehrohr, regatta, hering];
