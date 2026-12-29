/*
 * The own lot in the bay. There are four of them, whoever comes first gets the first one, and nobody ever moves: so
 * what is said here holds for as long as the page is open.
 */
import { gardenAt, YARDS } from '../land.js';
import { store } from './store.js';

export const yardOf = (player) => YARDS[player.lot];
/** How a house stands there. */
export const lotOf = (player) => ({ ...yardOf(player), turn: 0, whole: true });
/** Where the own house stands. The crate that everybody arrives in stands there first. */
export const HOME = { ...yardOf(store.me) };
/** The garden in front of it. */
export const GARDEN = gardenAt(HOME);
