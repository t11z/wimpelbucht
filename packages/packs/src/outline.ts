/*
 * The outline of a flat shape, which is the path of an SVG. The game leaves it to three.js to draw one. That takes much more
 * than it can draw: it stops at a sign too many, it builds nothing out of a number too few, and what is inside of a line that
 * runs across itself is anybody's guess. So a path in a pack is one line that comes back to where it began, and this file
 * says what is wrong with any other.
 */

export type Flat = readonly [x: number, y: number];

/** So many numbers belong to a letter of a path. */
const TAKES: Readonly<Record<string, number>> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
const NUMBER = /[-+]?(?:\d+(?:\.\d+)?|\.\d+)/g;
/** Nothing lies farther from the middle of a drawing. */
const FAR = 200;
/** Whatever is smaller than half a millimetre to either side cannot be seen. */
const LEAST = 0.0005 ** 2;

/** One letter with whatever stands behind it. A small one counts from where the line is, a large one from the middle. */
interface Stroke {
  what: string;
  small: boolean;
  rest: string;
  given: string[];
}
const strokesOf = (path: string): Stroke[] =>
  [...path.matchAll(/([a-z])([^a-z]*)/gi)].map(([, letter = '', rest = '']) => ({
    what: letter.toUpperCase(),
    small: letter !== letter.toUpperCase(),
    rest,
    given: rest.match(NUMBER) ?? [],
  }));

/** At most so many corners the game gives a path. An arc gets twice as many as any other bend, and one where it begins. */
export const cornersOf = (path: string, fine: number): number =>
  strokesOf(path).reduce((sum, { what, given }) => {
    const each = what === 'A' ? 2 * fine + 1 : 'CSQT'.includes(what) ? fine : 1;
    return sum + Math.ceil(given.length / (TAKES[what] || 1)) * each;
  }, 0);

/* ------------------------------------------------------------------ from a path to its corners */

const radians = (degrees: number) => (degrees * Math.PI) / 180;
/** A bend from one point to another in so many steps, pulled towards up to two more points. */
const bend = (points: readonly Flat[], fine: number): Flat[] =>
  Array.from({ length: fine }, (_, n) => {
    let left = [...points];
    const t = (n + 1) / fine;
    while (left.length > 1)
      left = left.slice(1).map(([x, y], i): Flat => {
        const [px, py] = left[i] as Flat;
        return [px + (x - px) * t, py + (y - py) * t];
      });
    return left[0] as Flat;
  });
