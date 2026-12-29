/*
 * Turns a picture into one that looks painted: an uneven dark line around it, edges that wobble, and strokes
 * in the colour. This is how Okto paints the creatures (page/bilder-tiere.html) and, in the game, the child.
 */
const roll = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
/** Smooth noise between -1 and 1. */
function noise(seed, size) {
  const r = roll(seed);
  const n = 64;
  const net = Float32Array.from({ length: n * n }, () => r() * 2 - 1);
  const at = (i, j) => net[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
  const soft = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const [fx, fy] = [x / size, y / size];
    const [i, j] = [Math.floor(fx), Math.floor(fy)];
    const [u, v] = [soft(fx - i), soft(fy - j)];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}
/** source: a canvas with nothing around what is drawn on it. k: how many pixels a stroke of one pixel is thick. */
export function painted(source, seed, k = source.width / 176) {
  const { width: w, height: h } = source;
  const src = source.getContext('2d').getImageData(0, 0, w, h).data;
  const out = new ImageData(w, h);
  const [wx, wy, press, stroke, grain] = [
    noise(seed + 7, 13 * k),
    noise(seed + 11, 13 * k),
    noise(seed + 17, 26 * k),
    noise(seed + 23, 5 * k),
    noise(seed + 31, 60 * k),
  ];
  const alpha = (x, y) =>
    x < 0 || y < 0 || x >= w || y >= h
      ? 0
      : src[(Math.min(h - 1, Math.round(y)) * w + Math.min(w - 1, Math.round(x))) * 4 + 3];
  const ink = [58, 44, 78];
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const [sx, sy] = [
        Math.min(w - 1, Math.max(0, x + wx(x, y) * 1.5 * k)),
        Math.min(h - 1, Math.max(0, y + wy(x, y) * 1.5 * k)),
      ];
      const i = (y * w + x) * 4;
      const j = (Math.round(sy) * w + Math.round(sx)) * 4;
      const a = src[j + 3] / 255;
      // The line is as thick as the brush was pressed.
      const wide = (1.75 + 0.95 * press(x, y)) * k;
      let rim = 0;
      if (a < 0.98)
        for (let d = 0; d < 16; d += 1)
          rim = Math.max(rim, alpha(sx + Math.cos((d / 16) * 6.283) * wide, sy + Math.sin((d / 16) * 6.283) * wide));
      const cover = Math.max(a, rim / 255);
      if (!cover) continue;
      // Strokes run at a slant, darker and lighter.
      const s = 1 + 0.05 * stroke(x * 0.32 + y * 0.32, (y - x) * 1.6) + 0.045 * grain(x, y);
      for (let c = 0; c < 3; c += 1) {
        const colour = a > 0 ? Math.min(255, (src[j + c] / Math.max(a, 0.01)) * s) : 0;
        out.data[i + c] = Math.round(colour * a + ink[c] * (1 - a));
      }
      out.data[i + 3] = Math.round(cover * 255);
    }
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  c.getContext('2d').putImageData(out, 0, 0);
  return c;
}
