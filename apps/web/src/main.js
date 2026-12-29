/*
 * Where the page begins. Built with "--mode alone" it is the whole game for one player, and the world lies in the
 * browser. Otherwise it belongs to the server of a household, and one comes in through the door.
 */
if (import.meta.env.MODE !== 'alone') await (await import('./door/door.js')).enter();
await import('./game/game.js');
