/* The own pennant as cloth: a sign and two colours. */
import { bigPennant } from '../bay.js';
import { deep } from '../dye.js';
import { EMBLEMS } from './signs.js';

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
