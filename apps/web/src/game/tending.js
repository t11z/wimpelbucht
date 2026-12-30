/*
 * Whatever a plant needs is given to it in the same way. One draws the can, the basket or a seed over all that are to get
 * something (strokes.js), and each of them is marked. The child goes from mark to mark in the order in which they were made,
 * and what is marked and lies on the way gets its share in passing. Nothing else is touched, however close one comes to it:
 * what one has in the hand does nothing by itself. It is over with the last mark, or as soon as one goes elsewhere.
 */

/** So many seconds it stays in the hand after the last one, and so long one tries to get a hand free for it. */
const [STAYS, WAITS] = [0.45, 1.4];
/** Whoever is at one of these has no eyes for plants. */
const BUSY = new Set(['talk', 'night', 'play', 'panel']);

/** Something one goes round with: the can, the basket, or a bag of seeds. */
export class Tending {
  /** Is it in the hand, and how much of it is there, from 0 to 1? */
  held = false;
  there = 0;
  /** How far a plant may be away that gets its share, and how far a row of a field. Metres. */
  reach = [1.02, 0.55];
  /** Something is still on its way into it, so it cannot be put away yet. */
  waits = false;

  constructor(game, { walk }) {
    Object.assign(this, { game, walk });
  }
  get you() {
    return this.game.actors.you;
  }
  /** Does somebody who has it in the hand have that hand free for it? */
  get free() {
    const { you, game } = this;
    return !you.load && !you.seat && !you.lie && !you.leap && !BUSY.has(game.chapter?.busy);
  }
  /** Is this one close enough? */
  near({ far, wide }) {
    return far < this.reach[wide ? 1 : 0];
  }
  take() {
    this.held = true;
  }
  /** Out of the hand, whatever one was at. */
  drop() {
    if (!this.held) return false;
    this.held = false;
    return true;
  }
}

export class Round {
  /** What is still to be done, as { tool, what, id }. what: which seed it is. */
  list = [];
  /** The one that is just getting its share. */
  at = null;
  /** The walk to the next one: { mark, goal, tries }. */
  way = null;
  /** What was in the hand last, for whoever goes on with it by the keyboard. */
  last = null;
  /** Seconds without anything to do, and without a free hand. */
  idle = 0;
  stuck = 0;

  /**
   * tools: { can, basket, bag }. all(tool, what): every plant that needs it now, as { id, patch, x, y, z, low, tall, far, wide?,
   * spot(), give(), last() }. patch: the garden or field it grows in. low: where the ground is. tall: how high it stands above
   * that. far: how far away the child is. wide: [x, z] from its middle to one end, for a whole row of a field. spot(): where
   * one stands for it. give(): does it, and says whether it has worked. last(): was that the last one of them?
   * work(done): for what is done by hand, see jobs.js, instead of give().
   */
  constructor(game, { walk, tools, all }) {
    Object.assign(this, { game, walk, tools, all });
  }
  get on() {
    return this.list.length > 0;
  }
  /** What one has in the hand for it. */
  get tool() {
    return Object.values(this.tools).find(({ held }) => held) ?? null;
  }
  has(tool, id) {
    return this.list.some((mark) => mark.tool === tool && mark.id === id);
  }
  add(tool, id, what = null) {
    if (this.has(tool, id)) return false;
    this.list.push({ tool, what, id });
    return true;
  }
  /** Nobody has to do the rest. */
  clear() {
    const { list } = this;
    Object.assign(this, { list: [], at: null, way: null, last: null, stuck: 0 });
    this.tool?.drop();
    this.walk.gait = 1;
    return list.length > 0;
  }
  /** The same, and one stays where one is. */
  stop() {
    if (this.way && this.walk.goal === this.way.goal) this.walk.stop();
    this.clear();
  }
  done(mark, ok = true) {
    this.list = this.list.filter((one) => one !== mark);
    if (this.at === mark) this.at = null;
    // The rules have said no, and why. They would say so again.
    if (!ok) this.clear();
  }

