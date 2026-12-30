/*
 * Things that have something to say for themselves. One looks at them, and they say it. Whoever looks again hears the next
 * thing about them, and in the end the first one again.
 */

/** For so many seconds one can read what something has just said. */
const READS = 14;

export class Marvels {
  /** How often one has looked at each of them. */
  told = {};
  /** What one of them has said last: { id, words, until }. */
  said = null;

  constructor(game) {
    this.game = game;
  }
  /** What a thing shows: that one can look at it, and what it has just said. */
  offer(id) {
    const { said, game } = this;
    return {
      ...(said?.id === id && game.clock < said.until && { words: said.words, told: true }),
      buttons: [{ act: `marvel:${id}`, label: 'Ansehen', icon: 'scope', main: true }],
    };
  }
  /** lines: all it has to say. */
  look(id, lines) {
    this.told[id] = (this.told[id] ?? -1) + 1;
    this.said = { id, words: lines[this.told[id] % lines.length], until: this.game.clock + READS };
  }
  hush() {
    this.said = null;
  }
}
