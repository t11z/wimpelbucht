/*
 * A sea chart as Hugo sells it: a sheet with an island on it that nobody has been to. What the island really looks like
 * comes with its pack, and nobody has that before the chart is paid for. So there is an outline, a way that leads there,
 * and a question mark. Once the chart is paid for, those who have saved up for it are written on its rim.
 */
import { boatIcon, disc, HANDS, hash, INK, line, PAPER, rose } from '../voyage/paper.js';
import { join } from './words.js';

const TAU = Math.PI * 2;
/** The sheet is drawn in this size, whatever it is shown on. */
export const [WIDE, TALL] = [460, 350];
/** So much paper there is around the sea, and so far up that lies if there are names below it. */
const [RIM, LIFT] = [32, 13];
const SEAS = [
  ['#CBE8F2', '#8CC6DD'],
  ['#CFEBE4', '#8CCBBE'],
  ['#D6E2F7', '#9DB4E2'],
];

/** Every chart is another one, but the same on every page. */
const seedOf = (id) => [...id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 9973, 7);

/** Letters around a place, as large as there is room for them. */
function letters(ctx, words, x, y, size, most, { align = 'center' } = {}) {
  ctx.textAlign = align;
  ctx.font = `800 ${size}px "Shantell Sans"`;
  const wide = ctx.measureText(words).width;
  if (wide > most) ctx.font = `800 ${Math.floor((size * most) / wide)}px "Shantell Sans"`;
  ctx.fillText(words, x, y);
  return Math.min(wide, most);
}

/** A long name gets a second line, about as long as the first one. */
function lines(name) {
  const words = name.split(' ');
  if (name.length < 18 || words.length < 2) return [name];
  const cuts = words.slice(1).map((_, n) => [words.slice(0, n + 1).join(' '), words.slice(n + 1).join(' ')]);
  const long = (cut) => Math.max(...cut.map((line) => line.length));
  return cuts.reduce((best, cut) => (long(cut) < long(best) ? cut : best));
}

/** The outline of the island, grown by so much. */
function island(ctx, seed, [x, y], grow) {
  const [a, b, c] = [1, 2, 3].map((n) => hash(seed, n) * TAU);
  ctx.beginPath();
  for (let i = 0; i <= 48; i += 1) {
    const t = (i / 48) * TAU;
    const r = 66 + 13 * Math.sin(2 * t + a) + 9 * Math.sin(3 * t + b) + 5 * Math.sin(5 * t + c) + grow;
    ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(t) * r * 1.16, y + Math.sin(t) * r * 0.84);
  }
  ctx.closePath();
}

/** Draws it into WIDE by TALL. saved: the names of those who have saved up for it, if it is paid for. */
export function chartSheet(ctx, { id, name, saved = [] }) {
  const seed = seedOf(id);
  const roll = (n) => hash(seed, n, 5);
  const [sea, wave] = SEAS[seed % SEAS.length];
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDE, TALL);
  const lift = saved.length ? LIFT : 0;
  ctx.translate(0, -lift);
  const [w, h] = [WIDE - RIM * 2, TALL - RIM * 2];
  ctx.fillStyle = sea;
  ctx.fillRect(RIM, RIM, w, h);
  // The net of a chart, and a few waves.
  ctx.globalAlpha = 0.6;
  for (let n = 1; n < 4; n += 1)
    line(
      ctx,
      [
        [RIM + (w * n) / 4, RIM],
        [RIM + (w * n) / 4, RIM + h],
      ],
      wave,
      1.6,
    );
  for (let n = 1; n < 3; n += 1)
    line(
      ctx,
      [
        [RIM, RIM + (h * n) / 3],
        [RIM + w, RIM + (h * n) / 3],
      ],
      wave,
      1.6,
    );
  ctx.globalAlpha = 1;
  ctx.strokeStyle = wave;
  ctx.lineWidth = 4;
  for (let n = 0; n < 9; n += 1) {
    const [x, y] = [
      RIM + 20 + ((n * 83 + roll(n) * 40) % (w - 50)),
      RIM + 76 + ((n * 61 + roll(n + 20) * 30) % (h - 96)),
    ];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 6, y - 9, x + 12, y);
    ctx.quadraticCurveTo(x + 18, y + 9, x + 24, y);
    ctx.stroke();
  }

  const at = [262 + roll(31) * 40, 196 + roll(32) * 14];
  for (const [grow, fill] of [
    [16, '#F7E3A6'],
    [0, '#A5D88F'],
  ]) {
    island(ctx, seed, at, grow);
    ctx.fillStyle = fill;
    ctx.fill();
    if (!grow) continue;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }
  ctx.fillStyle = INK;
  letters(ctx, '?', at[0], at[1] + 33, 96, 90);

  // The way there: out of the corner where home is, once around nothing at all, and straight on.
  const [from, to] = [
    [70, 292],
    [at[0] - 92, at[1] + 18],
  ];
  ctx.setLineDash([1, 15]);
  ctx.strokeStyle = '#D8456E';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.quadraticCurveTo(from[0] + 8, to[1] + 6 + roll(33) * 30, ...to);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(from[0] + 4, from[1] - 6);
  ctx.rotate(0.5);
  ctx.scale(42, 42);
  boatIcon(ctx);
  ctx.restore();
  ctx.save();
  ctx.translate(WIDE - RIM - 40, RIM + 42);
  ctx.scale(1.02, 1.02);
  rose(ctx);
  ctx.restore();

  // What it is called stands on a piece of paper of its own.
  const said = lines(name);
  const most = 268;
  const room = said.length > 1 ? 30 : 38;
  ctx.font = `800 ${room}px "Shantell Sans"`;
  const long = Math.max(...said.map((line) => ctx.measureText(line).width));
  const size = Math.floor(room * Math.min(1, most / long));
  const wide = Math.min(most, long);
  ctx.beginPath();
  ctx.roundRect(RIM + 10, RIM + 10, wide + 30, said.length * size * 1.08 + 16, 12);
  ctx.fillStyle = '#FFFDF4';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = INK;
  for (const [n, line] of said.entries())
    letters(ctx, line, RIM + 25, RIM + 15 + size * (0.92 + n * 1.08), size, most, { align: 'left' });

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.strokeRect(RIM, RIM, w, h);
  ctx.lineWidth = 1.6;
  ctx.strokeRect(RIM - 6, RIM - 6, w + 12, h + 12);
  if (saved.length) {
    ctx.fillStyle = HANDS.hugo;
    letters(ctx, `Zusammengespart von ${join(saved)}`, WIDE / 2, TALL + lift - 13, 23, WIDE - 74);
    for (const x of [22, WIDE - 22]) disc(ctx, x, TALL + lift - 20, 4.5, 4.5, '#FFD24A', '#C88A14', 1.8);
  }
  ctx.restore();
}

const pictures = new Map();
/** The same as an image for a card, as HTML. */
export function chartImage(chart, alt = '') {
  const key = JSON.stringify(chart);
  if (!pictures.has(key)) {
    const canvas = Object.assign(document.createElement('canvas'), { width: WIDE * 2, height: TALL * 2 });
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);
    chartSheet(ctx, chart);
    pictures.set(key, canvas.toDataURL('image/webp', 0.9));
  }
  return `<img class="chart-sheet" src="${pictures.get(key)}" alt="${alt}">`;
}
