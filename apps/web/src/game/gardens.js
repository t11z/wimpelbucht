/*
 * All gardens of the household. The own one is worked in (gardening.js), those of the others are there to walk through
 * and to look at. Whoever moves in brings one along.
 */
import { Garden } from './garden.js';
import { ME, store } from './store.js';

export class Gardens {
  /** The gardens of the others, by who they belong to. */
  others = new Map();
  /** The ground they lie on, as soon as there is one. */
  terrain = null;

  constructor(game, { parent, own }) {
    Object.assign(this, { game, parent, own });
    this.meet(true);
  }
  get all() {
    return [this.own, ...this.others.values()];
  }

  /** Looks who has a garden here. True if somebody has come or gone. */
  meet(still) {
    const { players } = store.world;
    let moved = false;
    for (const [who, garden] of this.others)
      if (!players[who]) {
        garden.root.removeFromParent();
        this.others.delete(who);
        moved = true;
      }
    for (const who of Object.keys(players)) {
      if (who === ME) continue;
      const known = this.others.get(who);
      const garden = known ?? new Garden(this.game, { parent: this.parent, who });
      if (!known) this.others.set(who, garden);
      moved ||= !known;
      garden.refresh(still || !known);
    }
    return moved;
  }

  /** How much higher the ground is there. */
  raised(x, z) {
    let most = 0;
    for (const garden of this.all) most = Math.max(most, garden.raised(x, z));
    return most;
  }
  /** What one bumps into. */
  get solid() {
    const all = this.all.map(({ solid }) => solid);
    return { boxes: all.flatMap(({ boxes }) => boxes), circles: all.flatMap(({ circles }) => circles) };
  }

  /** What ashore.js wants of a part of the island. */
  refresh() {
    if (this.meet(false)) this.terrain?.put('garden', this.solid);
  }
  move(t, dt) {
    const { actors, calm, wind } = this.game;
    for (const garden of this.others.values())
      garden.move(t, dt, { child: actors.you, wind: calm ? 0.4 : wind, mine: false });
  }
}
