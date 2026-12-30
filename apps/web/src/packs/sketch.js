/*
 * Something drawn on paper, out of a pack: areas, strokes and ovals, one on top of the other. All of it is counted from
 * the place where it is drawn, in the units of whoever draws.
 */

/** ctx: already moved to the place. pens: what "ink" and "pennant" look like on this paper, which only the paper knows. */
export function sketch(ctx, shapes, pens) {
  const pen = (name) => pens[name] ?? name;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const { area, stroke, oval, fill, line, wide } of shapes) {
    ctx.beginPath();
    if (oval) ctx.ellipse(oval[0], oval[1], oval[2], oval[3], 0, 0, Math.PI * 2);
    else for (const [x, y] of area ?? stroke) ctx.lineTo(x, y);
    if (area) ctx.closePath();
    if (fill) {
      ctx.fillStyle = pen(fill);
      ctx.fill();
    }
    if (line) {
      ctx.strokeStyle = pen(line);
      ctx.lineWidth = wide;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The same as parts of an SVG, in which a metre is "unit" long. Here y goes up, as it does on a head. */
export const asSvg = (shapes, pens, unit) =>
  shapes.map(({ area, stroke, oval, fill, line, wide }) => {
    const [at, pen] = [(v) => Math.round(v * unit * 100) / 100, (name) => pens[name] ?? name];
    const edge = `stroke="${pen(line)}" stroke-width="${at(wide)}" stroke-linejoin="round" stroke-linecap="round"`;
    const look = `fill="${fill ? pen(fill) : 'none'}" ${line ? edge : ''}`;
    if (oval)
      return `<ellipse cx="${at(oval[0])}" cy="${at(-oval[1])}" rx="${at(oval[2])}" ry="${at(oval[3])}" ${look}/>`;
    const points = (area ?? stroke).map(([x, y]) => `${at(x)},${at(-y)}`).join(' ');
    return `<${area ? 'polygon' : 'polyline'} points="${points}" ${look}/>`;
  });

/** How far a sketch reaches from its place: { left, right, top, bottom }. */
export function sizeOf(shapes) {
  const box = { left: 0, right: 0, top: 0, bottom: 0 };
  const add = (x, y) => {
    box.left = Math.min(box.left, x);
    box.right = Math.max(box.right, x);
    box.top = Math.min(box.top, y);
    box.bottom = Math.max(box.bottom, y);
  };
  for (const { area, stroke, oval } of shapes) {
    if (oval) {
      add(oval[0] - oval[2], oval[1] - oval[3]);
      add(oval[0] + oval[2], oval[1] + oval[3]);
    } else for (const [x, y] of area ?? stroke) add(x, y);
  }
  return box;
}
