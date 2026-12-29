/*
 * Where presents stand: a shelf of its own in the house of whoever got them. Whoever lives there has
 * cleared it for that, so it takes the place of the first bookshelf.
 */
import * as THREE from 'three';
import { H } from '../house/shape.js';
import { placeOf, THINGS } from '../house/things.js';
import { slab } from '../kit.js';
import { Wares } from './wares.js';

/** The back is light, so that brown things show up in front of it. */
const PALE = ['#F6E6C8', '#E2CBA2'];
const board = (w, h, d, edge = 0.014) => slab(w, h, d, edge * 1.6, edge, 2, 2);
/** Two places side by side, three rows: the eye goes to the middle one first. */
const ROWS = [0.97, 1.41, 0.53];
const COLUMNS = [-0.26, 0.26];
/** How big a present may be to fit in, in metres. */
const ROOM = [0.42, 0.35, 0.36];

/** Only houses somebody lives in have it. In the builder there is none to be had. */
THINGS.gaben = {
  name: 'Regal für Geschenke',
  w: 2,
  d: 1,
  tone: 'holz',
  make(kit, tone) {
    kit.add(board(1.06, 1.9, 0.05), PALE, { p: [0, 0.97, -0.21] });
    for (const x of [-0.52, 0.52]) kit.add(board(0.06, 1.92, 0.42), tone, { p: [x, 0.96, -0.02] });
    kit.add(board(0.045, 1.4, 0.4), tone, { p: [0, 1.2, -0.02] });
    for (const y of [0.08, 0.5, 0.94, 1.38, 1.9]) kit.add(board(1.1, 0.055, 0.44), tone, { p: [0, y, -0.02] });
    // A drawer below, for the paper and the ribbons.
    kit
      .add(board(0.98, 0.34, 0.04), tone, { p: [0, 0.29, 0.17] })
      .add(slab(0.2, 0.05, 0.04, 0.02, 0.01, 2, 2), ['#FFD24A', '#E0A52A', 0.8], { p: [0, 0.31, 0.2] });
  },
};
/** The plan of somebody's house with the shelf in it. */
export function withShelf(plan) {
  const copy = plan.copy();
  const shelf = copy.things.find(({ what }) => what === 'regal');
  if (shelf) shelf.what = 'gaben';
  return copy;
}

export class Presents {
  /** home: the dwelling whose shelf it is. */
  constructor(home) {
    this.home = home;
    this.group = new THREE.Group();
    const shelf = home.plan.things.find(({ what }) => what === 'gaben');
    if (!shelf) return;
    const [x, z] = placeOf(shelf);
    this.level = shelf.j;
    this.at = { x, z };
    this.group.position.set(x, shelf.j * H, z);
    this.group.rotation.y = [0, 1, 2, 3][shelf.turn ?? 0] * (Math.PI / 2);
    home.group.add(this.group);
    this.wares = new Wares(this.group, { spots: ROWS.flatMap((y) => COLUMNS.map((u) => [u, y, 0.02])), room: ROOM });
  }

  /** goods: what has been given, the first one first. */
  show(goods, how) {
    this.wares?.show([...goods.entries()], how);
  }
  move(dt) {
    this.wares?.move(dt);
  }
}
