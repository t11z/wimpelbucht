/*
 * The holes of an island that one can look into, as they are from outside: what is around them, the dark in them, eyes
 * that look out until somebody comes close, and a sheet with a name on it. What goes on in there is up to scene.js.
 */
import { isOn } from '@wimpelbucht/packs/scene';
import * as THREE from 'three';
import { clamp, ease } from '../actors.js';
import { ball, Kit, turned, VEIL } from '../kit.js';
import { body, isStill } from './draw.js';

const DEG = Math.PI / 180;
/** Bark is not flat. So the dark lies this far in front of the middle of a hole, and the eyes lie on it. */
const DARK = 0.046;
/** They look as if they were so far behind the hole. Metres. */
const DEEP = 0.22;
/** Nobody looks out at somebody further away than this, and whoever is closer than that finds them gone. */
const [FAR, NEAR] = [18, 1.5];
/** They blink after so many seconds at least, up to so many more, and it takes so long. */
const [REST, MORE, BLINK] = [1.5, 4, 0.18];
const NIGHT = ['#2A1B2E', '#1D1224'];
/** The white of an eye is lighter than anything around it, also at night. The same as in the scenes. */
const WHITE = ['#FFFBF2', '#E4DCEB', 0, 0.42];
const PUPIL = ['#5A4066', '#43304F'];
const GLINT = ['#FFFFFF', '#FFFFFF', 0, 1];

/** An eye with the radius 1 looks to the front: what is white, and what moves about on it. */
const white = () => new Kit().add(ball(1, 1, 0.24, 14), WHITE).geometry();
const pupil = () =>
  new Kit()
    .add(ball(0.56, 0.62, 0.12, 11), PUPIL, { p: [0, 0, 0.24] })
    .add(ball(0.17, 0.17, 0.08, 7), GLINT, { p: [-0.2, 0.24, 0.35] })
    .geometry();

/** What is written on the sheet of a hole, in the frame of the thing. tips: so many degrees it hangs crooked. */
export function lettersOf({ tones }, { name: { at, size, tone } }, text, { tips = 0, material } = {}) {
  return body(
    {
      tones,
      parts: [{ shape: 'words', size, text: { de: text }, high: size[1] * 0.82, tone, at, turn: [0, 0, tips] }],
    },
    { material },
  ).group;
}
/** How whoever lives there writes their own name: the first letter, and then it begins once more. */
export function plateOf(name) {
  const [first = 'D', next = '', ...rest] = [...(name?.trim() || 'Du')];
  return `${first.toLocaleUpperCase('de')}. ${next.toLocaleUpperCase('de')}${rest.join('')}`.trim();
}

/**
 * one: the drawing of the island. crowd: whatever does not move there, and most frames do not. spot: from there into the
 * world. names: what is written on each of the sheets, by the name of the hole. made: of what, as body() wants it.
 */