/** A part of an oval from one point to another, as SVG counts it. There is none from a point to itself. */
function arc([x0, y0]: Flat, [a, b, turn, large, sweeps]: readonly number[], [x1, y1]: Flat, fine: number): Flat[] {
  let [rx, ry] = [Math.abs(a ?? 0), Math.abs(b ?? 0)];
  if (!rx || !ry) return [[x1, y1]];
  const [c, s] = [Math.cos(radians(turn ?? 0)), Math.sin(radians(turn ?? 0))];
  const [dx, dy] = [(x0 - x1) / 2, (y0 - y1) / 2];
  const [u, v] = [c * dx + s * dy, c * dy - s * dx];
  const wide = Math.max(1, Math.hypot(u / rx, v / ry));
  [rx, ry] = [rx * wide, ry * wide];
  const rest = Math.max(0, (rx * ry) ** 2 / ((rx * v) ** 2 + (ry * u) ** 2) - 1);
  const k = Math.sqrt(rest) * (Boolean(large) === Boolean(sweeps) ? -1 : 1);
  const [mu, mv] = [(k * rx * v) / ry, (-k * ry * u) / rx];
  const from = Math.atan2((v - mv) / ry, (u - mu) / rx);
  let round = Math.atan2((-v - mv) / ry, (-u - mu) / rx) - from;
  if (sweeps && round < 0) round += Math.PI * 2;
  if (!sweeps && round > 0) round -= Math.PI * 2;
  return Array.from({ length: fine }, (_, n): Flat => {
    const angle = from + (round * (n + 1)) / fine;
    const [p, q] = [mu + rx * Math.cos(angle), mv + ry * Math.sin(angle)];
    return [c * p - s * q + (x0 + x1) / 2, s * p + c * q + (y0 + y1) / 2];
  });
}
/** The corners of the outline that the game makes of a path, in the order of the path. y grows downwards, as on paper. */
export function outlineOf(path: string, fine: number): Flat[] {
  const out: Flat[] = [];
  let [here, pull]: [Flat, Flat | null] = [[0, 0], null];
  for (const { what, small, given } of strokesOf(path)) {
    const takes = TAKES[what];
    for (let n = 0; takes && n + takes <= given.length; n += takes) {
      const some = given.slice(n, n + takes).map(Number);
      const from = small ? here : ([0, 0] as const);
      const at = (i: number): Flat => [from[0] + (some[i] ?? 0), from[1] + (some[i + 1] ?? 0)];
      // A bend without a first point goes on as the one before has ended.
      const smooth: Flat = pull ? [2 * here[0] - pull[0], 2 * here[1] - pull[1]] : here;
      let [added, next]: [Flat[], Flat | null] = [[at(0)], null];
      if (what === 'H') added = [[from[0] + (some[0] ?? 0), here[1]]];
      else if (what === 'V') added = [[here[0], from[1] + (some[0] ?? 0)]];
      else if (what === 'C') [added, next] = [bend([here, at(0), at(2), at(4)], fine), at(2)];
      else if (what === 'S') [added, next] = [bend([here, smooth, at(0), at(2)], fine), at(0)];
      else if (what === 'Q') [added, next] = [bend([here, at(0), at(2)], fine), at(0)];
      else if (what === 'T') [added, next] = [bend([here, smooth, at(0)], fine), smooth];
      else if (what === 'A') added = arc(here, some, at(5), 2 * fine);
      out.push(...added);
      [here, pull] = [added.at(-1) ?? here, next];
    }
  }
  // Where it stays for a while, one corner is enough. That is also so where it ends at its beginning.
  return out.filter(([x, y], n) => {
    const [px, py] = out.at(n - 1) as Flat;
    return !(Math.hypot(x - px, y - py) < 1e-9);
  });
}

/* ------------------------------------------------------------------ what is wrong with it */

/** Two places of an outline that are so close to each other are the same one. */
const NEAR = 1e-6;
/** How far something lies beside the line from a to b: more than nothing on one side of it, less than that on the other. */
function beside(a: Flat, b: Flat, c: Flat): number {
  const [x, y] = [b[0] - a[0], b[1] - a[1]];
  const far = (x * (c[1] - a[1]) - y * (c[0] - a[0])) / Math.hypot(x, y);
  return Math.abs(far) < NEAR ? 0 : far;
}
/** Whether the ways from a to b and from c to d have any place in common. */
function meet(a: Flat, b: Flat, c: Flat, d: Flat): boolean {
  for (const i of [0, 1] as const) {
    if (Math.max(a[i], b[i]) < Math.min(c[i], d[i]) - NEAR) return false;
    if (Math.max(c[i], d[i]) < Math.min(a[i], b[i]) - NEAR) return false;
  }
  return beside(a, b, c) * beside(a, b, d) <= 0 && beside(c, d, a) * beside(c, d, b) <= 0;
}
const after = (outline: readonly Flat[], n: number) => outline[(n + 1) % outline.length] as Flat;
const minus = (a: Flat, b: Flat): Flat => [a[0] - b[0], a[1] - b[1]];
const areaOf = (outline: readonly Flat[]) =>
  outline.reduce((sum, [x, y], n) => sum + (x * after(outline, n)[1] - after(outline, n)[0] * y) / 2, 0);
const said = (at: Flat) => `[${at.map((v) => Number(v.toFixed(3))).join(', ')}]`;

