/*
 * The compass at the edge of the picture, with a small chart in its middle. What is up on it is what one
 * looks at: whoever turns the view until the house stands on top is looking towards home. At sea it shows the
 * chart, on land the map of the island.
 */
import { wrap } from '../actors.js';
import { boatIcon, flagIcon, INK, SIGNS } from './paper.js';

const TAU = Math.PI * 2;

export class Compass {
  #label = '';
  #said = '';

  /**
   * element: a button with a canvas and a label in it. chart: says on which side of the world something is closer.
   * paper: around(ctx, at, reach) draws what is there. reach: how far the small chart reaches, in metres. own: draws who
   * is in the middle. opens: what a tap on it does, in words.
   */
  constructor(element, { chart, paper, reach = 118, own = boatIcon, opens = 'Seekarte öffnen' }) {
    Object.assign(this, { element, chart, paper, reach, own, opens });
    element.innerHTML = '<span class="compass-far"><b></b><span></span></span><canvas></canvas>';
    this.canvas = element.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    [this.name, this.time] = element.querySelectorAll('.compass-far > *');
  }

  /**
   * at, heading: the boat. up: the direction one looks in. marks: { id, x, z, main, emblem }, each on the
   * side of the world on which it is closer; icon(ctx, size) draws what has no sign of its own, stays: it is also to be
   * seen on the small chart itself, small: and nowhere else, without a disc.
   * name, time: what the label says about the target. track: where the boat has been.
   */
  draw({ at, heading, up, marks, name = '', time = '', track = [] }) {
    const { ctx, canvas, reach: REACH } = this;
    const size = canvas.clientWidth;
    if (!size) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(size * ratio)) canvas.width = canvas.height = Math.round(size * ratio);
    const half = size / 2;
    const rim = size * 0.125;
    const inner = half - rim - 2.5;
    const k = inner / REACH;
    const turn = up - Math.PI;
    const base = () => ctx.setTransform(ratio, 0, 0, ratio, half * ratio, half * ratio);
    base();
    ctx.clearRect(-half, -half, size, size);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // The case: a dark ring that has a thickness, as everything on this page.
    for (const [y, colour] of [
      [2.5, '#1E2560'],
      [-1, '#3A4390'],
    ]) {
      ctx.beginPath();
      ctx.arc(0, y, half - 2.5, 0, TAU);
      ctx.fillStyle = colour;
      ctx.fill();
    }
    ctx.save();
    ctx.translate(0, -1);
    ctx.beginPath();
    ctx.arc(0, 0, inner, 0, TAU);
    ctx.fillStyle = '#FBF0D9';
    ctx.fill();
    ctx.clip();
    ctx.rotate(turn);
    ctx.scale(k, k);
    ctx.translate(-at.x, -at.z);
    this.paper.around(ctx, at, REACH);
    ctx.fillStyle = 'rgb(47 56 120 / 55%)';
    for (const [tx, tz] of track) {
      const { x, z } = this.chart.near({ x: tx, z: tz }, at);
      if (Math.abs(x - at.x) + Math.abs(z - at.z) > REACH * 1.5) continue;
      ctx.beginPath();
      ctx.arc(x, z, 1.7, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(0, -1, inner, 0, TAU);
    ctx.strokeStyle = '#FFD66B';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // The four winds turn with the view.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const middle = half - 2.5 - rim / 2;
    for (let i = 0; i < 16; i += 1) {
      const a = turn + (i / 16) * TAU;
      const [x, y] = [Math.sin(a) * middle, -Math.cos(a) * middle - 1];
      if (i % 4 === 0) {
        ctx.font = `800 ${Math.round(rim * 0.86)}px "Shantell Sans", sans-serif`;
        ctx.fillStyle = i ? '#FFF8EC' : '#FFD24A';
        ctx.fillText('NOSW'[i / 4], x, y + rim * 0.06);
      } else {
        ctx.beginPath();
        ctx.arc(x, y, i % 2 ? 1.1 : 1.7, 0, TAU);
        ctx.fillStyle = 'rgb(255 248 236 / 62%)';
        ctx.fill();
      }
    }
    // What one is looking for: on the small chart if it is near enough, or else on the rim, where it lies.
    for (const { id, x, z, main, emblem, icon, stays = id === 'flag', small } of [...marks].sort(
      (a, b) => (a.main ? 1 : 0) - (b.main ? 1 : 0),
    )) {
      const [dx, dz] = [x - at.x, z - at.z];
      const a = Math.atan2(dx, -dz) + turn;
      const far = Math.hypot(dx, dz) * k;
      const near = far < inner - (small ? 5 : 11);
      if (near ? !stays : small) continue;
      const big = Math.max(20, size * (main ? 0.2 : 0.155));
      const r = near ? far : Math.min(middle, half - big / 2 - 1.5);
      const [px, py] = [Math.sin(a) * r, -Math.cos(a) * r - 1];
      ctx.save();
      ctx.translate(px, py);
      if (small) icon(ctx, small);
      else if (id === 'flag' && near) flagIcon(ctx, emblem, big);
      else {
        ctx.beginPath();
        ctx.arc(0, 0, big / 2, 0, TAU);
        ctx.fillStyle = main ? '#FFD24A' : '#FFF8EC';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        if (id === 'flag') {
          ctx.translate(-big * 0.2, big * 0.3);
          flagIcon(ctx, emblem, big * 0.6);
        } else if (icon) icon(ctx, big * 0.86);
        else {
          ctx.scale(big * 0.7, big * 0.7);
          SIGNS[id](ctx);
        }
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(0, -1);
    ctx.rotate(Math.PI - heading + turn);
    ctx.scale(size * 0.13, size * 0.13);
    this.own(ctx);
    ctx.restore();
    // The mark for "straight ahead of your eyes"
    ctx.beginPath();
    ctx.moveTo(-5, -half + 0.5);
    ctx.lineTo(5, -half + 0.5);
    ctx.lineTo(0, -half + 8);
    ctx.closePath();
    ctx.fillStyle = '#FFD24A';
    ctx.fill();

    const label = `${name}|${time}`;
    if (label !== this.#label) {
      this.#label = label;
      this.name.textContent = name;
      this.time.textContent = time;
    }
    const target = marks.find((m) => m.main);
    const said = target && name ? `${name}, ${time}, ${this.where(at, up, target)}` : '';
    if (said !== this.#said) {
      this.#said = said;
      this.element.setAttribute('aria-label', `${this.opens}. ${said}`.trim());
    }
  }
  /** On which side of the view something lies. */
  where(at, up, { x, z }) {
    const a = wrap(Math.atan2(x - at.x, z - at.z) - up);
    if (Math.abs(a) < 0.5) return 'geradeaus';
    if (Math.abs(a) > 2.6) return 'hinter dir';
    return a > 0 ? 'links' : 'rechts';
  }
}
