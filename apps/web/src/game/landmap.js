/*
 * The map of the island on the table. One picks something one is looking for and sees all the places where there is some
 * of it now, or taps on a place, on somebody or on the ground, and that is where one wants to go. What it knows comes from
 * the guide (guide.js), the picture from plat.js. While it lies there, the game waits.
 */
import { clamp } from '../actors.js';
import { calm } from '../stage.js';
import { disc, flagIcon, HANDS, INK } from '../voyage/paper.js';
import { Tabletop } from '../voyage/tabletop.js';
import { ware } from './pictures.js';
import { arrow, face, PAPER } from './plat.js';
import { store } from './store.js';
import { callOf, deepest } from './where.js';
import { nameOf } from './words.js';

const TAU = Math.PI * 2;
/** So long the sheet has to lie still before it is painted sharply again, in seconds. */
const REST = 0.12;
/** The longest there is to say, to take the measure of the panel. */
const LONG = {
  name: 'Schmelzwasser',
  words:
    'tropft aus Norwegen. Für 1 Decke gibt es 4 Eimer Schmelzwasser. Erst brauchst du noch 2 Decken. Auf einem Feld wächst es schon. Reif ist es nach 2 Nächten mit Wasser.',
};
const meets = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

export class LandMap extends Tabletop {
  margin = 4;
  most = 26;
  grain = 14;
  measures = [[LONG]];
  /** What can be tapped in the picture, as it was last drawn: { box, aim }. */
  #hits = [];
  #sharp = { canvas: document.createElement('canvas'), key: '' };
  /** What of the sheet was seen last, and since when. */
  #seen = { key: '', since: 0 };
  #way = { key: '', corners: null };
  #planted = -9;

  constructor(element, { game, guide }) {
    super(element, {
      label: 'Landkarte der Insel. Darunter stehen die Dinge, die man hier suchen kann.',
      panel:
        '<p role="status"></p><div class="atlas-do"></div><div class="atlas-goods" role="group" aria-label="Was suchst du?"></div>',
    });
    Object.assign(this, { game, guide });
    [this.text, this.deeds, this.goods] = ['.atlas-panel p', '.atlas-do', '.atlas-goods'].map((s) =>
      element.querySelector(s),
    );
  }
  get plat() {
    return this.guide.plat;
  }
  get sheet() {
    return this.plat.sheet;
  }
  show() {
    this.#sharp.key = '';
    this.#planted = -9;
    super.show();
  }
  shut() {
    this.guide.shut();
  }

  /* ---------------------------------------------------------------- what the buttons do */

  deed(verb, id) {
    const { aim } = this.guide;
    if (verb === 'good') {
      const { need } = this.guide.goods.find(({ good }) => good === id);
      this.choose(aim?.good === id ? null : { good: id, need });
      this.frame();
    } else if (verb === 'drop') this.choose(null);
    else if (verb === 'go') {
      this.close();
      this.guide.send();
    }
  }
  choose(aim) {
    const {
      game: { sound },
      guide,
    } = this;
    this.#planted = performance.now() / 1000;
    if (aim) guide.go(aim);
    else guide.drop();
    if (aim) {
      sound.tone(520, { to: 200, seconds: 0.12, level: 0.05 });
      sound.tone(180, { at: 0.12, seconds: 0.08, level: 0.07 });
    } else sound.tone(420, { to: 560, seconds: 0.09, level: 0.04 });
    this.write();
  }
  tap(px, py) {
    const { guide } = this;
    const { ground } = guide;
    const far = ({ box: [a, b, c, d] }) => Math.hypot(px - clamp(px, a, c), py - clamp(py, b, d));
    // A finger is not that exact. What lies on top goes first.
    const [hit] = this.#hits
      .map((one, n) => ({ ...one, far: far(one), n }))
      .filter((one) => one.far < 9)
      .sort((a, b) => a.far - b.far || b.n - a.n);
    if (hit) {
      this.choose(hit.aim);
      return;
    }
    const [x, z] = this.metres(px, py);
    const { terrain } = ground;
    if (terrain.inside(x, z) < 0 && !terrain.decks.some((deck) => deck.on(x, z))) {
      const { left, right, top, bottom } = this.sheet;
      if (x > left && x < right && z > top && z < bottom)
        this.text.textContent = 'Da schwimmen nur Fische. Tipp auf die Insel, dann steckt dort dein Wimpel.';
      return;
    }
    this.choose({ ...terrain.settle({ x, z }), name: 'Dein Wimpel' });
  }

