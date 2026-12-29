/*
 * A chip that shows where something is. It hovers above the place, and if the place is out of sight, it waits at the edge
 * of the picture on the side one has to turn to. What one is looking for (guide.js) has it all the time, but after a while
 * only where one can see the place itself: the round map knows the way as well.
 */
import { clamp } from '../actors.js';
import { portrait, sign, ware } from './pictures.js';

const $ = (id) => document.getElementById(id);
/** Whoever is as close as this has found it. */
const THERE = 2.6;
/** From this far away one can still see what is below it. */
const NEAR = 24;

export class Pointer {
  /** What somebody has asked for, and until when it is shown. */
  at = null;
  until = 0;
  #drawn = '';

  constructor(game) {
    this.game = game;
    this.box = $('way');
  }
  /** at: { x, z, good } on the ground of terrain. */
  show(at, terrain, seconds = 9) {
    this.at = at;
    this.terrain = terrain;
    this.until = this.game.clock + seconds;
    this.move();
  }
  hide() {
    this.at = null;
    this.box.hidden = true;
  }
  move() {
    const { game, box } = this;
    const {
      guide,
      clock,
      actors: { you },
    } = game;
    if (this.at && (clock > this.until || Math.hypot(this.at.x - you.at.x, this.at.z - you.at.z) < THERE))
      this.at = null;
    const at = this.at ?? (guide?.out ? guide.target : null);
    const far = at ? Math.hypot(at.x - you.at.x, at.z - you.at.z) : 0;
    if (!at || far < THERE) {
      box.hidden = true;
      return;
    }
    const terrain = this.at ? this.terrain : guide.ground.terrain;
    const picture = at.boat ? sign('sail') : at.good ? ware(at.good) : at.who ? portrait(at.who) : sign('pennant');
    if (picture !== this.#drawn) {
      this.#drawn = picture;
      box.innerHTML = `<i></i><span>${picture}</span>`;
    }
    const high = at.high ?? (at.who ? game.actors[at.who].figure.height + 0.7 : 1.5);
    const { x, y, w, h, behind } = game.eye.project({ x: at.x, y: terrain.floorAt(at.x, at.z) + high, z: at.z });
    const [right, bottom] = game.covered();
    // Below the note at the top, above the card at the bottom.
    const room = {
      left: 58,
      right: w - right - 58,
      top: h < 520 ? 92 : 138,
      bottom: h - bottom - (h < 520 ? 84 : 150),
    };
    const middle = { x: (room.left + room.right) / 2, y: (room.top + room.bottom) / 2 };
    let [dx, dy] = [x - middle.x, y - middle.y];
    if (behind) [dx, dy] = [-dx, Math.abs(dy) + h];
    // Seen from the middle, the place lies beyond the edge by this much.
    const over = Math.max(
      Math.abs(dx) / ((room.right - room.left) / 2),
      Math.abs(dy) / ((room.bottom - room.top) / 2),
      1,
    );
    const out = behind || over > 1;
    box.hidden = !this.at && clock > guide.until && (out || far > NEAR);
    if (box.hidden) return;
    box.classList.toggle('is-out', out);
    let [px, py] = [
      clamp(middle.x + dx / over, room.left, room.right),
      clamp(middle.y + dy / over, room.top, room.bottom),
    ];
    // The round map is no place for it.
    const map = game.guide?.corner;
    if (map && px < map.right + 34 && py > map.top - 34) {
      if (map.right + 34 - px < py - map.top + 34) px = map.right + 34;
      else py = map.top - 34;
    }
    box.style.translate = `${Math.round(px)}px ${Math.round(py)}px`;
    box.style.setProperty('--to', `${out ? Math.atan2(dy, dx) - Math.PI / 2 : 0}rad`);
  }
}
