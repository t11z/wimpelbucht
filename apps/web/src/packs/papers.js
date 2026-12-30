/*
 * Paper that the game writes on: what somebody still needs, the best times, the law of the day, what one votes on, and what
 * has gone from an island. A pack says where a sheet hangs, how large it is and what its title is. They all look alike: cream
 * paper, red letters for whatever counts most, and blue ink for the rest.
 */
import { picture, sheet, write } from '../bay.js';
import { shot } from '../game/shots.js';

const DEG = Math.PI / 180;
const [CREAM, RED, INK, TICK, MARKER, FAINT] = ['#FFFDF4', '#C03A38', '#3A4390', '#27A05B', '#FFE9A8', '#DDD8EC'];
const HAND = '400 # Andika';

/**
 * A sheet that hangs in "parent", at a place in its frame. draw(ctx, w, h, what) writes on it. Call what comes back with
 * whatever is to stand there now, or with null if there is nothing: it is drawn anew only if that is something else. fine:
 * how many dots there are to a metre.
 */
export function pinned(parent, { at, turn = 0, size: [w, h] }, draw, { fine = 260 } = {}) {
  let paper = null;
  let written = 'null';
  return (what) => {
    const key = JSON.stringify(what);
    if (key === written) return;
    written = key;
    paper?.removeFromParent();
    paper?.geometry.dispose();
    paper?.material.map.dispose();
    paper = null;
    if (what === null) return;
    const drawing = picture(
      w,
      h,
      (ctx) => {
        ctx.fillStyle = CREAM;
        ctx.fillRect(0, 0, w, h);
        draw(ctx, w, h, what);
      },
      { scale: fine },
    );
    paper = sheet(w, h, drawing, { transparent: false, shade: '#D8D0E6', veil: true });
    paper.position.set(...at);
    paper.rotation.y = turn * DEG;
    parent.add(paper);
  };
}

/** Something to be read, as large as it fits: line by line in a field of this size, each of them in the middle. */
function read(ctx, text, x, y, w, h, most) {
  const large = 100;
  ctx.font = HAND.replace('#', `${large}px`);
  const broken = (size) =>
    text.split(' ').reduce((lines, word) => {
      const longer = [lines.at(-1), word].filter(Boolean).join(' ');
      if (lines.length && (ctx.measureText(longer).width * size) / large <= w) lines.splice(-1, 1, longer);
      else lines.push(word);
      return lines;
    }, []);
  let size = most;
  while (broken(size).length * size * 1.3 > h) size *= 0.95;
  const lines = broken(size);
  const top = y + (h - lines.length * size * 1.3) / 2;
  for (const [n, line] of lines.entries())
    write(ctx, line, x + w / 2, top + (n + 0.82) * size * 1.3, size, { most: w, align: 'center', font: HAND });
}

/* ------------------------------------------------------------------ what stands on it */

/** What is missing: a line for every order, and a tick when it is there. */
export function listed(ctx, w, h, { title, ticks }) {
  const from = 0.27;
  const step = Math.min(0.107, (h - from - 0.05) / Math.max(1, ticks.length - 1));
  ctx.fillStyle = RED;
  write(ctx, title, w / 2, 0.16, 0.13, { most: w - 0.1, align: 'center' });
  ticks.forEach((done, n) => {
    const y = from + n * step;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.014;
    ctx.strokeRect(0.09, y - 0.03, 0.06, 0.06);
    ctx.beginPath();
    for (let x = 0; x <= w - 0.36; x += 0.02)
      ctx.lineTo(0.22 + x, y + 0.014 * Math.sin(x * 60 + n * 2) + 0.004 * Math.sin(x * 23));
    ctx.stroke();
    if (!done) return;
    ctx.strokeStyle = TICK;
    ctx.lineWidth = 0.026;
    ctx.beginPath();
    ctx.moveTo(0.085, y);
    ctx.lineTo(0.12, y + 0.036);
    ctx.lineTo(0.18, y - 0.05);
    ctx.stroke();
  });
}

/** The best times: { name, time, own } line by line. */
export function records(ctx, w, h, { title, lines }) {
  const from = 0.36;
  const step = Math.min(0.17, (h - from - 0.04) / Math.max(4, lines.length));
  ctx.fillStyle = RED;
  write(ctx, title, w / 2, 0.2, 0.16, { most: w - 0.12, align: 'center' });
  lines.forEach(({ name, time, own }, n) => {
    const y = from + (n + 0.62) * step;
    if (own) {
      ctx.fillStyle = MARKER;
      ctx.fillRect(0.05, y - step * 0.68, w - 0.1, step * 0.94);
    }
    ctx.fillStyle = INK;
    write(ctx, `${n + 1}.`, 0.09, y, step * 0.74);
    write(ctx, name, 0.26, y, step * 0.74, { most: w - 0.86 });
    write(ctx, time, w - 0.09, y, step * 0.74, { align: 'right' });
  });
}