  /* ---------------------------------------------------------------- the panel */

  /** said: something else to say, to take the measure. */
  write(said = this.guide.words) {
    const { game, guide } = this;
    const { aim, ground, target } = guide;
    if (said) {
      this.text.innerHTML = '<b></b> <span></span>';
      this.text.firstChild.textContent = said.name;
      this.text.lastChild.textContent = said.words;
    } else this.text.textContent = 'Was suchst du? Tipp es an, oder tipp auf die Karte, wohin du willst.';
    // Whoever is in a house, or builds one, has to finish that first.
    const walks = game.chapter === ground;
    const all = said === LONG;
    // Whoever stands there already need not go anywhere.
    const away = target && Math.hypot(target.x - guide.from.x, target.z - guide.from.z) > 2.6;
    const go =
      walks && (all || away) ? '<button type="button" class="main-button" data-atlas="go">Hinlaufen</button>' : '';
    const drop =
      all || aim
        ? `<button type="button" class="plain-button" data-atlas="drop">${aim && !aim.good && !aim.id && !aim.who ? 'Wimpel weg' : 'Nicht mehr suchen'}</button>`
        : '';
    this.deeds.innerHTML = `${go}${drop}`;
    this.deeds.hidden = !go && !drop;
    const html = guide.goods
      .map(
        ({ good, need, have, wanted }) =>
          `<button type="button" class="${wanted ? 'is-wanted' : ''}" data-atlas="good:${good}" aria-pressed="${aim?.good === good}">${ware(good)}<span>${callOf(good)}</span>${wanted ? `<b>${Math.min(have, need)}<small>/${need}</small></b>` : ''}</button>`,
      )
      .join('');
    if (this.goods.dataset.html === html) return;
    const { scrollLeft } = this.goods;
    this.goods.dataset.html = html;
    this.goods.innerHTML = html;
    this.goods.scrollLeft = scrollLeft;
  }

  /** All of the island, or all the places that matter. */
  frame() {
    const { aim, found, from, target } = this.guide;
    const spots = aim?.good ? (deepest(found)?.spots ?? []) : target ? [target] : [];
    if (spots.length) this.fit([from, ...spots], [26, 30], 11);
    else
      this.fit(
        [
          { x: this.sheet.left, z: this.sheet.top },
          { x: this.sheet.right, z: this.sheet.bottom },
        ],
        [0, 0],
        this.least,
      );
  }

  /* ---------------------------------------------------------------- the picture */

