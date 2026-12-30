/* Goods that stand somewhere to be seen: on a shelf, on a table, in a chest that is open. Whatever is new grows into its place. */
import * as THREE from 'three';
import { good } from './goods.js';

const box = new THREE.Box3();
const size = new THREE.Vector3();
const back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;

export class Wares {
  /** By the number of the place: { id, one, grown }. */
  shown = new Map();

  /** spots: where something may stand, in the frame of the parent. room: how big it may be, in metres. turn: which way it looks. */
  constructor(parent, { spots, room, turn = 0 }) {
    Object.assign(this, { spots, room, turn });
    this.group = new THREE.Group();
    parent.add(this.group);
  }

  /** goods: [place, id] of all that is there. */
  show(goods, { still = false } = {}) {
    const wanted = new Map(goods);
    for (const [n, { id, one }] of this.shown) {
      if (wanted.get(n) === id) continue;
      one.removeFromParent();
      this.shown.delete(n);
    }
    for (const [n, id] of wanted) {
      if (this.shown.has(n) || !this.spots[n]) continue;
      const thing = good(id, n);
      box.setFromObject(thing).getSize(size);
      const s = Math.min(this.room[0] / size.x, this.room[1] / size.y, this.room[2] / size.z, 0.6);
      thing.scale.setScalar(s);
      thing.position.set((-(box.min.x + box.max.x) / 2) * s, -box.min.y * s, (-(box.min.z + box.max.z) / 2) * s);
      const one = new THREE.Group().add(thing);
      one.position.set(...this.spots[n]);
      one.rotation.y = this.turn;
      one.scale.setScalar(still ? 1 : 0.01);
      this.group.add(one);
      this.shown.set(n, { id, one, grown: still ? 1 : 0 });
    }
  }
  move(dt) {
    for (const ware of this.shown.values()) {
      if (ware.grown === 1) continue;
      ware.grown = Math.min(1, ware.grown + dt * 2.2);
      ware.one.scale.setScalar(Math.max(0.01, back(ware.grown)));
    }
  }
  remove() {
    this.group.removeFromParent();
    this.shown.clear();
  }
}
