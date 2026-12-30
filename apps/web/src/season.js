/*
 * The year in the picture: what the seasons do to ground and plants. Which day it is and what the weather
 * brings is decided by the rules, here it is only shown.
 */
import { ink, world } from './kit.js';
import { soil } from './land.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** green, green2: the meadow in the light, dark: in the shade. hem: the cut edge of the sheet. */
const GROUND = {
  spring: {
    green: ['#A6E08F', '#96D888'],
    dark: ['#69C279', '#5FB970'],
    hem: ['#69C279', '#459C6A'],
    path: ['#F1DAA8', '#D6BA84'],
  },
  summer: {
    green: ['#93D98F', '#84D088'],
    dark: ['#5DBB78', '#54B06F'],
    hem: ['#5DBB78', '#3D9467'],
    path: ['#F1DAA8', '#D6BA84'],
  },
  autumn: {
    green: ['#CFCB7B', '#C1C06E'],
    dark: ['#9A9C50', '#8D9248'],
    hem: ['#A0994C', '#7C7A40'],
    path: ['#EDD3A2', '#CCAF7E'],
  },
  winter: {
    green: ['#BFD3B4', '#B2C8AB'],
    dark: ['#8AA98F', '#7F9F88'],
    hem: ['#94AE97', '#728F7E'],
    path: ['#E6D8BC', '#C6B596'],
  },
};
/** What hangs in the trees: colour in the light, in the shade, and how big it is. */
const BLOSSOM = ['#FFD6E4', '#F2A5C2', 1.75];
const GREEN = ['#B9D56C', '#8DB04C', 0.62];
const YELLOW = ['#E9CF5A', '#C2A53C', 0.85];
const RED = ['#E5483F', '#C22F36', 1.08];

/** What a day of the year does to all that is out of doors. far: how far the season has come, 0 to 1. */
const yearly = ({ season, date, far, snow }) => ({
  uSnow: season === 'winter' ? snow : 0,
  uFrost: season === 'winter' ? 0.62 : 0,
  // In autumn the leaves turn within a few days, and some of the last green stays in between.
  uFall: season === 'autumn' ? clamp(0.3 + date * 0.14) : 0,
  uYoung: season === 'spring' ? 1 - 0.5 * far : 0,
});
/** The day that never ends on an island with a climate of its own. */
const ALWAYS = { date: 4, far: 0.3, snow: 0.9 };
const climates = new Map();
/** What the year does there, as the "uniforms" of toon(). Without a climate the year comes and goes for all in the same way. */
export function yearOf(climate) {
  if (!climate) return {};
  if (!climates.has(climate)) {
    const all = Object.entries(yearly({ season: climate, ...ALWAYS })).map(([name, value]) => [name, { value }]);
    climates.set(climate, Object.fromEntries(all));
  }
  return climates.get(climate);
}

/** Sets the picture to a day of the year. date counts from 1, snow says how much of it lies. */
export function dress(plants, { season, date, length, snow }) {
  const { green, dark, hem, path } = GROUND[season];
  const colors = {
    uGreen: green[0],
    uGreen2: green[1],
    uGreenDark: dark[0],
    uGreenDark2: dark[1],
    uHem: hem[0],
    uHemDark: hem[1],
    uPath: path[0],
    uPathDark: path[1],
  };
  for (const [key, hex] of Object.entries(colors)) soil[key].value.copy(ink(hex));
  /** How far the season has come, 0 to 1. */
  const far = (date - 1) / Math.max(1, length - 1);
  for (const [name, value] of Object.entries(yearly({ season, date, far, snow }))) world[name].value = value;
  const fruit =
    season === 'spring' ? (far < 0.75 ? BLOSSOM : GREEN) : season === 'summer' ? (far < 0.6 ? GREEN : YELLOW) : RED;
  world.uFruit.value.copy(ink(fruit[0]));
  world.uFruitDark.value.copy(ink(fruit[1]));
  world.uFruitSize.value = fruit[2];
  const [a, b, much] = {
    spring: ['#FFD6E4', '#FFF1F5', far > 0.35 && far < 0.8 ? 0.24 : 0],
    autumn: ['#E8853A', '#F0B43C', clamp(0.1 + 0.55 * far)],
  }[season] ?? ['#FFFFFF', '#FFFFFF', 0];
  soil.uLitterA.value.copy(ink(a));
  soil.uLitterB.value.copy(ink(b));
  soil.uLitter.value = much;
  plants.grow({
    tufts: season === 'winter' ? clamp(0.7 - snow) : 1,
    flowers: { spring: [1, 1, 1], summer: [1, 0.6, 1], autumn: [0.15, 0, 0.35], winter: [0, 0, 0] }[season],
    fruit: season !== 'winter',
  });
}
