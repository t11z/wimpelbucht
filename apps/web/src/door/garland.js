/* The name of the game on a line: a pennant for every letter. */

/** Cloth and letter. No two neighbours look alike. */
const COLOURS = [
  ['#E0527B', '#FFFFFF'],
  ['#FFD24A', '#2B3170'],
  ['#27BFB0', '#FFFFFF'],
  ['#FFF8EC', '#C63E68'],
  ['#6F7FE4', '#FFFFFF'],
];
const [STEP, WIDE, LONG, EDGE] = [76, 66, 92, 26];

/** text as a picture that is as wide as it needs to be. Whoever cannot see it hears the word. */
export function garland(text) {
  const width = text.length * STEP + 2 * EDGE;
  const middle = width / 2;
  /** The line sags like any other, and every pennant hangs from it at its own angle. */
  const [ends, sag] = [10, 34];
  const line = (x) => ends + sag * (1 - ((x - middle) / middle) ** 2);
  const cloths = [...text].map((letter, n) => {
    const x = EDGE + STEP * (n + 0.5);
    const [cloth, ink] = COLOURS[n % COLOURS.length];
    const slope = (Math.atan2(line(x + 9) - line(x - 9), 18) * 180) / Math.PI;
    const [a, b] = [-WIDE / 2, WIDE / 2];
    return `<g transform="translate(${x} ${line(x).toFixed(1)}) rotate(${slope.toFixed(1)})"><g class="cloth" style="--n:${n}"><path d="M${a} 0Q0 5 ${b} 0L${b - 12} ${LONG - 7}Q0 ${LONG + 5} ${a + 12} ${LONG - 7}Z" fill="${cloth}"/><path d="M${a} 0Q0 5 ${b} 0l-1.500 9Q0 14 ${a + 1.5} 9Z" fill="#1E2452" opacity=".17"/><text y="62" text-anchor="middle" fill="${ink}">${letter.toUpperCase()}</text></g></g>`;
  });
  return `<svg class="garland" viewBox="0 0 ${width} ${ends + sag + LONG + 8}" role="img" aria-label="${text}"><path d="M0 ${ends}Q${middle} ${ends + 2 * sag} ${width} ${ends}" fill="none" stroke="#3A4390" stroke-width="5" stroke-linecap="round"/>${cloths.join('')}</svg>`;
}
