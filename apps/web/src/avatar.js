/*
 * The player: a figure without a species. Whatever somebody puts together is a recipe, a plain
 * object of choices and colours, and this file turns it into a figure with the same joints as the
 * characters of Plauderkiste. Units and axes are those of the drawings.
 */
import * as THREE from 'three';
import { deep, dyeWith, furMaterial, KIND, lightness, mix, Pieces } from './dye.js';
import { Face } from './faces.js';
import { UNIT } from './figures/figures.js';
import { STYLES } from './hair.js';
import { Body, ball, lifted, limb, paint, pillow, quality, sweep, toon } from './kit.js';
import { drawFace, eyeSize } from './look.js';
import { BACKS, EARS, FEET, HAIR, HORNS, TAILS, TORSOS, tuft } from './parts.js';
import { along, NECK, noseOf, Skull, SLOT, snoutOf } from './skull.js';
import { coverOf, covers, dress } from './wardrobe.js';

const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ the figure */

const node = (parent) => {
  const group = new THREE.Group();
  group.userData.rest = new THREE.Vector3();
  parent.add(group);
  return group;
};
const rest = (group, x, y, z) => {
  group.userData.rest.set(x, y, z);
  group.position.set(x, y, z);
};

export class Avatar {
  id = 'you';
  name = '';
  keys = new Map();
  parts = new Map();
  gills = [];
  /** Between the thumb and the fingers of the right hand, as seen from its shoulder. */
  grip = [37, -95, 25];

  constructor() {
    this.root = new THREE.Group();
    this.hop = node(this.root);
    this.legs = [node(this.hop), node(this.hop)];
    this.shins = this.legs.map(node);
    this.feet = this.legs.map(node);
    this.trunk = node(this.hop);
    this.shape = node(this.trunk);
    this.tail = node(this.trunk);
    this.back = node(this.trunk);
    this.wings = [node(this.back), node(this.back)];
    this.wings[0].scale.x = -1;
    this.armL = node(this.trunk);
    this.armR = node(this.trunk);
    this.head = node(this.trunk);
    this.skullNode = node(this.head);
    this.ears = [node(this.skullNode), node(this.skullNode)];
    this.jaw = node(this.skullNode);
    this.manes = [node(this.skullNode), node(this.skullNode)];
    this.fur = furMaterial();
    this.root.scale.setScalar(UNIT);
  }

  /** Builds a part only if the choices it depends on have changed. */
  part(name, key, parent, make) {
    const now = `${key}|${quality.detail}`;
    if (this.keys.get(name) === now) return false;
    this.keys.set(name, now);
    const old = this.parts.get(name);
    if (old) {
      old.removeFromParent();
      old.traverse((o) => o.geometry?.dispose());
    }
    this.parts.delete(name);
    const mesh = make();
    if (mesh) {
      parent.add(mesh);
      this.parts.set(name, mesh);
    }
    return true;
  }

