/*
 * The own pennant: a sign and two colours. The signs are paths on a field of 100 by 100, so the
 * same line draws the button on the page and the cloth in the wind.
 */
import { bigPennant } from '../bay.js';
import { deep } from '../dye.js';

const disc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const around = (n, r, size) =>
  Array.from({ length: n }, (_, i) =>
    disc(50 + r * Math.sin((i * 2 * Math.PI) / n), 50 - r * Math.cos((i * 2 * Math.PI) / n), size),
  ).join('');

/** id: name and layers, each a path in the second colour, or in the cloth's own where it says so. */
export const EMBLEMS = {
  stern: ['Stern', ['M50 7 62 36 93 39 69.5 59 77 90 50 73 23 90 30.5 59 7 39 38 36Z']],
  herz: [
    'Herz',
    [
      'M50 90C17 65 7 49 7 33 7 19 18 10 29.5 10 39 10 46 15.5 50 24 54 15.5 61 10 70.5 10 82 10 93 19 93 33 93 49 83 65 50 90Z',
    ],
  ],
  fisch: ['Fisch', ['M6 50C21 24 50 20 70 43L93 24V76L70 57C50 80 21 76 6 50Z', [disc(29, 44, 5.5)]]],
  anker: [
    'Anker',
    [
      `${disc(50, 17, 11)}M44 26h12v9h15v11H56v31c11-2 19-9 22-19l-9 3 14-19 10 22-7-2C82 80 68 91 50 93 32 91 18 80 14 62l-7 2 10-22 14 19-9-3c3 10 11 17 22 19V46H29V35h15Z`,
      [disc(50, 17, 4.5)],
    ],
  ],
  blume: ['Blume', [around(6, 25, 17), [disc(50, 50, 13)]]],
  mond: ['Mond', ['M64 10A43 43 0 1 0 90 67 35 35 0 1 1 64 10Z']],
  muschel: [
    'Muschel',
    [
      'M41 91h18l3-10C76 71 92 58 92 41 92 22 73 9 50 9S8 22 8 41c0 17 16 30 30 40Z',
      [
        'M48 76 47 20h6l-1 56ZM43 76 26 27l5-2 15 50ZM57 76l17-49-5-2-15 50ZM38 76 14 45l4-4 23 34ZM62 76l24-31-4-4-23 34Z',
      ],
    ],
  ],
  krone: ['Krone', ['M13 82 6 27l24 21L50 13l20 35 24-21-7 55Z', ['M18 72h64v-5H18Z']]],
};

/** A sign as a picture for a button. */
export function emblem(id, on, own = 'none') {
  const [, [main, holes]] = EMBLEMS[id];
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${main}" fill="${on}"/>${holes ? `<path d="${holes[0]}" fill="${own}"/>` : ''}</svg>`;
}

/** The pennant as cloth, 1.2 metres wide. It hangs from its upper edge. Some light comes through. */
export function pennantOf({ sign, a, b }) {
  return bigPennant(
    (ctx, w) => {
      const [, [main, holes]] = EMBLEMS[sign];
      const size = w * 0.52;
      ctx.translate((w - size) / 2, w * 0.15);
      ctx.scale(size / 100, size / 100);
      ctx.fillStyle = b;
      ctx.fill(new Path2D(main));
      ctx.fillStyle = a;
      if (holes) ctx.fill(new Path2D(holes[0]));
    },
    [a, deep(a), 0, 0.24],
  );
}