  move(dt) {
    const { walk, game, tools } = this;
    if (BUSY.has(game.chapter.busy)) {
      if (this.on || this.tool) this.clear();
      return;
    }
    this.goOn();
    if (!this.on) {
      this.rest(dt);
      return;
    }
    // Somebody has sent the child elsewhere.
    if (this.way && walk.goal && walk.goal !== this.way.goal) {
      this.clear();
      return;
    }
    this.idle = 0;
    const [{ tool: name, what }] = this.list;
    this.last = { name, what };
    const tool = tools[name];
    const all = new Map([...this.all(name, what)].map((one) => [one.id, one]));
    const same = (mark) => mark.tool === name && mark.what === what;
    // Whatever has got it from somebody else in the meantime does not wait any longer.
    this.list = this.list.filter((mark) => !same(mark) || mark === this.at || all.has(mark.id));
    const mine = this.list.filter((mark) => same(mark) && mark !== this.at);
    // Whoever sits gets up first, and nobody does it in a doorway.
    const here = !walk.chair && !walk.passage && !walk.led;
    const first = all.get(mine[0]?.id);
    if (first?.work && !this.at) {
      if (here) this.byHand(mine[0], first);
      return;
    }
    if (here && !this.at?.hand && !this.takes(tool, name, what, dt)) return;
    if (here && tool.held && !tool.busy) {
      const [near] = mine
        .map((mark) => ({ mark, one: all.get(mark.id) }))
        .filter(({ one }) => tool.near(one))
        .sort((a, b) => a.one.far - b.one.far);
      if (near) this.serve(tool, near, mine.length > 1);
    }
    // Whoever is at it wants to see that, and no signs in front of it.
    if (this.at) game.chapter.hush?.();
    walk.gait = tool.busy ? tool.gait : 1;
    this.go(tool, mine.find((mark) => mark !== this.at) ?? null, all);
  }
  /** It comes into the hand as soon as that is free. */
  takes(tool, name, what, dt) {
    if (tool.held) return true;
    if (tool.free) {
      this.tool?.drop();
      tool.take(what);
      this.stuck = 0;
      return true;
    }
    this.stuck += dt;
    if (this.stuck > WAITS) this.clear();
    return this.stuck > 0 && this.on;
  }
  serve(tool, { mark, one }, more) {
    this.at = mark;
    tool.serve(one, { more, done: (ok) => this.done(mark, ok) });
  }
  /** With both hands, and one stands there for it. */
  byHand(mark, one) {
    this.at = Object.assign(mark, { hand: true });
    this.tool?.drop();
    one.work((ok) => this.done(mark, ok));
  }
  /** On to the next one. By the time one is there it may have got its share in passing. */
  go(tool, mark, all) {
    const { walk, game } = this;
    if (!mark || game.keys.size || this.at?.hand) return;
    const { way } = this;
    if (way?.mark === mark) {
      if (walk.goal || tool.busy) return;
      // One is there, and it is still out of reach.
      way.tries += 1;
      if (way.tries > 2) {
        this.done(mark);
        return;
      }
    }
    const { x, z } = all.get(mark.id).spot();
    walk.to(x, z, 0.1);
    this.way = { mark, goal: walk.goal, tries: way?.mark === mark ? way.tries : 0 };
  }
  /** Whoever keeps the Enter key down while walking does the same for all they come past. */
  goOn() {
    const { game, last } = this;
    if (!last || !game.enter || !game.keys.size) return;
    const tool = this.tools[last.name];
    for (const one of this.all(last.name, last.what))
      if (!one.work && tool.near(one)) this.add(last.name, one.id, last.what);
  }
  /** Nothing is left to do. */
  rest(dt) {
    const { tool, walk } = this;
    this.way = null;
    if (!tool) return;
    walk.gait = tool.busy ? tool.gait : 1;
    this.idle = tool.busy || tool.waits || this.game.enter ? 0 : this.idle + dt;
    if (this.idle > STAYS) this.clear();
  }
}
