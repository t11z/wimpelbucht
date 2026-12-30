/*
 * Where the page begins. Built with "--mode alone" it is the whole game for one player, and the world lies in the
 * browser. Otherwise it belongs to the server of a household, and one comes in through the door. Either way one stands
 * in front of the title first.
 */
if (import.meta.env.MODE === 'alone') await (await import('./door/alone.js')).enter();
else await (await import('./door/door.js')).enter();
await import('./game/game.js');