  paint(ctx, pen) {
    const { guide, plat, sheet } = this;
    const { k, t, metres, pixels, write } = pen;
    const { left, right, top, bottom } = sheet;
    const edge = (right - left) / 74;
    ctx.fillStyle = 'rgb(70 32 10 / 32%)';
    ctx.fillRect(left - edge * 0.6, top - edge * 0.4, right - left + 2 * edge, bottom - top + 2 * edge);
    ctx.fillStyle = PAPER;
    ctx.fillRect(left - edge, top - edge, right - left + 2 * edge, bottom - top + 2 * edge);
    this.#island(ctx, pen);
    this.#hits = [];
    /** What is taken already, so that no word lies on something else. */
    const taken = [];
    const { aim, found, from, idea, target } = guide;

    // What some of them have written on it. Whatever would be too small to read is left out.
    for (const { by, x, z, size, turn, lines } of plat.notes) {
      if (size * k < 8) continue;
      const [px, py] = this.page({ x, z });
      lines.forEach((line, i) =>
        write(line, px, py + (i - (lines.length - 1) / 2) * size * k * 1.18, size * k, HANDS[by], {
          turn,
          // Nobody can read ink on dark water.
          halo: plat.water.star ? size * k * 0.3 : 0,
        }),
      );
    }
    if (target) this.#dashes(ctx, pen, from, target);

    /** A disc with a picture on it, that can be tapped. */
    const coin = ({ x, z }, size, colour, icon, goes, { faded = false, high = 0 } = {}) => {
      const [px, py] = this.page({ x, z });
      metres();
      pixels(px, py - high);
      ctx.save();
      ctx.globalAlpha = faded ? 0.5 : 1;
      disc(ctx, 0, 1.6, size / 2, size / 2, 'rgb(30 36 82 / 30%)');
      disc(ctx, 0, 0, size / 2, size / 2, colour, INK, 1.8);
      icon(ctx, size * 0.84);
      ctx.restore();
      const box = [px - size / 2, py - high - size / 2, px + size / 2, py - high + size / 2];
      taken.push(box);
      if (goes) this.#hits.push({ box, aim: goes });
    };
    const last = aim?.good ? deepest(found) : null;
    const isTarget = (spot) => target && Math.hypot(spot.x - target.x, spot.z - target.z) < 0.5;
    const [mx, my] = this.page(from);
    taken.push([mx - 13, my - 13, mx + 13, my + 13]);

    // People, wherever they are at the moment. A resident who is at home is not to be seen.
    const { drawn } = plat;
    for (const { who, x, z, plays } of guide.people) {
      if (aim?.who === who || drawn.has(who)) continue;
      const [px, py] = this.page({ x, z });
      const size = clamp(20 + k * 1.6, 25, 38);
      // Two who stand together step aside a little.
      const dx =
        [0, 0.8, -0.8, 1.6, -1.6]
          .map((n) => n * size)
          .find(
            (n) =>
              !taken.some((box) =>
                meets(box, [px + n - size * 0.36, py - size * 0.36, px + n + size * 0.36, py + size * 0.36]),
              ),
          ) ?? 0;
      pixels(px + dx, py);
      face(ctx, who, size);
      const box = [px + dx - size / 2, py - size / 2, px + dx + size / 2, py + size / 2];
      taken.push(box);
      this.#hits.push({ box, aim: { who } });
      if (!plays) continue;
      const below = [px + dx, py + size / 2 + 8];
      write(nameOf(who), ...below, 13.5, INK, { halo: 4.5, weight: 800 });
      taken.push([below[0] - 26, below[1] - 8, below[0] + 26, below[1] + 8]);
    }
    if (last)
      for (const spot of last.spots)
        if (!isTarget(spot))
          coin(
            spot,
            29,
            '#FFD24A',
            guide.icon({ good: last.good }),
            found.at ? { good: aim.good, need: aim.need, spot } : null,
            { faded: !found.at },
          );
    if (idea)
      coin(
        idea,
        33,
        '#FFF8EC',
        guide.icon(idea),
        idea.good
          ? { good: idea.good, need: guide.goods.find(({ good }) => good === idea.good)?.need }
          : { x: idea.x, z: idea.z, name: 'Deine nächste Idee' },
      );

    // Where one is: a ring that goes out, and an arrow that points where one looks.
    pixels(mx, my);
    const beat = calm ? 0.5 : (t * 0.7) % 1;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + beat * 16, 0, TAU);
    ctx.strokeStyle = `rgb(198 62 104 / ${(1 - beat) * 75}%)`;
    ctx.lineWidth = 3;
    ctx.stroke();
    pixels(mx, my, Math.PI - this.game.actors.you.turn);
    ctx.scale(29, 29);
    arrow(ctx);

