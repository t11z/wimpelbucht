/* What the entrance has found out before the game begins. Whoever plays alone comes in without any of it. */

/** Who played in this window the last time. Loading the page once more does not ask again. */
export const LAST = 'wimpelbucht.spielt';
/** Who has played on this device the last time. The title offers to go on as them. */
export const USUAL = 'wimpelbucht.wer';

export const opened = {
  /** The goods, islands and stories the household plays with. */
  content: null,
  /** What the packs look like that have come to the household by themselves: { id, art } each, the first one first. */
  looks: [],
  /** The household, once somebody plays (link.js). */
  link: null,
  /** Has one come in through the title? Then the bay is there already, and the camera with it (front.js). */
  title: false,
};

/** What this window has loaded itself again for. */
const TURNED = 'wimpelbucht.erneuert';

/**
 * Is there another page at the server than the one that is open here, or another content than the one it has loaded
 * (version)? Loading it again is tried once for each, so that nobody goes round in circles.
 */
export function isOld({ build, content }, version) {
  if ((!__BUILD__ || !build || build === __BUILD__) && content === version) return false;
  const latest = `${build} ${content}`;
  if (sessionStorage.getItem(TURNED) === latest) return false;
  sessionStorage.setItem(TURNED, latest);
  return true;
}

/** Where somebody stood while their page loaded itself again. */
const STOOD = 'wimpelbucht.stelle';
/** spot: { at, x, z, turn, yaw } on an island, or what the voyage says about the boat, and paid, if a new island is due. */
export const keepPlace = (spot) => sessionStorage.setItem(STOOD, JSON.stringify(spot));
/** The same, once. Whoever loads the page by themselves begins at their own door. */
export function placeKept() {
  try {
    const spot = sessionStorage.getItem(STOOD);
    sessionStorage.removeItem(STOOD);
    return JSON.parse(spot);
  } catch {
    // A page inside another one may have no memory.
    return null;
  }
}

/** Back to the title. */
export function leave() {
  sessionStorage.removeItem(LAST);
  location.reload();
}
/** Back to the title, to let somebody else play. */
export function swap() {
  localStorage.removeItem(USUAL);
  leave();
}
