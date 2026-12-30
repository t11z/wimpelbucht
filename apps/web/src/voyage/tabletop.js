/*
 * A sheet of paper on a table. One drags it, comes closer with two fingers, the wheel or the round buttons, and
 * moves it with the arrow keys. What it shows comes from whoever extends it: the sea chart (atlas.js) and the map
 * of an island (../spiel/landmap.js).
 *
 *   sheet          { left, right, top, bottom }: what is drawn, in metres. margin: how much paper there is around it
 *   most, grain    how close one gets, in pixels for a metre, and how wide a board of the table is, in metres
 *   frame()        brings into the picture what matters
 *   tap(px, py)    somebody has tapped there
 *   deed(verb, id) somebody has used a button of the panel, data-atlas="verb:id"
 *   write(...)     fills the panel. measures: with what to call it to see how high it can become, so that nothing jumps
 *   paint(ctx, pen) draws, see draw()
 */
import { clamp } from '../actors.js';

const TABLE = ['#B57F52', '#AD784D', '#B98457', '#A87349'];
const icon = (d) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

export class Tabletop {
  view = { x: 0, z: 0, k: 1 };
  open = false;
  margin = 17;
  most = 4.2;
  grain = 58;
  measures = [[]];
  #grip = new Map();

  /** label: what the picture is, for whoever cannot see it. panel: what is written on and tapped below it. */
  constructor(element, { label, panel }) {
    this.element = element;
    element.innerHTML = `<canvas aria-label="${label}"></canvas>
      <button type="button" class="tool is-round atlas-shut" data-atlas="shut" aria-label="Karte schließen" title="Karte schließen">${icon('<path d="m6 6 12 12M18 6 6 18"/>')}</button>
      <div class="atlas-zoom"><button type="button" class="tool is-round" data-atlas="in" aria-label="Näher heran" title="Näher heran">${icon('<path d="M12 5v14M5 12h14"/>')}</button><button type="button" class="tool is-round" data-atlas="out" aria-label="Weiter weg" title="Weiter weg">${icon('<path d="M5 12h14"/>')}</button></div>
      <div class="atlas-panel">${panel}</div>`;
    this.canvas = element.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    element.addEventListener('click', (e) => {
      const button = e.target.closest('[data-atlas]');
      if (!button) return;
      const [verb, id] = button.dataset.atlas.split(':');
      if (verb === 'shut') this.close();
      else if (verb === 'in' || verb === 'out') this.zoom(verb === 'in' ? 1.5 : 1 / 1.5);
      else this.deed(verb, id);
    });
    const { canvas } = this;
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.#grip.set(e.pointerId, { x: e.clientX, y: e.clientY, far: 0 });
    });
    canvas.addEventListener('pointermove', (e) => {
      const g = this.#grip.get(e.pointerId);
      if (!g) return;
      const before = this.#pinch();
      const [dx, dy] = [e.clientX - g.x, e.clientY - g.y];
      Object.assign(g, { x: e.clientX, y: e.clientY, far: g.far + Math.hypot(dx, dy) });
      if (g.far < 8 && this.#grip.size === 1) return;
      const n = this.#grip.size;
      this.view.x -= dx / n / this.view.k;
      this.view.z -= dy / n / this.view.k;
      const now = this.#pinch();
      if (before && now) this.zoom(now.far / before.far, now.x, now.y);
      this.hold();
    });
    const lift = (e) => {
      const g = this.#grip.get(e.pointerId);
      const alone = this.#grip.size === 1;
      this.#grip.delete(e.pointerId);
      if (!alone) for (const other of this.#grip.values()) other.far = 99;
      if (g && alone && g.far < 8 && e.type === 'pointerup') this.tap(e.clientX, e.clientY);
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), e.clientX, e.clientY);
      },
      { passive: false },
    );
    // While the sheet is open, the keys belong to it.
    element.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (way) {
        this.view.x += (way[0] * 60) / this.view.k;
        this.view.z += (way[1] * 60) / this.view.k;
        this.hold();
      } else if (e.key === '+' || e.key === '-') this.zoom(e.key === '+' ? 1.3 : 1 / 1.3);
      else if (e.key === 'Escape' || e.key.toLowerCase() === 'm') this.close();
      else {
        e.stopPropagation();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
    });
  }

  /* ---------------------------------------------------------------- opening, moving */

  show() {
    this.open = true;
    this.element.hidden = false;
    this.resize();
    this.frame();
    this.element.focus({ preventScroll: true });
  }
  close() {
    if (!this.open) return;
    this.open = false;
    this.element.hidden = true;
    this.#grip.clear();
    this.shut?.();
  }
  resize() {
    if (!this.open) return;
    const { clientWidth: w, clientHeight: h } = this.element;
    this.size = [w, h];
    const ratio = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * ratio);
    this.canvas.height = Math.round(h * ratio);
    this.ratio = ratio;
    // Not by getBoundingClientRect: the sheet is still unfolding, and that would measure it smaller than it will be.
    const box = (part) => {
      const { offsetLeft: x, offsetTop: y, offsetWidth, offsetHeight } = this.element.querySelector(part);
      return { left: x, top: y, right: x + offsetWidth, bottom: y + offsetHeight };
    };
    const panels = this.measures.map((state) => {
      this.write(...state);
      return box('.atlas-panel');
    });
    this.write();
    const panel = {
      left: panels[0].left,
      right: Math.max(...panels.map((p) => p.right)),
      top: Math.min(...panels.map((p) => p.top)),
    };
    const zoom = box('.atlas-zoom');
    const { sheet, margin } = this;
    // What is free for the sheet: beside or above the panel, and left of the round buttons or below them, whichever is larger.
    const [side, low] = panel.left < 60 ? [panel.right, h] : [0, panel.top];
    const rooms = [
      [side, 0, zoom.left, low],
      [side, zoom.bottom, w, low],
    ].map(([a, b, c, d]) => [a + 10, b + (b ? 18 : 10), c - (c < w ? 18 : 10), d - 10]);
    const fit = ([a, b, c, d]) =>
      Math.min((c - a) / (sheet.right - sheet.left + 2 * margin), (d - b) / (sheet.bottom - sheet.top + 2 * margin));
    this.free = rooms.sort((a, b) => fit(b) - fit(a))[0];
    this.least = fit(this.free);
    this.view.k = Math.max(this.view.k, this.least);
    this.hold();
  }
  zoom(by, px = this.size[0] / 2, py = this.size[1] / 2) {
    const { view } = this;
    const [x, z] = this.metres(px, py);
    view.k = clamp(view.k * by, this.least, this.most);
    view.x = x - (px - this.size[0] / 2) / view.k;
    view.z = z - (py - this.size[1] / 2) / view.k;
    this.hold();
  }
  /** Puts these places into the free part of the picture, with so many metres around them, but never closer than k. */
  fit(places, [wide, deep], k) {
    const {
      size: [w, h],
      free: [left, top, right, bottom],
      least,
      view,
    } = this;
    const [xs, zs] = [places.map(({ x }) => x), places.map(({ z }) => z)];
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    k = Math.min((right - left) / (x1 - x0 + wide), (bottom - top) / (z1 - z0 + deep), k);
    // All of the sheet is there if nearly all of it would be.
    if (k < least * 1.3) k = least;
    Object.assign(view, { k, x: (x0 + x1 + (w - left - right) / k) / 2, z: (z0 + z1 + (h - top - bottom) / k) / 2 });
    this.hold();
  }
  /** The sheet fills the free part of the picture as far as it can, and lies in the middle if it is smaller. */
  hold() {
    const {
      view,
      size: [w, h],
      free: [left, top, right, bottom],
      sheet,
      margin,
    } = this;
    const lie = (want, from, till, a, b, size) => {
      const [first, last] = [from - margin + (size / 2 - a) / view.k, till + margin - (b - size / 2) / view.k];
      if (first < last) return clamp(want, first, last);
      // In the middle of the whole picture, unless a button or the panel would lie on it there.
      return a > 60 || b < size - 160 ? (first + last) / 2 : clamp((from + till) / 2, last, first);
    };
    view.x = lie(view.x, sheet.left, sheet.right, left, right, w);
    view.z = lie(view.z, sheet.top, sheet.bottom, top, bottom, h);
  }
  #pinch() {
    if (this.#grip.size !== 2) return null;
    const [a, b] = [...this.#grip.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, far: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
  }
  /** From the picture to the world, and back. */
  metres(px, py) {
    const {
      view,
      size: [w, h],
    } = this;
    return [view.x + (px - w / 2) / view.k, view.z + (py - h / 2) / view.k];
  }
  page({ x, z }) {
    const {
      view,
      size: [w, h],
    } = this;
    return [(x - view.x) * view.k + w / 2, (z - view.z) * view.k + h / 2];
  }

  /* ---------------------------------------------------------------- the picture */

  /**
   * t: seconds. paint() gets a pen: k, the pixels of a metre; left, right, top, bottom, what of the world is in the picture;
   * metres(): from now on everything is measured in metres; pixels(x, y, turn): from now on in pixels, from there on;
   * write(text, x, y, size, colour, { turn, halo, weight }): words at a place of the picture.
   */
  draw(t) {
    if (!this.open) return;
    const { ctx } = this;
    const pen = this.pen(t);
    pen.metres();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    this.#table(pen.left, pen.right, pen.top, pen.bottom);
    this.paint(ctx, pen);
  }
  pen(t) {
    const {
      ctx,
      view,
      ratio,
      size: [w, h],
    } = this;
    const { k } = view;
    const metres = () =>
      ctx.setTransform(k * ratio, 0, 0, k * ratio, (w / 2 - view.x * k) * ratio, (h / 2 - view.z * k) * ratio);
    const pixels = (x = 0, y = 0, turn = 0) => {
      const [s, c] = [Math.sin(turn) * ratio, Math.cos(turn) * ratio];
      ctx.setTransform(c, s, -s, c, x * ratio, y * ratio);
    };
    const write = (text, x, y, size, colour, { turn = 0, halo = 0, weight = 700 } = {}) => {
      pixels(x, y, turn);
      ctx.font = `${weight} ${size}px "Shantell Sans", "Comic Sans MS", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (halo) {
        ctx.strokeStyle = 'rgb(255 250 240 / 92%)';
        ctx.lineWidth = halo;
        ctx.strokeText(text, 0, 0);
      }
      ctx.fillStyle = colour;
      ctx.fillText(text, 0, 0);
    };
    const [[left, top], [right, bottom]] = [this.metres(0, 0), this.metres(w, h)];
    return { t, k, left, right, top, bottom, metres, pixels, write };
  }
  /** The table, board by board. */
  #table(left, right, top, bottom) {
    const { ctx, grain } = this;
    const s = grain / 58;
    for (let i = Math.floor(top / grain); i <= bottom / grain; i += 1) {
      ctx.fillStyle = TABLE[((i % 4) + 4) % 4];
      ctx.fillRect(left, i * grain, right - left, grain + 0.5 * s);
      ctx.fillStyle = 'rgb(90 50 24 / 34%)';
      ctx.fillRect(left, i * grain, right - left, 1.4 * s);
      for (let n = Math.floor(left / (170 * s)); n <= right / (170 * s); n += 1) {
        const y = (i + 0.25 + 0.5 * Math.abs(Math.sin(n * 3.1 + i * 1.7))) * grain;
        ctx.fillRect((n * 170 + 60 * Math.sin(i * 2.3 + n)) * s, y, (74 + 40 * Math.sin(n + i * 5)) * s, 0.8 * s);
      }
    }
  }
}
