import type { Good } from '@wimpelbucht/rules';
import type { GoodArt, HOLDS } from './art.ts';
import { extentOf, fills, skinsOf } from './extent.ts';

/*
 * Whether one can do with a good in one's hand what its pack says. Children have short arms, and the game knows how they do
 * it: they beat on something that both arms hold, and bring to their nose what one hand can lift.
 */

type How = (typeof HOLDS)[number];
/** What only goes as long as it is held in one of these ways. All the rest goes with each of them. */
const ONLY: Partial<Record<string, readonly How[]>> = {
  drum: ['hug'],
  breathe: ['palm', 'fist'],
  tickle: ['palm', 'fist'],
  spoon: ['hug'],
  sip: ['palm', 'fist'],
  lick: ['palm', 'fist'],
};
/** The fog that a breath leaves in the middle of a pane, and how even it has to be there. In metres, in the hand. */
const [FOG, EVEN] = [0.13, 0.015];
/** From where to where one looks for the pane, step by step. */
const [NEAR, STEP] = [0.6, 0.003];

/** Whether there is room for that fog in the middle of its front. A pane may lean, and there may be a frame around it. */
function hasPane({ parts, hold }: GoodArt): boolean {
  const { size = 0.28, turn } = hold ?? {};
  const large = extentOf(skinsOf([{ shape: 'group', parts, turn }]));
  const scale = size / Math.max(...large.high.map((v, n) => v - (large.low[n] as number)));
  const skins = skinsOf([{ shape: 'group', parts: [{ shape: 'group', parts, turn }], scale }]);
  const { low, high } = extentOf(skins);
  const there = fills(skins);
  const [x, y] = [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2];
  /** How far in front it is there, or null if one looks past it. */
  const front = (dx: number, dy: number): number | null => {
    for (let z = Math.min(high[2], low[2] + NEAR); z > low[2]; z -= STEP) if (there([x + dx, y + dy, z])) return z;
    return null;
  };
  const cross = [front(0, 0), front(FOG, 0), front(-FOG, 0), front(0, FOG), front(0, -FOG)];
  if (cross.includes(null)) return false;
  const [middle, right, left, up, down] = cross as [number, number, number, number, number];
  const lean = [(right - left) / 2, (up - down) / 2] as const;
  return Array.from({ length: 24 }, (_, n) => {
    const [a, k] = [(n / 12) * Math.PI * 2, n < 12 ? 1 : 0.5];
    const z = front(Math.cos(a) * k * FOG, Math.sin(a) * k * FOG);
    return z !== null && Math.abs(z - middle - (Math.cos(a) * lean[0] + Math.sin(a) * lean[1]) * k) < EVEN;
  }).every(Boolean);
}

export function checkGrip(art: GoodArt, { eaten }: Pick<Good, 'eaten'>): string[] {
  const { use, hold } = art;
  const out: string[] = [];
  if (eaten && use) out.push(`is eaten, so nobody ever gets to "${use}" it`);
  for (const what of [use, eaten]) {
    const only = ONLY[what ?? ''];
    // Whoever has a spoon in one hand holds the bowl in both arms without being told.
    const how = hold?.how ?? (what === 'spoon' ? 'hug' : 'palm');
    if (only && !only.includes(how))
      out.push(`"${what}" goes with "${only.join('" or "')}", and one holds it by "${how}"`);
  }
  if (use === 'breathe' && !hasPane(art))
    out.push(`one breathes on it, and there is no pane of ${FOG * 200} centimetres in the middle of its front`);
  return out;
}
