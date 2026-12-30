/*
 * The big chart: the whole world on one sheet of paper, on a table. A tap plants the own pennant where one
 * wants to go. A way that leads over an edge comes in again at the opposite one, and so does the boat.
 */

import { clamp } from '../actors.js';
import { fromShore } from '../land.js';
import { calm } from '../stage.js';
import { along, lasts, SITES } from './chart.js';
import { boatIcon, flagIcon, HANDS, INK, MARGIN, NOTES } from './paper.js';
import { Tabletop } from './tabletop.js';

const TAU = Math.PI * 2;

export class Atlas extends Tabletop {
  margin = MARGIN;
  // With every button there is, and with none, so that the chart does not jump when a pennant brings them in.
  measures = [[{ site: 'home' }, true], [null]];
  #planted = -9;

  /**
   * see(): what there is to show: at, heading, flag { x, z, site }, track, emblem, reached(id), and steered: the name of
   * whoever steers, if it is somebody else.
   * plant(flag | null), sail(), skip(): what the buttons do. shut(): it has been closed.
   */
  constructor(element, { chart, paper, sound, see, plant, sail, skip, shut }) {
    super(element, {
      label: 'Seekarte. Darunter stehen alle Orte als Knöpfe.',
      panel:
        '<p role="status"></p><div class="atlas-do"></div><div class="atlas-places" role="group" aria-label="Orte auf der Karte"></div>',
    });
    Object.assign(this, { chart, paper, sound, see, plant, sail, skip, shut, sheet: chart.world });
    [this.text, this.deeds, this.places] = ['.atlas-panel p', '.atlas-do', '.atlas-places'].map((s) =>
      element.querySelector(s),
    );
  }
  deed(verb, id) {
    if (verb === 'place') {
      this.choose({ site: id });
      this.frame();
    } else if (verb === 'gone') this.choose(null);
    else if (verb === 'sail' || verb === 'skip') {
      this.close();
      this[verb]();
    }
  }
  /** Puts the boat and what matters most to it into the picture. */
  frame() {
    const { at, flag } = this.see();
    const to = this.#spot(flag) ?? SITES.home;
    // All of the sheet when the way leads over an edge: one has to see both ends.
    const { world } = this.chart;
    const over = this.way?.some((p) => p.x < world.left || p.x > world.right || p.z < world.top || p.z > world.bottom);
    this.fit([at, to], [170, 210], over ? this.least : 1.25);
  }
  #spot(flag) {
    return flag ? (flag.site ? SITES[flag.site] : flag) : null;
  }

  /* ---------------------------------------------------------------- the pennant */

  tap(px, py) {
    const { chart } = this;
    const { left, right, top, bottom } = chart.world;
    const [x, z] = this.metres(px, py);
    const near = this.#sites()
      .map((id) => {
        const [sx, sy] = this.page(SITES[id]);
        return [Math.hypot(sx - px, sy - py), id];
      })
      .sort((a, b) => a[0] - b[0])[0];
    const { flag } = this.see();
    if (flag && !flag.site) {
      const [fx, fy] = this.page(flag);
      if (Math.hypot(fx + 8 - px, fy - 18 - py) < 26) return this.choose(null);
    }
    if (near[0] < Math.max(30, SITES[near[1]].r * this.view.k * 1.1) || fromShore(x, z) > 0)
      return this.choose({ site: near[0] < 60 ? near[1] : 'home' });
    if (x < left || x > right || z < top || z > bottom) return undefined;
    // A boat cannot lie on a rock, so the pennant moves to the water beside it.
    const spot = { x, z };
    for (let n = 0; n < 40 && chart.clear(spot.x, spot.z) < 5; n += 1) {
      const [nx, nz] = chart.off(spot.x, spot.z);
      spot.x += nx;
      spot.z += nz;
    }
    return this.choose(spot);
  }
  choose(flag) {
    if (this.see().steered) return;
    this.#planted = performance.now() / 1000;
    this.plant(flag);
    if (flag) {
      this.sound.tone(520, { to: 200, seconds: 0.12, level: 0.05 });
      this.sound.tone(180, { at: 0.12, seconds: 0.08, level: 0.07 });
    } else this.sound.tone(420, { to: 560, seconds: 0.09, level: 0.04 });
    this.write();
  }
  #sites() {
    return Object.keys(SITES).filter((id) => this.paper.met(id));
  }
  /** The words below the chart, and what one can do. all: with every button there is, to take its measure. */
  write(flag = this.see().flag, all = false) {
    const { at, reached, steered } = this.see();
    if (steered && !all) {
      // Whoever only travels along has no say in where to.
      this.way = null;
      this.text.textContent = `${steered} steuert. Das kleine Boot zeigt, wo ihr gerade seid.`;
      this.deeds.hidden = true;
      this.places.replaceChildren();
      return;
    }
    const spot = this.#spot(flag);
    if (spot) {
      const way = this.chart.route({ x: at.x, z: at.z }, { ...(spot.roads ?? spot) });
      this.way = [{ x: at.x, z: at.z }, ...way];
      const far = lasts(along(at, way));
      this.text.innerHTML = '<b></b> <span></span>';
      this.text.firstChild.textContent = flag.site ? spot.name : 'Dein Wimpel';
      this.text.lastChild.textContent = far === 'gleich da' ? 'ist gleich nebenan' : `${far} von hier`;
    } else {
      this.way = null;
      this.text.textContent = 'Tipp auf die Karte. Dort steckt dann dein Wimpel, und der Kompass zeigt hin.';
    }
    const known = all || (flag?.site && reached(flag.site) && along(at, this.way.slice(1)) > 120);
    this.deeds.innerHTML = flag
      ? `<button type="button" class="main-button" data-atlas="sail">Hinfahren</button>${known ? '<button type="button" class="plain-button" data-atlas="skip">Abkürzen</button>' : ''}<button type="button" class="plain-button" data-atlas="gone">Wimpel weg</button>`
      : '';
    this.deeds.hidden = !flag;
    this.places.innerHTML = this.#sites()
      .map(
        (id) =>
          `<button type="button" data-atlas="place:${id}" aria-pressed="${flag?.site === id}">${SITES[id].name}</button>`,
      )
      .join('');
  }

  /* ---------------------------------------------------------------- the picture */

  paint(ctx, { t, k, left, right, top, bottom, pixels, write }) {
    const { chart } = this;
    const { at, heading, flag, track, emblem } = this.see();
    this.paper.spread(ctx, { left, right, top, bottom });
    // The way the boat has come, as dots, and the way it would go, as dashes.
    ctx.fillStyle = 'rgb(47 56 120 / 55%)';
    const dot = Math.max(1.1, 1.7 / k);
    for (const [x, z] of track) {
      ctx.beginPath();
      ctx.arc(x, z, dot, 0, TAU);
      ctx.fill();
    }
    const spot = this.#spot(flag);
    if (spot && this.way) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(chart.world.left, chart.world.top, chart.width, chart.depth);
      ctx.clip();
      ctx.setLineDash([9 / k, 9 / k]);
      ctx.lineDashOffset = calm ? 0 : (-t * 14) / k;
      ctx.strokeStyle = '#C63E68';
      ctx.lineWidth = 3.4 / k;
      // A way over an edge is drawn twice: as it goes out, and as it comes in on the other side.
      for (const [dx, dz] of this.#sides()) {
        ctx.beginPath();
        this.way.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x + dx, p.z + dz));
        ctx.stroke();
      }
      ctx.restore();
    }
    // Whatever would be too small to read is left out.
    for (const { by, x, z, size, turn, lines } of NOTES) {
      if (size * k < 8.5) continue;
      const [px, py] = this.page({ x, z });
      lines.forEach((text, i) =>
        write(text, px, py + (i - (lines.length - 1) / 2) * size * k * 1.18, size * k, HANDS[by], { turn }),
      );
    }
    if (k > 0.75)
      for (const [letter, dx, dz] of [
        ['N', 0, -37],
        ['O', 37, 0],
        ['S', 0, 38],
        ['W', -38, 0],
      ]) {
        const [px, py] = this.page({ x: -402 + dx, z: 24 + dz });
        write(letter, px, py, 11 * k, INK, { weight: 800 });
      }
    const label = clamp(12 * k + 5, 15, 22);
    for (const id of this.#sites()) {
      const { x, z, r, name } = SITES[id];
      const [px, py] = this.page({ x, z: z + (id === 'home' ? r + 12 : r + 15) });
      write(name, px, py, label, INK, { halo: 5, weight: 800 });
    }
    // The boat and the pennant keep their size, however far away one looks from.
    const [bx, by] = this.page(at);
    pixels(bx, by);
    const beat = calm ? 0.5 : (t * 0.7) % 1;
    ctx.beginPath();
    ctx.arc(0, 0, 16 + beat * 16, 0, TAU);
    ctx.strokeStyle = `rgb(198 62 104 / ${(1 - beat) * 70}%)`;
    ctx.lineWidth = 3;
    ctx.stroke();
    pixels(bx, by, Math.PI - heading);
    ctx.scale(30, 30);
    boatIcon(ctx);
    if (spot) {
      const [fx, fy] = this.page(flag.site ? { x: spot.x + spot.r * 0.55, z: spot.z - spot.r * 0.1 } : spot);
      const fall = clamp((performance.now() / 1000 - this.#planted) / 0.28, 0, 1);
      pixels(fx, fy - (1 - fall * fall) * 46);
      flagIcon(ctx, emblem, 46);
    }
  }
  /** By how much the way has to be moved so that every part of it lies on the sheet once. */
  #sides() {
    const sides = new Map([['0,0', [0, 0]]]);
    this.way.forEach((p, i) => {
      const before = this.way[i - 1] ?? p;
      // In between as well: a long leg can cross a corner.
      for (let n = 1; n <= 8; n += 1) {
        const move = this.chart.slip(before.x + ((p.x - before.x) * n) / 8, before.z + ((p.z - before.z) * n) / 8);
        sides.set(move.join(), move);
      }
    });
    return sides.values();
  }
}