  /** Puts a recipe on. The drawn face follows a moment later, because pictures take a moment. */
  async set(r) {
    this.recipe = r;
    this.root.scale.setScalar(UNIT * (r.size ?? 1));
    const { fur } = this;
    const pieces = (pivot, fill, material = fur) => {
      const kit = new Pieces();
      fill(kit);
      return kit.empty ? null : kit.mesh(pivot, material);
    };

    /* sizes: the body may be stretched, hands, feet and head keep their shape */
    const belly = r.belly ?? 1;
    const hip = 24 + 68 * (r.legs ?? 1);
    const tall = r.body ?? 1;
    const torso = TORSOS[r.build] ?? TORSOS.birne;
    this.torso = new Body(torso.rings);
    this.legs.forEach((leg, i) => rest(leg, (i ? 1 : -1) * 30 * belly ** 0.6, hip, 0));
    this.shins.forEach((shin) => shin.scale.set(1, hip / 92, 1));
    this.feet.forEach((foot) => rest(foot, 0, -hip, 0));
    rest(this.trunk, 0, hip, 0);
    this.shape.scale.set(belly, tall, belly);
    const arm = torso.arm * belly ** 0.75;
    rest(this.armL, -arm, 121 * tall, 0);
    rest(this.armR, arm, 121 * tall, 0);
    rest(this.head, 0, (NECK - 92) * tall, 0);
    this.head.scale.setScalar(r.headSize ?? 1);
    rest(this.tail, 0, 12 * tall, -48 * belly);
    rest(this.back, 0, 94 * tall, -48 * belly);

    /* torso */
    this.part('torso', `${r.build} ${r.coat}`, this.shape, () =>
      pieces([0, 92, 0], (kit) => {
        kit.add(this.torso.skin(48, 34), SLOT.fur, { kind: KIND.torso });
        if (r.coat === 'flauschig')
          for (const s of [-1, 1])
            for (const [y, l, a] of [
              [156, 21, 62],
              [141, 25, 86],
              [126, 20, 110],
            ]) {
              const p = this.torso.point(this.torso.at(y), s * 1.45, -5);
              kit.add(tuft(10, l), SLOT.fur, { kind: KIND.torso }, { p: [p.x, y, p.z], r: [0, 0, -s * a] });
            }
      }),
    );

    /* legs and feet */
    [-1, 1].forEach((s, i) => {
      this.part(`leg${i}`, 'leg', this.shins[i], () =>
        pieces([s * 30, 92, 0], (kit) =>
          kit.add(limb([s * 30, 96, 0], [s * 32, 23, 2], 21.5, 18, 20), SLOT.fur, {
            kind: KIND.limb,
            along: (x, y) => (94 - y) / 92,
          }),
        ),
      );
      const bare = ['nichts', 'sandale'].includes(r.wear.shoes?.kind ?? 'nichts');
      this.part(`foot${i}`, bare ? r.feet : 'shoe', this.feet[i], () =>
        bare ? pieces([s * 30, 0, 0], (kit) => (FEET[r.feet] ?? FEET.pfote)(kit, s)) : null,
      );
    });

    /* arms, hanging, with a thumb and three soft fingers */
    [-1, 1].forEach((s, i) => {
      this.part(`arm${i}`, `${r.coat}`, i ? this.armR : this.armL, () =>
        pieces([s * 47, 213, 0], (kit) => {
          const line = [
            [s * 44, 215, 0],
            [s * 71, 193, 3],
            [s * 85, 163, 9],
            [s * 88, 134, 16],
          ];
          const t = along([...line, [s * 88, 112, 20]]);
          kit.add(sweep(line, [16.5, 15.5, 14, 13.4], { rows: 26, seg: 18 }), SLOT.fur, { kind: KIND.limb, along: t });
          kit.add(ball(16.5, 16.5, 15, 20), SLOT.fur, { kind: KIND.limb, along: t }, { p: [s * 88.5, 126, 17] });
          for (const [dx, dz] of [
            [-9, 5],
            [0, 9],
            [9, 5],
          ])
            kit.add(
              limb([s * 88.5 + dx * 0.8, 118, 18 + dz * 0.7], [s * 88.5 + dx, 108, 20 + dz], 6.4, 6, 12),
              SLOT.fur,
              { kind: KIND.limb, along: 0.97 },
            );
          kit.add(limb([s * 78, 126, 25], [s * 72, 119, 31], 6.2, 5.6, 12), SLOT.fur, { kind: KIND.limb, along: 0.95 });
          if (r.coat === 'flauschig')
            for (const [y, l, a] of [
              [172, 18, 74],
              [161, 16, 100],
            ])
              kit.add(tuft(8, l), SLOT.fur, { kind: KIND.limb, along: 0.5 }, { p: [s * 92, y, 7], r: [0, 0, -s * a] });
        }),
      );
    });

    /* tail and back */
    this.part('tail', r.tail, this.tail, () => TAILS[r.tail] && pieces([0, 104, -48], TAILS[r.tail]));
    const back = BACKS[r.back];
    this.part('shell', back?.still ? r.back : '', this.back, () => back?.still && pieces([0, 186, -48], back.still));
    this.wings.forEach((wing, i) => wing.scale.set((i ? 1 : -1) * 1.3, 1.24, 1));
    this.wings.forEach((wing, i) =>
      this.part(`wing${i}`, back?.wing ? r.back : '', wing, () => back?.wing && pieces([0, 186, -48], back.wing, fur)),
    );

    /* head */
    const skull = new Skull(r.skull);
    const snout = snoutOf(r.snout, skull);
    skull.bump = snout.bump;
    this.skull = skull;
    const pivot = [0, NECK, 0];
    const shape = {
      centre: [0, skull.cy, 0],
      outline: skull.outline,
      front: skull.front,
      back: skull.back,
      bump: snout.bump,
      nu: 88,
      nv: 48,
    };
    this.part('skull', `${r.skull} ${r.snout} ${r.coat}`, this.skullNode, () =>
      pieces(pivot, (kit) => {
        kit.add(lifted(pillow(shape)), SLOT.fur, { kind: KIND.head });
        if (r.coat === 'flauschig')
          for (const s of [-1, 1])
            for (const [dy, l, a] of [
              [-14, 24, 78],
              [-29, 28, 96],
              [-44, 23, 116],
            ]) {
              const x = skull.half(dy);
              kit.add(
                tuft(12, l),
                SLOT.fur,
                { kind: KIND.head },
                { p: [s * (x - 9), skull.cy + dy, 6], r: [0, 0, -s * a] },
              );
            }
      }),
    );
    const { nose, jaw, hinge } = noseOf(r.snout, skull, snout);
    const noseKey = `${r.skull} ${r.snout}`;
    this.part('nose', noseKey, this.skullNode, () => (nose.empty ? null : nose.mesh(pivot, fur)));
    if (hinge) rest(this.jaw, hinge[0], hinge[1] - NECK, hinge[2]);
    this.part('jaw', noseKey, this.jaw, () => (jaw.empty ? null : jaw.mesh(hinge, fur)));
    [-1, 1].forEach((s, i) => {
      this.part(`ear${i}`, `${r.skull} ${r.ears}`, this.ears[i], () => {
        const make = EARS[r.ears];
        if (!make) return null;
        const kit = new Pieces();
        const at = make(kit, skull, s);
        rest(this.ears[i], at[0], at[1] - NECK, at[2]);
        return kit.mesh(at, fur);
      });
    });
    this.part(
      'horns',
      `${r.skull} ${r.horns}`,
      this.skullNode,
      () => HORNS[r.horns] && pieces(pivot, (kit) => HORNS[r.horns](kit, skull)),
    );
    const cover = covers(r.wear.hat?.kind ?? 'nichts') ? r.wear.hat.kind : '';
    // Under a headscarf neither hair nor ears show.
    const wrapped = r.wear.hat?.kind === 'kopftuch';
    this.ears.forEach((ear) => (ear.visible = !wrapped));
    const style = wrapped ? null : r.human ? STYLES[r.hair] : HAIR[r.hair];
    const manes = [];
    const hair = `${r.human ? 'human' : ''} ${r.skull} ${r.hair} ${wrapped} ${cover}`;
    this.part(
      'hair',
      hair,
      this.skullNode,
      () =>
        style &&
        pieces(pivot, (kit) => {
          style(kit, skull, (p) => {
            const mane = new Pieces();
            manes.push([mane, p]);
            return mane;
          });
          if (!cover) return;
          const room = coverOf(r, this.torso, skull);
          for (const p of [kit, ...manes.map(([mane]) => mane)]) room.press(p);
        }),
    );
    this.manes.forEach((mane, i) =>
      this.part(`mane${i}`, hair, mane, () => {
        if (!manes[i]) return null;
        const [kit, p] = manes[i];
        rest(mane, p.x, p.y - NECK, p.z);
        return kit.mesh([p.x, p.y, p.z], fur);
      }),
    );

    /* where the features of the face sit */
    const size = eyeSize(r);
    const eyes = {
      ex: Math.max(skull.w * (r.human ? 0.43 : 0.415), size.rx + 7),
      ey: skull.cy + skull.h * (r.human ? 0.02 : r.eyes === 'knopf' ? 0.04 : 0.12),
    };
    this.eyes = { ...eyes, ...size };

    dress(this, r);
    this.colour(r);

    /* the drawn face */
    const region = [-skull.w - 12, -skull.top - 6, skull.w + 12, -skull.cy + skull.h + 8];
    if (
      this.part('mask', `${r.skull} ${r.snout}`, this.skullNode, () => {
        const geometry = lifted(pillow({ ...shape, region, out: 1.1 }));
        geometry.translate(0, -NECK, 0);
        paint(geometry, ['#FFFFFF', '#E9DCE6', 0, 0]);
        const mesh = new THREE.Mesh(
          geometry,
          toon({ map: this.face?.texture ?? null, transparent: true, decal: 2, aloof: '1.0' }),
        );
        mesh.receiveShadow = true;
        mesh.renderOrder = 2;
        mesh.visible = Boolean(this.face);
        return mesh;
      })
    );
    const c = r.colours;
    const faceKey = [
      r.skull,
      r.snout,
      r.eyes,
      r.eyeSize,
      r.pupils,
      r.lashes,
      r.brows,
      r.teeth,
      r.cheeks,
      r.hair === 'keine',
      c.iris,
      c.fur,
      c.hair,
      c.brows,
      c.blush,
      r.human && c.mark,
    ].join();
    if (faceKey !== this.faceKey) {
      this.faceKey = faceKey;
      const drawing = drawFace(r, {
        ...eyes,
        ...snout.mouth,
        nostrils: snout.nostrils,
        pale: lightness(r.faceMark === 'keine' ? c.fur : c.light) > 0.55,
      });
      const scale = quality.detail < 1 ? 2.8 : 3.6;
      const face = await Face.of(drawing, region, { scale });
      if (faceKey !== this.faceKey) return this;
      if (this.face) Object.assign(face.state, this.face.state);
      face.drowsy = r.eyes === 'muede' ? 0.36 : 0;
      face.key = '';
      face.draw();
      this.face?.texture.dispose();
      this.face = face;
    }
    const mask = this.parts.get('mask');
    if (mask.material.map !== this.face.texture) {
      mask.material.map = this.face.texture;
      mask.material.needsUpdate = true;
    }
    mask.visible = true;
    return this;
  }

