/*
 * What somebody else in the household holds, and what they do with it. It is the same hand as the own one (hand.js), only
 * in a game where nothing makes a sound, nobody gives advice, and nothing changes the world.
 */
import { Hand } from './hand.js';
import { content } from './store.js';

const nothing = () => {};
/** Whatever it is told to do, it does nothing. */
export const SILENT = new Proxy({}, { get: () => nothing });

/** The game as it looks from where they are. walk: how they move, see others.js. */
function around(friend, walk) {
  const { game } = friend;
  const chapter = {
    walk,
    can: {
      get held() {
        return friend.water > 0;
      },
      get there() {
        return Number(this.held);
      },
    },
    get jobs() {
      return friend.jobs;
    },
    get terrain() {
      return game.chapter.terrain;
    },
    get folk() {
      return game.chapter.folk;
    },
    get busy() {
      return { sleep: 'night', feast: 'play' }[friend.did] ?? null;
    },
    redraw: nothing,
  };
  const value = (it) => ({ value: it });
  return Object.create(game, {
    chapter: value(chapter),
    actors: value(Object.create(game.actors, { you: value(friend.actor) })),
    noise: value(SILENT),
    guide: value(null),
    hint: value(nothing),
    hud: value({ word: (say, at) => friend.close && game.hud.word(say, at) }),
    within: { get: () => Boolean(friend.where?.startsWith('home:')) },
    // There is one lamp to spare, and it goes to the own light first.
    shore: value(
      Object.create(game.shore, { spare: value((light) => !game.hand.mine?.glows && game.shore.spare(light)) }),
    ),
  });
}

export class TheirHand extends Hand {
  tells = false;
  /** How often the thing has been used as far as one has seen it, or null if one has not seen how it began. */
  known = null;
  /** For how many seconds they have been in the picture. */
  long = 0;

  constructor(friend, walk) {
    super(around(friend, walk), null);
    this.friend = friend;
  }
  get id() {
    const { hand = null } = this.friend.player ?? {};
    // It looks as if they were still eating when they have finished already.
    const eats = this.act && hand === null && content.goods[this.shown]?.eaten;
    return eats ? this.shown : hand;
  }
  get isHere() {
    return this.friend.actor.figure.root.visible;
  }
  gone() {
    this.there = 0;
  }
  change(id) {
    super.change(id);
    this.known = this.long > 1 ? 0 : null;
  }
  /** used: what they say about it, see hand.js. */
  follow(dt, used = 0) {
    this.long += dt;
    this.move(dt);
    const { mine } = this;
    if (!mine || this.there < 1 || this.shown !== this.id) return;
    if ('on' in mine) {
      if (mine.on !== (used === 1)) mine.use();
      return;
    }
    this.known ??= used;
    if (used > this.known) {
      // One after the other.
      if (this.act) return;
      mine.use();
    }
    this.known = used;
  }
  clear() {
    super.clear();
    this.long = 0;
  }
}