    if (target) {
      // It falls onto the table, and one hears it.
      const fall = clamp((performance.now() / 1000 - this.#planted) / 0.28, 0, 1);
      const high = (1 - fall * fall) * 46;
      if (target.good || target.who) coin(target, 42, '#FFD24A', guide.icon(target), null, { high });
      else {
        const [px, py] = this.page(target);
        pixels(px, py - high);
        flagIcon(ctx, store.self.flag, 44);
        taken.push([px - 6, py - 46, px + 40, py + 4]);
      }
    }
    this.#names(ctx, pen, taken);
  }

  /** The names, the most important first, and only where there is room for them. */
  #names(ctx, { k, write }, taken) {
    const { aim } = this.guide;
    const [w, h] = this.size;
    const size = clamp(10.5 + k * 0.7, 12.5, 17);
    const rank = ({ id, own, minor }) => (id === aim?.id ? -1 : own ? 0 : minor ? 2 : 1);
    ctx.font = `800 ${size}px "Shantell Sans", "Comic Sans MS", sans-serif`;
    const places = this.plat.places
      .filter(({ minor, id }) => !minor || k > 3.3 || id === aim?.id)
      .sort((a, b) => rank(a) - rank(b) || a.z - b.z);
    const lines = places.map((place) => {
      const half = (place.half ?? 2.7) * k;
      const [px, foot] = this.page({ x: place.x, z: place.z + (place.low ?? 0.6) });
      const [, roof] = this.page({ x: place.x, z: place.z - Math.min(place.up, 7) });
      return {
        ...place,
        half,
        px,
        foot,
        roof,
        picture: [px - half, roof, px + half, foot],
        wide: ctx.measureText(place.name).width,
      };
    });
    for (const { id, name, own, wide, half, px, foot, roof, picture } of lines) {
      // The picture itself can be tapped as well, wherever its name has found room: below it, above it or beside it.
      this.#hits.unshift({ box: picture, aim: { id } });
      if (picture[2] < 0 || picture[0] > w || picture[3] < 0 || picture[1] > h) continue;
      const spots = [
        [px, foot + size * 0.7],
        [px + half + wide / 2 + 3, (roof + foot) / 2],
        [px - half - wide / 2 - 3, (roof + foot) / 2],
        [px, roof - size * 0.7],
      ];
      const boxAt = ([cx, cy]) => [cx - wide / 2 - 5, cy - size * 0.6, cx + wide / 2 + 5, cy + size * 0.6];
      const room = spots.filter((one) => !taken.some((other) => meets(boxAt(one), other)));
      const at =
        room.find((one) => !lines.some((other) => other.picture !== picture && meets(boxAt(one), other.picture))) ??
        room[0];
      if (!at) continue;
      taken.push(boxAt(at));
      this.#hits.unshift({ box: boxAt(at), aim: { id } });
      write(name, ...at, size, own ? '#A2275A' : INK, { halo: 4.5, weight: 800 });
    }
  }

  /** The way there, around everything that stands in between. It is looked for once. */
  #dashes(ctx, { k, t, metres }, from, target) {
    const key = [from.x, from.z, target.x, target.z].map((v) => v.toFixed(1)).join();
    if (this.#way.key !== key)
      this.#way = {
        key,
        corners: this.guide.ground.terrain.way(
          { x: from.x, z: from.z },
          this.guide.ground.terrain.settle({ x: target.x, z: target.z }),
          { most: 24000 },
        ),
      };
    const { corners } = this.#way;
    if (!corners) return;
    metres();
    ctx.setLineDash([8 / k, 8 / k]);
    ctx.lineDashOffset = calm ? 0 : (-t * 13) / k;
    ctx.strokeStyle = '#C63E68';
    ctx.lineWidth = 3.2 / k;
    ctx.beginPath();
    ctx.moveTo(from.x, from.z);
    for (const { x, z } of corners) ctx.lineTo(x, z);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** The island itself: at once as the round map shows it, and sharply as soon as the sheet lies still. */
  #island(ctx, { t, left, right, top, bottom, metres }) {
    const {
      plat,
      ratio,
      sheet,
      size: [w, h],
      view,
    } = this;
    ctx.drawImage(plat.small, sheet.left, sheet.top, sheet.right - sheet.left, sheet.bottom - sheet.top);
    const key = [plat.stamp, view.x, view.z, view.k, w, h, ratio].join('|');
    if (this.#seen.key !== key) this.#seen = { key, since: this.#sharp.key ? t : -9 };
    const sharp = this.#sharp;
    if (sharp.key !== key && t - this.#seen.since > REST) {
      Object.assign(sharp.canvas, { width: Math.round(w * ratio), height: Math.round(h * ratio) });
      const pen = sharp.canvas.getContext('2d');
      const s = view.k * ratio;
      pen.setTransform(s, 0, 0, s, -left * s, -top * s);
      plat.paint(pen, { left, right, top, bottom });
      Object.assign(sharp, { key, left, right, top, bottom });
    }
    metres();
    if (sharp.key)
      ctx.drawImage(sharp.canvas, sharp.left, sharp.top, sharp.right - sharp.left, sharp.bottom - sharp.top);
  }
}