  /** Colours and patterns alone: no shape changes, so this may run while a finger moves. */
  colour(r) {
    const c = r.colours;
    const skin = r.ears === 'mensch' || r.ears === 'elf';
    const inner = skin ? deep(c.fur) : mix(c.light, '#EE7F8B', 0.42);
    const horn = r.human ? mix(c.fur, c.hair, 0.62) : c.horn;
    dyeWith(this.fur, [c.fur, c.light, c.mark, c.hair, horn, deep(horn, 2), inner, c.nose]);
    const pattern = ['uni', 'flecken', 'streifen', 'punkte', 'kuh', 'ringel', 'halb', 'verlauf'].indexOf(r.pattern);
    const mark = ['keine', 'schnauze', 'maske', 'blesse', 'panda', 'binde'].indexOf(r.faceMark);
    const { uMarks, uMuzzle, uEyes } = this.fur.userData.uniforms;
    uMarks.value.set(
      Math.max(0, pattern),
      Math.max(0, mark),
      r.tips === 'dunkel' ? 1 : r.tips === 'hell' ? 2 : 0,
      r.human ? 2 : r.bellyMark ? 1 : 0,
    );
    const snout = snoutOf(r.snout, this.skull);
    uMuzzle.value.set(...snout.muzzle);
    uEyes.value.set(this.eyes.ex, this.eyes.ey, this.eyes.ry, r.seed ?? 0);
    this.garments?.colour(r);
  }

