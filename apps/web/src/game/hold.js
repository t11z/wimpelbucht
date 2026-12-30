/*
 * The crates on the deck of the own boat: beside the mast, one on top of the other, and what is in them looks out. The
 * place of a crate stays its place as long as it is on board.
 */
import * as THREE from 'three';
import { crateOf } from './flights.js';
import { content, store } from './store.js';

/** So big is a crate on deck, compared with one in the hand, and so far one stands above the other. */
const [SIZE, LEVEL] = [0.92, 0.26];
/** To the right or to the left of the mast, and how far up. */
const SLOTS = [
  [1, 0],
  [-1, 0],
  [1, 1],
  [-1, 1],
  [1, 2],
  [-1, 2],
];
const BESIDE = 0.4;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Hold {
  /** What stands in each place: { good, box }. */
  slots = SLOTS.map(() => null);
  known = null;

  constructor(boat) {
    this.boat = boat;
    this.group = new THREE.Group();
    boat.hull.add(this.group);
  }
  /** One place in the frame of the hull. */
  place(n) {
    const { deck, mast } = this.boat.plan;
    const [side, up] = SLOTS[n];
    // Nobody stacks crates that straight.
    return V(side * BESIDE + 0.02 * Math.sin(n * 2.3), deck + up * LEVEL, mast + 0.03 * Math.sin(n * 4.1));
  }
  spot = (n) => this.boat.hull.localToWorld(this.place(n));

  /** Looks at what is on board. came: the places of what is new there, went: [place, good] of what is gone. */
  look() {
    const { hold } = store.me;
    const [came, went] = [[], []];
    if (hold === this.known || !this.boat.plan) return { came, went };
    this.known = hold;
    const want = Object.entries(hold).flatMap(([good, n]) =>
      Array.from({ length: content.goods[good].crate ? Math.ceil(n / content.goods[good].crate) : 0 }, () => good),
    );
    this.slots.forEach((one, n) => {
      if (!one) return;
      const i = want.indexOf(one.good);
      if (i >= 0) {
        want.splice(i, 1);
        return;
      }
      one.box.removeFromParent();
      this.slots[n] = null;
      went.push([n, one.good]);
    });
    for (const good of want) {
      const n = this.slots.indexOf(null);
      if (n < 0) break;
      const box = crateOf(good);
      box.scale.setScalar(SIZE);
      box.rotation.y = 0.16 * Math.sin(n * 5.7);
      this.group.add(box);
      this.slots[n] = { good, box };
      came.push(n);
    }
    this.dress();
    return { came, went };
  }
  /** Another boat has its deck somewhere else. */
  dress() {
    this.slots.forEach((one, n) => one?.box.position.copy(this.place(n)));
  }
  /** Not there yet, or just put down. */
  put(n, there = true) {
    if (this.slots[n]) this.slots[n].box.visible = there;
  }
}
