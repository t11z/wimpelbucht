import type { Action, Catalogue, News, Outcome, Reason, Stock, World } from '@wimpelbucht/rules';
import { apply } from '@wimpelbucht/rules/play';
import type { Done, Hear, Refusal, Say, Whole } from './messages.ts';
import { sumOf } from './sum.ts';

/** What a page has to draw anew after a message. */
export type Change =
  /**
   * Somebody else has done something, or the server has done it for the player. news: with whatever comes of the
   * player's own deeds only through it. before: the world as it was shown.
   */
  | { what: 'deed'; by: string; action: Action; news: News[]; before: World }
  /** Something the player has done, and that was shown already, has not worked in the end. */
  | { what: 'refused'; action: Action; reason: Reason; goods: Stock | undefined }
  /** Everything may look different. */
  | { what: 'whole' }
  /** The page has lost the thread and has asked for everything once more. */
  | { what: 'lost' };

interface Waiting {
  n: number;
  action: Action;
  /** The kinds of news that the page has had of it. */
  told: Set<News['what']>;
}

/**
 * The world of the household as one page shows it: the one the server has, and on top of it whatever the player has done
 * in the meantime. So a deed shows at once, however far away the server is. Should somebody else have been faster, the
 * server refuses it, and it is as if it had never happened.
 */
export class Mirror {
  readonly by: string;
  readonly #content: Catalogue;
  readonly #send: (say: Say) => void;
  /** As the server has it. */
  #agreed!: World;
  #seq = 0;
  /** What the server has not judged yet, the oldest first. */
  #waiting: Waiting[] = [];
  #n = 0;
  #lost = false;
  #shown!: World;

  constructor(content: Catalogue, whole: Whole, send: (say: Say) => void) {
    this.by = whole.by;
    this.#content = content;
    this.#send = send;
    this.#begin(whole);
  }

  /** The world as it is shown. */
  get world(): World {
    return this.#shown;
  }
  /** Is there anything the server has not judged yet? */
  get isWaiting(): boolean {
    return this.#waiting.length > 0;
  }

  act(action: Action): Outcome {
    const outcome = apply(this.#content, this.#shown, this.by, action);
    if (!outcome.ok) return outcome;
    this.#shown = outcome.world;
    this.#n += 1;
    this.#waiting.push({ n: this.#n, action, told: new Set(outcome.news.map(({ what }) => what)) });
    this.#send({ t: 'do', n: this.#n, action });
    return outcome;
  }

  /**
   * For a page that is about to load itself again, because the game has become another one meanwhile: what the server has
   * not judged yet is said once more. The world is not shown any more, for this page would not understand it.
   */
  leave({ n }: Whole): void {
    this.#waiting = this.#waiting.filter((waiting) => waiting.n > n);
    this.repeat();
  }

  /** What was said on a connection that broke may never have arrived. It is said again on the next one. */
  repeat(): void {
    for (const { n, action } of this.#waiting) this.#send({ t: 'do', n, action });
  }

  hear(message: Hear): Change | null {
    if (message.t === 'world') {
      this.#begin(message);
      return { what: 'whole' };
    }
    if (this.#lost) return null;
    if (message.t === 'done') return this.#done(message);
    if (message.t === 'refused') return this.#refused(message);
    return null;
  }

  #begin({ world, seq, n }: Whole): void {
    this.#agreed = world;
    this.#seq = seq;
    this.#lost = false;
    this.#waiting = this.#waiting.filter((waiting) => waiting.n > n);
    this.#show();
  }

  /**
   * Puts what is still open on top of what everybody agrees on. What does not work any more the server will refuse.
   * Returns what comes of it only now. When two go to bed at the same moment, each of them thinks that the other one is
   * still up, and the night falls in here.
   */
  #show(): News[] {
    const late: News[] = [];
    this.#shown = this.#agreed;
    for (const { action, told } of this.#waiting) {
      const outcome = apply(this.#content, this.#shown, this.by, action);
      if (!outcome.ok) continue;
      this.#shown = outcome.world;
      late.push(...outcome.news.filter(({ what }) => !told.has(what)));
      for (const { what } of outcome.news) told.add(what);
    }
    return late;
  }

  #done({ seq, by, action, sum, n }: Done): Change | null {
    if (seq !== this.#seq + 1) return this.#ask();
    const outcome = apply(this.#content, this.#agreed, by, action);
    if (!outcome.ok) return this.#ask();
    this.#agreed = outcome.world;
    this.#seq = seq;
    if (sumOf(this.#agreed) !== sum) return this.#ask();
    if (n !== undefined && by === this.by) {
      this.#waiting = this.#waiting.filter((waiting) => waiting.n > n);
      // It is there to be seen already.
      return null;
    }
    const before = this.#shown;
    const late = this.#show();
    return { what: 'deed', by, action, news: [...outcome.news, ...late], before };
  }

  #refused({ n, reason, goods }: Refusal): Change | null {
    const refused = this.#waiting.find((waiting) => waiting.n === n);
    if (!refused) return null;
    this.#waiting = this.#waiting.filter((waiting) => waiting !== refused);
    this.#show();
    return { what: 'refused', action: refused.action, reason, goods };
  }

  #ask(): Change {
    this.#lost = true;
    this.#send({ t: 'whole' });
    return { what: 'lost' };
  }
}