/** What holds today: a line above it, its title, and what it says. */
export function decreed(ctx, w, h, { above, title, text }) {
  ctx.fillStyle = INK;
  write(ctx, above, w / 2, h * 0.14, h * 0.085, { most: w - 0.16, align: 'center' });
  ctx.fillStyle = RED;
  write(ctx, title, w / 2, h * 0.31, h * 0.14, { most: w - 0.12, align: 'center' });
  ctx.fillRect(w * 0.3, h * 0.37, w * 0.4, 0.012);
  ctx.fillStyle = INK;
  read(ctx, text, 0.07, h * 0.4, w - 0.14, h * 0.56, h * 0.085);
}

/** What one can vote for, and a stroke for everybody who has. The fifth goes across the other four. */
export function proposed(ctx, w, h, { title, votes }) {
  ctx.fillStyle = RED;
  write(ctx, title, w / 2, h * 0.33, h * 0.21, { most: w - 0.1, align: 'center' });
  const [gap, high] = [h * 0.095, h * 0.34];
  const place = (n) => (n + Math.floor(n / 5) * 0.6) * gap;
  const left = (w - place(Math.max(0, votes - 1))) / 2;
  ctx.strokeStyle = INK;
  ctx.lineWidth = h * 0.038;
  ctx.lineCap = 'round';
  for (let n = 0; n < votes; n += 1) {
    const [x, y] = [left + place(n), h * 0.5 + h * 0.014 * Math.sin(n * 2.3)];
    ctx.beginPath();
    if (n % 5 === 4) {
      ctx.moveTo(x - gap * 4.6, y + high * 0.75);
      ctx.lineTo(x - gap * 0.4, y + high * 0.2);
    } else {
      ctx.moveTo(x + h * 0.012 * Math.sin(n * 1.7), y);
      ctx.lineTo(x - h * 0.012, y + high);
    }
    ctx.stroke();
  }
}

/** What has gone from an island: { island, thing, name }. solved: it is back again. */
export function gone(ctx, w, h, { island, thing, name, solved }) {
  const side = Math.min(w - 0.1, h * 0.58);
  ctx.fillStyle = RED;
  write(ctx, 'Verschwunden', w / 2, h * 0.13, h * 0.115, { most: w - 0.08, align: 'center' });
  ctx.drawImage(shot('gone', `${island}/${thing}`).canvas, (w - side) / 2, h * 0.16, side, side);
  ctx.fillStyle = INK;
  read(ctx, name, 0.04, h * 0.745, w - 0.08, h * 0.225, h * 0.1);
  if (!solved) return;
  ctx.save();
  ctx.translate(w / 2, h * 0.46);
  ctx.rotate(-14 * DEG);
  const [wide, high] = [w * 0.82, h * 0.2];
  ctx.globalAlpha = 0.88;
  ctx.fillStyle = CREAM;
  ctx.fillRect(-wide / 2, -high / 2, wide, high);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = RED;
  ctx.fillStyle = RED;
  ctx.lineWidth = 0.014;
  ctx.strokeRect(-wide / 2, -high / 2, wide, high);
  write(ctx, 'GELÖST', 0, high * 0.29, high * 0.78, { most: wide * 0.9, align: 'center' });
  ctx.restore();
}

/** Whoever may have it: { island, hole, name }. out: it cannot have been them, has: it was. */
export function wanted(ctx, w, h, { island, hole, name, out, has }) {
  const foot = h * 0.8;
  ctx.strokeStyle = FAINT;
  ctx.lineWidth = 0.006;
  for (let y = h * 0.1; y < foot - 0.02; y += h * 0.115) {
    ctx.beginPath();
    ctx.moveTo(0.03, y);
    ctx.lineTo(w - 0.03, y);
    ctx.stroke();
  }
  const { canvas } = shot('suspect', `${island}/${hole}`);
  const high = foot - h * 0.03;
  const wide = (high * canvas.width) / canvas.height;
  ctx.drawImage(canvas, (w - wide) / 2, h * 0.03, wide, high);
  ctx.fillStyle = INK;
  write(ctx, name, w / 2, h * 0.93, h * 0.125, { most: w - 0.06, align: 'center' });
  if (!out && !has) return;
  ctx.strokeStyle = RED;
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.018;
  ctx.beginPath();
  if (has) ctx.ellipse(w / 2, foot / 2 + h * 0.01, w * 0.45, foot * 0.47, -0.06, 0.3, Math.PI * 2 + 0.55);
  else {
    ctx.moveTo(w * 0.12, h * 0.09);
    ctx.lineTo(w * 0.87, foot - 0.03);
    ctx.moveTo(w * 0.86, h * 0.07);
    ctx.lineTo(w * 0.14, foot - 0.02);
  }
  ctx.stroke();
}
