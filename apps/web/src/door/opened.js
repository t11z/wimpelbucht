/* What the entrance has found out before the game begins. Whoever plays alone comes in without any of it. */

/** Who played in this window the last time. Loading the page once more does not ask again. */
export const LAST = 'wimpelbucht.spielt';

export const opened = {
  /** The goods, islands and stories the household plays with. */
  content: null,
  /** The household, once somebody plays (link.js). */
  link: null,
};

/** Out of the door again, to let somebody else play. */
export function leave() {
  sessionStorage.removeItem(LAST);
  location.reload();
}
