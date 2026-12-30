/*
 * The signs that float above a thing: what one can do with it, as offers.js writes it, or what it has to say. They
 * stay on the thing while the camera moves, always in the picture, and never under the buttons of the page.
 */
import { clamp } from '../actors.js';
import { signs } from './offers.js';

const $ = (id) => document.getElementById(id);
/** Nobody reads a sign that hangs higher than this above the ground, on a mast for instance. */
const HIGH = 2.7;
const EDGE = 8;

export class Tag {
  /** The thing the signs belong to, and what they offer. */
  one = null;
  offer = null;
  shown = '';
  /** A while without signs, so that one sees what has just happened, and to which thing it has happened. */
  hush = 0;
  hushed = null;

  constructor(game, place) {
    Object.assign(this, { game, place });
    this.box = $('act');
  }
  /** offer: what there is to show. at: the place one has pointed at, for something large. */
  show(one, offer, { at = null, brief = false } = {}) {
    const { game, box } = this;
    // From far away one reads what somebody has written there no more than its title.
    const html = signs(brief && !offer.buttons?.length ? { title: offer.title } : offer);
    const same = this.one?.id === one.id;
    Object.assign(this, { one, offer, at: at ?? (same ? this.at : null) });
    if (html === this.shown && !box.hidden) return;
    this.shown = html;
    box.classList.add('is-there');
    if (!same) {
      // It pops up again for something else.
      box.classList.remove('is-new');
      void box.offsetWidth;
      box.classList.add('is-new');
    }
    game.deed(html);
    this.size = null;
    this.hang();
  }
  hide() {
    if (!this.one) return;
    Object.assign(this, { one: null, offer: null, at: null, shown: '' });
    this.box.classList.remove('is-there', 'is-low');
    this.box.style.transform = '';
    this.game.deed();
  }
  /** Something has just been done with this. */
  rest(one) {
    Object.assign(this, { hush: 0.7, hushed: one?.id ?? null });
  }
  /** Is it time to be quiet about this? meant: somebody points at it. */
  quiet(one, meant) {
    return this.hush > 0 && (!meant || one.id === this.hushed);
  }
  /** Does the mouse point at one of the signs? */
  get held() {
    return Boolean(this.one) && this.box.matches(':hover');
  }
  /** The way among the signs that does this, if there is one. */
  way(deed) {
    return this.offer?.buttons?.find(({ act }) => act === deed) ?? null;
  }
  /** Called once the camera stands where it will be drawn from. */
  hang() {
    const { one, game, box } = this;
    if (!one) return;
    const { eye } = game;
    const { terrain } = this.place.walk;
    const last = box.lastElementChild;
    this.size ??= [
      box.offsetWidth,
      box.offsetHeight,
      document.querySelector('.top').getBoundingClientRect().bottom + 6,
      last?.offsetLeft ?? 0,
      last?.offsetWidth ?? 0,
    ];
    const [wide, tall, bar, from, width] = this.size;
    // A slip of paper and a hint at the top go first.
    const hint = $('hint');
    const said = hint.classList.contains('is-gone') ? 0 : hint.getBoundingClientRect().bottom;
    const high = Math.max(bar, said + 6, game.slipped + 8);
    const { x, z } = one.body ?? one;
    const top = this.at ?? {
      x,
      y: terrain.floorAt(x, z) + Math.min(HIGH, one.top ?? one.body?.tall ?? one.tall ?? 1.6),
      z,
    };
    const p = eye.project(top);
    const [right, bottom] = game.covered();
    // Whoever has the thing in the back reads the signs at the lower edge.
    const out = p.behind || p.x < -40 || p.x > p.w + 40 || p.y > p.h + 60 || p.y < -160;
    const mid = (p.w - right) / 2;
    let left = clamp((out ? mid : p.x) - wide / 2, EDGE, Math.max(EDGE, p.w - right - wide - EDGE));
    const lowest = p.h - bottom - tall - 14;
    // Where somebody is just saying something, the signs hang below.
    const under = Boolean(one.who) && game.talk.bubble?.id === one.who;
    let y = out ? lowest : clamp(under ? p.y + 96 : p.y - tall - 12, Math.min(high, lowest), lowest);
    // The round map in the corner stays free: beside it, or above it where the picture is narrow.
    const map = game.guide?.corner;
    if (map && left < map.right + EDGE && y + tall > map.top - EDGE) {
      if (map.right + EDGE + wide < p.w - right - EDGE) left = map.right + EDGE;
      else y = Math.max(Math.min(high, lowest), map.top - EDGE - tall);
    }
    box.classList.toggle('is-low', out);
    box.style.transform = `translate(${left.toFixed(1)}px, ${y.toFixed(1)}px)`;
    // The tail points at the thing, and hangs at the lowest sign, which can be narrower than the rest.
    const to = clamp((out ? mid : p.x) - left - from, 16, Math.max(16, width - 16));
    box.style.setProperty('--to', `${to.toFixed(0)}px`);
  }
}
