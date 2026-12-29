/* A pennant on a piece of string, as a picture. The strings of neighbours meet, so a row of them hangs on one line. */
import { EMBLEMS } from '../voyage/signs.js';

const known = (colour, other) => (/^#[0-9a-f]{6}$/i.test(colour) ? colour : other);

/** flag: { sign, a, b }, or nothing for one that nobody has sewn yet. */
export function pennant(flag) {
  const string = '<path d="M-1 12Q70 34 141 12" fill="none" stroke="#3A4390" stroke-width="3.500"/>';
  const cloth = 'M20 18Q70 32 120 18L76 134Q70 144 64 134Z';
  if (!flag)
    return `<svg viewBox="0 0 140 150" aria-hidden="true">${string}<path d="${cloth}" fill="rgb(255 255 255 / 45%)" stroke="#fff" stroke-width="4" stroke-dasharray="9 7" stroke-linejoin="round"/><path d="M70 42v36M52 60h36" stroke="#3A4390" stroke-width="7" stroke-linecap="round"/></svg>`;
  const [a, b] = [known(flag.a, '#27BFB0'), known(flag.b, '#FFF3C4')];
  const [, [main, holes]] = EMBLEMS[flag.sign] ?? EMBLEMS.stern;
  return `<svg viewBox="0 0 140 150" aria-hidden="true">${string}<g class="cloth"><path d="${cloth}" fill="${a}"/><path d="M20 18Q70 32 120 18l-3 8Q70 40 23 26Z" fill="#1E2452" opacity=".16"/><g transform="translate(45 37) scale(.5)"><path d="${main}" fill="${b}"/>${holes ? `<path d="${holes[0]}" fill="${a}"/>` : ''}</g></g></svg>`;
}