/** What is wrong with the letters and numbers of a path. */
function misspelt(path: string): string | undefined {
  let before = '';
  for (const { what, small, rest, given } of strokesOf(path)) {
    const [letter, takes] = [small ? what.toLowerCase() : what, TAKES[what] ?? 0];
    if (before === 'Z') return `goes on with "${letter}" after it is closed`;
    if (before && what === 'M') return 'draws more than one line';
    // Between two numbers there is a blank, a comma or nothing at all, and nothing else around them.
    const between = rest.split(NUMBER).map((gap) => gap.trim());
    if (between.some((gap, n) => gap && (gap !== ',' || !n || n === between.length - 1)))
      return `has more than numbers behind "${letter}"`;
    if (takes ? !given.length || given.length % takes : given.length)
      return `has ${given.length} numbers behind "${letter}", which takes ${takes}`;
    if (what === 'A' && given.some((one, n) => (n % 7 === 3 || n % 7 === 4) && one !== '0' && one !== '1'))
      return `has something else than 0 and 1 where "${letter}" asks which way around`;
    if ((what === 'S' && 'QT'.includes(before)) || (what === 'T' && 'CS'.includes(before)))
      return `goes on with "${letter}" where there is no such bend before`;
    before = what;
  }
  return undefined;
}

/** How something flat is cut out: along which path, how thick, and how much is taken off around its front and its back. */
interface Cut {
  path: string;
  fine: number;
  thick: number;
  edge: number;
}
/** What is wrong with something flat, if the game is to cut it out. */
export function faultOf({ path, fine, thick, edge }: Cut): string | undefined {
  const wrong = misspelt(path);
  if (wrong) return wrong;
  const outline = outlineOf(path, fine);
  if (outline.some(([x]) => Number.isNaN(x))) return 'has an arc that ends where it begins';
  if (!outline.every((at) => at.every((v) => Math.abs(v) <= FAR))) return `reaches farther than ${FAR} metres`;
  for (const [n, at] of outline.entries())
    for (let k = n + 2; k < outline.length - Number(!n); k += 1)
      if (meet(at, after(outline, n), outline[k] as Flat, after(outline, k)))
        return `runs into itself between ${said(at)} and ${said(after(outline, n))}`;
  const inside = Math.abs(areaOf(outline));
  if (inside < LEAST) return 'has nothing inside';
  if (edge * 2 >= thick) return 'has nothing left between its two edges';
  // As much as this can be taken off anything that is not too jagged. Of something long it is a little less than half its
  // width, and of something round half the way to its middle.
  const room = inside / outline.reduce((sum, [x, y], n) => sum + Math.hypot(...minus(after(outline, n), [x, y])), 0);
  return edge > room ? `has room for an edge of ${Math.floor(room * 1000) / 1000} at most` : undefined;
}

/* ------------------------------------------------------------------ what lies inside */

/** An outline in pieces without a dent. If it has one, it is cut wherever it has a corner, from the left to the right. */
export function slicesOf(outline: readonly Flat[]): Flat[][] {
  const turns = outline.map((at, n) => beside(at, after(outline, n), after(outline, n + 1)));
  if (turns.every((v) => v >= 0) || turns.every((v) => v <= 0)) return [[...outline]];
  const heights = outline.map(([, y]) => y).sort((a, b) => a - b);
  const cuts = heights.filter((y, n) => !n || y - (heights[n - 1] as number) > 1e-6);
  return cuts.slice(1).flatMap((low, n) => {
    const high = cuts[n] as number;
    // Every side of the outline that goes from one cut to the next, by where it is there. Between two of them is the inside.
    const sides = outline.flatMap(([x, y], i): Flat[] => {
      const [to, end] = after(outline, i);
      if (Math.min(y, end) > high + 1e-6 || Math.max(y, end) < low - 1e-6) return [];
      const at = (v: number) => x + (to - x) * Math.min(1, Math.max(0, (v - y) / (end - y)));
      return [[at(high), at(low)]];
    });
    sides.sort((one, other) => one[0] + one[1] - other[0] - other[1]);
    return sides.flatMap(([a, b], i): Flat[][] => {
      const right = sides[i + 1];
      if (i % 2 || !right) return [];
      return [
        [
          [a, high],
          [right[0], high],
          [right[1], low],
          [b, low],
        ],
      ];
    });
  });
}
