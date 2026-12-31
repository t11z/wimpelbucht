/* The same boards, balls and dice as on the tree, for drawings that belong into this folder. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { near } from '../../treehouse/workshop/shapes.mjs';

export {
  ball,
  dice,
  group,
  joint,
  limb,
  near,
  PLANKS,
  shingles,
  slab,
  stake,
  words,
} from '../../treehouse/workshop/shapes.mjs';

const into = (kind) => (id, data) => {
  const file = new URL(`../${kind}/${id}.json`, import.meta.url);
  mkdirSync(new URL('.', file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
};
export const out = into('art/things');
export const ware = into('art/goods');
export const source = into('art/sources');
export const gear = into('art/gear');
export const figure = into('art/cast');
export const art = into('art');
export const file = into('.');

const RAD = Math.PI / 180;
/** A place around the middle of the island: 0 degrees is south of it, and 90 is east. */
export const around = (turn, far) => [near(Math.sin(turn * RAD) * far), near(Math.cos(turn * RAD) * far)];
/** A smooth line through some values, all the way around: the last one is the first one again. */
export const between = (list) => {
  const many = list.length - 1;
  const one = (n) => {
    const [turn, value] = list[((n % many) + many) % many];
    return [turn + 360 * Math.floor(n / many), value];
  };
  const slope = (n) => {
    const [[a, low], [b, up]] = [one(n - 1), one(n + 1)];
    return (up - low) / (b - a);
  };
  return (at) => {
    const n = Math.max(0, list.findIndex(([to]) => to >= at) - 1);
    const [[a, low], [b, up]] = [one(n), one(n + 1)];
    const [wide, t] = [b - a, (at - a) / (b - a)];
    const [t2, t3] = [t * t, t * t * t];
    return (
      low * (2 * t3 - 3 * t2 + 1) +
      up * (3 * t2 - 2 * t3) +
      wide * (slope(n) * (t3 - 2 * t2 + t) + slope(n + 1) * (t3 - t2))
    );
  };
};
/** How something round has to be tilted, so that its flat side looks along this direction. */
export function facing([x, y, z]) {
  const l = Math.hypot(x, y, z) || 1;
  return [near(Math.atan2(z, y) / RAD, 1), 0, near(-Math.asin(x / l) / RAD, 1)];
}
