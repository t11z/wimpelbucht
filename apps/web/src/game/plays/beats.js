/* How time goes by in a play. s and t are seconds, k goes from 0 to 1. */
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => k * k * (3 - 2 * k);
/** How far the time has got from a to b, softly. */
export const from = (t, a, b) => smooth(clamp((t - a) / (b - a)));
/** The same without slowing down at the ends, for whoever walks. */
export const even = (t, a, b) => clamp((t - a) / (b - a));
/** Up and down again between a and b, highest in the middle. */
export const arc = (t, a, b) => Math.sin(clamp((t - a) / (b - a)) * Math.PI);
/** Calls each of them once, as soon as its time has come: cues([1.2, fn], …) gives a function of the time. */
export const cues = (...list) => {
  let n = 0;
  return (t) => {
    while (n < list.length && t >= list[n][0]) list[n++][1]();
  };
};