  get height() {
    return (
      (this.head.position.y + this.trunk.position.y + (this.skull.top - NECK) * this.head.scale.y) * this.root.scale.y
    );
  }
  reach = 0.5;
  /** How far the arms are held off by what is worn, in radians. */
  spread = 0;
  stride = 0.4;
  shadow = 0.42;

  /** What moves by itself: ears, tail, wings, beak. */
  live({ t, step, s, wind, mood, talking }) {
    const pace = mood === 'happy' ? 0.7 : 3.2;
    this.tail.rotation.set(
      0,
      step * 0.2 * s + 0.1 * Math.sin((t / pace) * TAU),
      0.05 * Math.sin((t / pace) * TAU + 0.6) - 0.06 * s,
    );
    if (!this.recipe.human)
      this.ears.forEach((ear, i) => {
        const flick = Math.max(0, Math.sin(t * (i ? 0.61 : 0.83) + i * 2)) ** 40;
        ear.rotation.z =
          flick * (i ? -0.2 : 0.2) +
          (this.recipe.ears === 'haenge' || this.recipe.ears === 'hase' ? step * 0.06 * s : 0);
        if (this.recipe.ears === 'kiemen') ear.rotation.z = 0.05 * Math.sin(t * 1.7 + i);
      });
    const fast = this.recipe.back === 'falter' ? 2.4 : 1;
    this.wings.forEach(
      (wing, i) =>
        (wing.rotation.y =
          (i ? -1 : 1) *
          ((mood === 'happy' ? 0.5 : 0.16) * (0.5 + 0.5 * Math.sin(t * fast * (mood === 'happy' ? 9 : 1.6))) - 0.1)),
    );
    this.manes.forEach((mane, i) =>
      mane.rotation.set(
        0.05 * Math.sin(t * 1.9 + i) * (0.5 + wind) + 0.1 * Math.abs(step) * s,
        0,
        (i ? -1 : 1) * 0.03 * Math.sin(t * 1.6 + i * 2) + step * 0.1 * s,
      ),
    );
    this.jaw.rotation.x = talking
      ? 0.12 + 0.2 * Math.abs(Math.sin(t * 13))
      : mood === 'happy'
        ? 0.3
        : mood === 'amazed'
          ? 0.4
          : 0;
    this.garments?.live({ t, step, s, wind });
  }
}
