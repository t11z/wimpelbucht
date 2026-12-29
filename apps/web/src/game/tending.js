/*
 * Whatever a plant needs is given to it in the same way. A click on the first one takes the right thing into one's hand:
 * the can if it is thirsty, the basket if it is ripe. Whoever walks on does the same for every plant on the way, and a
 * field goes row by row. It ends when one puts the thing away, or by itself once there is nothing left to do close by.
 * One carries either the can or the basket, never both.
 */

/** How far a plant may be away that gets its share in passing, and how far a row of a field. Metres. */
const [REACH, ROW] = [1.02, 0.55];
/** Something has to be this near for the can or the basket to stay. */
export const NEAR = 6;
/** So many seconds it stays after that. The same goes for whoever has walked about for a while past nothing at all. */
const [STAYS, WANDERS] = [1.5, 3];

export class Tending {
  /** How much of it is there, from 0 to 1, and for how many seconds more. */
  there = 0;
  left = 0;
  /** Is it in the hand, and for which kind of plants? */
  held = false;
  kind = null;
  /** So many plants have got something since it was taken, and so long one has walked since the last one. */
  many = 0;
  idle = 0;
  /** The other one of the two. */
  other = null;

  /**
   * all(kind): every plant that needs it now: { id, x, y, z, far, wide?, give(loud), last() }. far: how far away the child
   * is. wide: [x, z] from its middle to one end, for a whole row of a field. give() does it and says whether it has worked,
   * last() whether that was the last one of them.
   */
  constructor(game, { walk, all }) {
    Object.assign(this, { game, walk, all });
  }
  get you() {
    return this.game.actors.you;
  }
  /** Has one plant got something, and are there more of them close by? */
  get more() {
    return this.held && this.many > 0 && [...this.all(this.kind)].some(({ wide, far }) => !wide && far < NEAR);
  }
  /** Does somebody who has it in the hand have that hand free for it? */
  get free() {
    const { you, game } = this;
    return !you.load && !you.seat && !you.lie && !you.leap && !BUSY.has(game.chapter?.busy);
  }
  /** kind: which plants it is meant for, where there are several kinds. */
  take(kind = null) {
    this.other?.drop();
    if (!this.held || kind !== this.kind) this.many = 0;
    Object.assign(this, { held: true, kind, left: STAYS, idle: 0 });
  }
  /** Whatever is close enough while one walks past, the nearest first. */
  passed(all) {
    if (this.walk.speed < 0.5) return [];
    return all.filter(({ far, wide }) => far < (wide ? ROW : REACH)).sort((a, b) => a.far - b.far);
  }
  /** It stays as long as it is of use. at: something is being done with it right now. */
  stay(dt, all, at) {
    if (at) this.idle = 0;
    else if (this.walk.speed > 0.5) this.idle += dt;
    const useful = at || (this.idle < WANDERS && all.some(({ far }) => far < NEAR));
    this.left = useful ? STAYS : Math.max(0, this.left - dt);
    if (!this.left) this.drop();
  }
  /** Out of the hand, wherever one was with it. */
  drop() {
    if (!this.held) return false;
    Object.assign(this, { held: false, left: 0 });
    return true;
  }
}
/** Whoever is at one of these has no eyes for plants. */
const BUSY = new Set(['talk', 'night', 'play', 'panel']);
