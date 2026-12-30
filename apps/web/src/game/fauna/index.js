/* The creatures of the bay to look at, one by one. */

import { CRAWLERS } from './crawlers.js';
import { FLYERS } from './flyers.js';
import { Making } from './parts.js';
import { SWIMMERS } from './swimmers.js';

const MODELS = { ...SWIMMERS, ...FLYERS, ...CRAWLERS };
export const CREATURES = Object.keys(MODELS);
/** One of them: its group, and live({ t, wild }) that moves it. wild: 0 at rest, 1 beside itself. */
export function creature(id) {
  const making = new Making();
  const live = MODELS[id](making) ?? (() => {});
  return { id, group: making.done(), live };
}
/** From where each of them is painted: yaw and pitch in degrees, and how far the picture is tilted. */
export const POSE = {
  sprat: [62, 12, 8],
  plaice: [26, 46],
  garfish: [80, 12, 34],
  mackerel: [62, 12, 8],
  jellyfish: [16, 6],
  puffer: [28, 10],
  salmon: [60, 12, 6],
  eel: [70, 38, 12],
  cod: [56, 12, 6],
  angler: [30, 6],
  redfish: [52, 10, 6],
  iceshark: [52, 12, 6],
  brimstone: [24, 62, -8],
  bumblebee: [36, 26],
  ladybird: [32, 34],
  peacock: [18, 66, -8],
  cricket: [40, 22],
  firefly: [66, 24],
  dungbeetle: [36, 24],
  spider: [22, 42],
  snail: [62, 10],
  moth: [18, 56, -8],
  wintermoth: [18, 58, -8],
  snowflea: [50, 20],
  cockle: [18, 20],
  mussel: [10, 12],
  starfish: [10, 70],
  crab: [14, 24],
  hermit: [40, 14],
  lugworm: [12, 16],
  urchin: [14, 12],
  oyster: [20, 24],
};