export function holesOf(one, { group, crowd, spot, names, made }) {
  const dark = new Kit();
  let many = 0;
  const all = Object.entries(one.peeps).map(([id, peep]) => {
    const thing = one.things[peep.thing];
    const turn = (peep.turn ?? 0) * DEG;
    const [x, y, z] = peep.at;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    /** From the frame of the thing to the island. */
    const on = ([u, v, w]) => new THREE.Vector3(x + u * c + w * s, y + v, z - u * s + w * c);
    const drawn = { ...one, ...thing };
    if (isStill(thing)) crowd.add(drawn, { x, y, z, turn });
    else {
      const frame = body(drawn, made).group;
      frame.position.set(x, y, z);
      frame.rotation.y = turn;
      group.add(frame);
    }
    const { at: hole, r } = thing.hole;
    const middle = on(hole);
    const { x: mx, y: my, z: mz } = on([hole[0], hole[1], hole[2] + DARK]);
    const disc = turned(
      [
        [r, 0],
        [0, 0],
      ],
      26,
    );
    disc.rotateX(Math.PI / 2);
    dark.add(disc, NIGHT, { p: [mx, my, mz], r: [0, peep.turn ?? 0, 0] });
    const most = Math.max(peep.eyes.length, ...peep.scenes.map(({ eyes = [] }) => eyes.length));
    const first = many;
    many += most;
    return {
      id,
      peep,
      thing,
      drawn,
      r,
      turn,
      /** Where it is in the world. */
      at: new THREE.Vector3(spot([middle.x, middle.z]).x, middle.y, spot([middle.x, middle.z]).z),
      /** The scene that is on, and what is written on the sheet by now. */
      scene: null,
      text: null,
      letters: null,
      /** Which of all the eyes are its own, where the middle is, which way is to the side and which to the front. */
      own: {
        first,
        most,
        middle,
        s,
        c,
        way: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn),
      },
      /** Whether they are open, how long until they are about to be, and when they blink. */
      eyes: { open: 0, wait: 0, blink: REST + (first % 7) * 0.6 },
    };
  });
  if (all.length) {
    const mesh = dark.mesh([0, 0, 0], VEIL);
    mesh.castShadow = false;
    group.add(mesh);
  }
  const [whites, pupils] = [white, pupil].map((make) => {
    const mesh = new THREE.InstancedMesh(make(), VEIL, Math.max(1, many));
    Object.assign(mesh, { count: many, castShadow: false, receiveShadow: false, frustumCulled: false, visible: false });
    group.add(mesh);
    return mesh;
  });
  const [matrix, at, size] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()];
  /** From the island to the frame of a hole: to the side, up, and to the front. */
  const inside = ({ middle, s, c }, { x, y, z }, out) => {
    const [dx, dz] = [x - middle.x, z - middle.z];
    return out.set(dx * c - dz * s, y - middle.y, dx * s + dz * c);
  };
  const origin = spot([0, 0]);
  const [lens, head] = [new THREE.Vector3(), new THREE.Vector3()];

  function look(hole, dt, camera, child) {
    const { own, eyes, r, peep, scene } = hole;
    const list = scene?.eyes ?? peep.eyes;
    inside(own, child, head);
    const far = head.length();
    const wants = far < FAR && far > NEAR && head.z > -1;
    if (!wants) eyes.wait = 0.25 + Math.random() * 1.3;
    else eyes.wait = Math.max(0, eyes.wait - dt);
    const open = wants && !eyes.wait ? 1 : 0;
    eyes.open += (open - eyes.open) * ease(open ? 9 : 16, dt);
    if (Math.abs(open - eyes.open) < 0.01) eyes.open = open;
    eyes.blink -= dt;
    if (eyes.blink < 0) eyes.blink = REST + Math.random() * MORE;
    const lid = clamp(Math.abs(eyes.blink - BLINK / 2) / (BLINK / 2), 0, 1);
    // What lies behind a hole is seen through another part of it from every side.
    inside(own, camera, lens);
    const k = DEEP / (Math.max(0.2, lens.z) + DEEP);
    for (let n = 0; n < own.most; n += 1) {
      const eye = n < list.length ? list[n] : null;
      const high = eye ? eyes.open * lid : 0;
      if (high < 0.03) {
        matrix.makeScale(0, 0, 0);
        whites.setMatrixAt(own.first + n, matrix);
        pupils.setMatrixAt(own.first + n, matrix);
        continue;
      }
      const radius = eye.r * r;
      let u = lens.x * k + eye.at[0] * r * (1 - k);
      let v = lens.y * k + eye.at[1] * r * (1 - k);
      const most = Math.max(0, r - radius * 1.02);
      const out = Math.hypot(u, v);
      if (out > most) [u, v] = [(u / out) * most, (v / out) * most];
      const set = (mesh, du, dv) => {
        const [a, b] = [u + du, v + dv];
        at.set(own.middle.x + a * own.c + DARK * own.s, own.middle.y + b, own.middle.z - a * own.s + DARK * own.c);
        mesh.setMatrixAt(own.first + n, matrix.compose(at, own.way, size.set(radius, radius * high, radius)));
      };
      set(whites, 0, 0);
      set(pupils, (head.x / far) * radius * 0.34, (head.y / far) * radius * 0.3 * high);
    }
    return eyes.open > 0;
  }

  return {
    all,
    of: (id) => all.find((hole) => hole.id === id),
    /**
     * Looks at the world again. phase, day: what time it is. seen: all holes somebody has looked into, by their names.
     * name: what that is, for the sheet they get themselves one day.
     */
    refresh({ phase, day, seen, name }) {
      for (const hole of all) {
        const { id, peep, drawn, turn } = hole;
        const rest = all.every((other) => other === hole || seen.includes(other.id));
        hole.scene = isOn(peep.scenes, { phase, day, seen: rest });
        const text = hole.scene.own ? plateOf(name) : names[id].name;
        if (!drawn.hole.name || text === hole.text) continue;
        hole.letters?.removeFromParent();
        hole.letters?.traverse((o) => {
          o.geometry?.dispose();
          o.material?.map?.dispose?.();
        });
        hole.text = text;
        hole.letters = lettersOf(one, drawn.hole, text, { tips: peep.tips, ...made });
        hole.letters.position.set(...peep.at);
        hole.letters.rotation.y = turn;
        group.add(hole.letters);
      }
    },
    /** camera: from where one sees them. child: whom they look at. Both are places in the world. */
    move(dt, camera, child) {
      const from = ({ x, y, z }) => ({ x: x - origin.x, y, z: z - origin.z });
      const [seen, by] = [from(camera), from(child)];
      let some = false;
      for (const hole of all) some = look(hole, dt, seen, by) || some;
      for (const mesh of [whites, pupils]) {
        mesh.visible = some;
        mesh.instanceMatrix.needsUpdate = some;
      }
    },
  };
}
