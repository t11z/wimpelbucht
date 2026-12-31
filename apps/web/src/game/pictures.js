/* The small pictures of goods, crafts and signs, and the rows of costs that are made of them. */
import { SHEETS } from '../house/sheets.js';
import { art } from '../packs/art.js';
import { sketch } from '../packs/sketch.js';
import { isDrawn } from '../packs/wild.js';
import { flagIcon, INK } from '../voyage/paper.js';
import * as portraits from './portraits.js';
import { isTaken, shot, soon } from './shots.js';
import { content, store } from './store.js';
import { COLUMNS, KEYS } from './tray.js';
import { text } from './words.js';

/** A picture that somebody has just made, as an address, and the class for its place on the page. */
const fresh = (url, type) =>
  `<i class="pic ${type}" style="background-image:url(${url});background-size:contain;background-position:center"></i>`;
/** A picture out of one of the sheets, or null if there is none of this on it. */
function cut({ keys, cols }, key, type) {
  const n = keys.indexOf(key);
  if (n < 0) return null;
  const rows = Math.ceil(keys.length / cols);
  const far = (k, all) => (k / Math.max(1, all - 1)) * 100;
  return `<i class="pic ${type}" style="background-size:${cols}00% ${rows}00%;background-position:${far(n % cols, cols)}% ${far(Math.floor(n / cols), rows)}%"></i>`;
}
/** Drawn beforehand if it has always been there, and photographed by the game if it has come with a pack. */
const either = (sheet, type, kind) => (key) => cut(sheet, key, type) ?? fresh(shot(kind, key).url, type);
const WARES = { keys: KEYS, cols: COLUMNS };
/** A good. Its sheet also knows a field and a plot. */
export const ware = either(WARES, 'is-ware', 'good');
/** A workshop, which may be called like something that is made there. */
export const craft = either(WARES, 'is-ware', 'craft');
/** One of the houses there are plans of. */
export const house = either(SHEETS.bauten, 'is-bauten', 'house');
/** What has "gone" from an island in a case, or a "suspect", by the island and their name there. */
export const clue = (kind, island, name) => fresh(shot(kind, `${island}/${name}`).url, 'is-clue');
/** What hangs at a boat, and does something there. */
export const gear = (id) => fresh(shot('gear', id).url, 'is-gear');
/** Something for out of doors, a piece or a path. */
export const outdoor = either(SHEETS.draussen, 'is-draussen', 'piece');
/**
 * Somebody from the wild, as Okto has painted them. sketch: only the outline. Whoever has come with a pack is painted now, if
 * nobody has asked for them before, and until then their place stays empty.
 */
export function animal(id, { sketch = false } = {}) {
  const type = `pic is-tier${sketch ? ' is-sketch' : ''}`;
  if (isDrawn(id)) {
    const style = ({ url }) => `url(${url})`;
    if (isTaken('wild', id))
      return `<i class="${type} is-own" style="background-image:${style(shot('wild', id))}"></i>`;
    soon('wild', id).then((picture) => {
      for (const one of document.querySelectorAll(`[data-wild="${id}"]`)) one.style.backgroundImage = style(picture);
    });
    return `<i class="${type} is-own" data-wild="${id}"></i>`;
  }
  const { COLUMNS: wide, KEYS: all } = portraits;
  const n = all.indexOf(id);
  return `<i class="${type}" style="background-position:${((n % wide) / (wide - 1)) * 100}% ${(Math.floor(n / wide) / (Math.ceil(all.length / wide) - 1)) * 100}%"></i>`;
}
/** Whoever is not on the sheet, drawn once: by whom, and with what. */
const drawn = new Map();
const SIDE = 168;
/** Whoever has come with a pack has brought their picture along, and whoever belongs to the household is known by their pennant. */
function picture(who) {
  const shapes = art.cast[who]?.sign;
  const { flag } = store.link?.members[who]?.about ?? {};
  if (!shapes && !flag) return null;
  const key = JSON.stringify([who, flag]);
  if (!drawn.has(key)) {
    const canvas = Object.assign(document.createElement('canvas'), { width: SIDE, height: SIDE });
    const ctx = canvas.getContext('2d');
    ctx.scale(SIDE, SIDE);
    ctx.translate(0.5, 0.5);
    if (shapes) sketch(ctx, shapes, { ink: INK });
    else {
      ctx.translate(-0.24, 0.38);
      flagIcon(ctx, flag, 0.78);
    }
    drawn.set(key, canvas.toDataURL());
  }
  return drawn.get(key);
}
/** The face of somebody, as they are drawn. */
export function portrait(who) {
  const own = picture(who);
  return own ? fresh(own, 'is-bewohner') : (cut(SHEETS.bewohner, who, 'is-bewohner') ?? '');
}
const PIN =
  '<svg class="pin" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c4.700-5.200 7.300-8.600 7.300-12.300a7.300 7.300 0 0 0-14.600 0C4.700 13.400 7.300 16.800 12 22Z" fill="#E0527B" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="9.700" r="2.700" fill="#fff"/></svg>';
/**
 * Goods as a row: a picture and a number each. need: shows how much of it is there. seek: whatever is missing is a button,
 * and the map shows where one gets it. Not inside of another button.
 */
export function row(goods, { need = false, plus = '', seek = false } = {}) {
  const { reach } = store;
  return `<span class="goods">${Object.entries(goods)
    .map(([good, n]) => {
      const have = reach[good] ?? 0;
      const name = n === 1 ? text(content.goods[good]).one : text(content.goods[good]).many;
      const short = need && have < n;
      const inner = `${ware(good)}<b>${need ? `${Math.min(have, n)}<small>/${n}</small>` : `${plus}${n}`}</b>`;
      if (short && seek)
        return `<button type="button" class="ware is-short is-sought" data-do="seek:${good}:${n}" aria-label="${name}, ${have} von ${n}. Zeig mir auf der Karte, wo es das gibt" title="Wo gibt es das?">${inner}${PIN}</button>`;
      return `<span class="ware${short ? ' is-short' : ''}" title="${name}">${inner}</span>`;
    })
    .join('')}</span>`;
}

const line = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const SIGNS = {
  light: `<path d="M9 5.500a3 3 0 0 1 6 0" ${line}/><path d="M7 6.500h10l1 2.500H6Z" fill="#E0527B" stroke="currentColor" stroke-width="1.800" stroke-linejoin="round"/><path d="M7.500 9h9l-.8 9h-7.400Z" fill="#FFD24A" stroke="currentColor" stroke-width="1.800" stroke-linejoin="round"/><path d="M6.500 18h11v2.500h-11Z" fill="#E0527B" stroke="currentColor" stroke-width="1.800" stroke-linejoin="round"/><path d="M12 11.200c1.500 1.600 1.800 2.600 1.800 3.300a1.800 1.800 0 0 1-3.600 0c0-.7.3-1.700 1.800-3.300Z" fill="#fff" stroke="none"/><path d="M2.500 13h1.800m15.400 0h1.800" ${line}/>`,
  door: `<path d="M6 21V5.5Q6 3 8.5 3h7Q18 3 18 5.5V21Z" fill="#E0527B" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="15" cy="12.5" r="1.3" fill="#FFD24A"/><path d="M3.5 21h17" ${line}/>`,
  talk: `<path d="M4 5h16v11h-8l-4.5 4v-4H4Z" fill="#fff" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 9.2h8M8 12.4h5" ${line}/>`,
  gift: `<path d="M4 10h16v10.5H4Z" fill="#27BFB0" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3 7h18v3.6H3Z" fill="#8FE0D4" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 7v13.5M12 7C8 7 6.5 3 9 2.8c1.8 0 3 2.2 3 4.2 0-2 1.2-4.2 3-4.2 2.5.2 1 4.2-3 4.2Z" ${line}/>`,
  build: `<path d="m3.5 11.5 8.5-7.5 8.5 7.5" ${line}/><path d="M6 10.5V20h12v-9.5" fill="#FFD24A" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 12v5m-2.5-2.5h5" ${line}/>`,
  drop: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11Z" fill="#58B8E0" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  moon: '<path d="M19.5 14.5A8.5 8.5 0 1 1 10 4a7 7 0 0 0 9.5 10.5Z" fill="#FFD24A" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  sail: '<path d="M11 3v11H4.5Z" fill="#FFD24A" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M13.5 6.5 19 14h-5.5Z" fill="#FFF8EC" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3 17h18l-3 4H6Z" fill="#A56B42" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  crate: `<path d="M3.5 8h17v12h-17Z" fill="#DDA56A" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3.5 12h17M8 8v12m8-12v12" ${line}/><path d="M5.5 8 7 4h10l1.5 4" fill="#EBC493" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`,
  needle: `<path d="M7 3.5h10v3H7Zm0 14h10v3H7Z" fill="#DDA56A" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 6.5h8v11H8Z" fill="#E0527B" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 10h8M8 13.5h8" stroke="#fff" stroke-width="1.3"/>`,
  board: `<path d="M4 4h16v12H4Z" fill="#EBC493" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M7 7h4v4H7Zm6 0h4v5h-4Z" fill="#fff" stroke="currentColor" stroke-width="1.4"/><path d="M7 16v5m10-5v5" ${line}/>`,
  oven: '<path d="M4 21V11a8 8 0 0 1 16 0v10Z" fill="#E98A3A" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8.5 21v-6a3.5 3.5 0 0 1 7 0v6Z" fill="#54331D" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  design: `<path d="M4 21V9.200L6 7l2 2.200V21ZM16 21V9.200L18 7l2 2.200V21Z" fill="#fff" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M8 12.5h8M8 17.5h8" ${line}/><path d="M12 9.5V5.5" ${line}/><g fill="#E0527B" stroke="currentColor" stroke-width="1.200"><circle cx="12" cy="4.200" r="2.400"/></g>`,
  pot: `<path d="M8 5.5c-1.200-1 1-1.900 0-3m4 3c-1.200-1 1-1.900 0-3m4 3c-1.200-1 1-1.900 0-3" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/><path d="M4.500 10h15v7a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4Z" fill="#E0527B" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3 8.200h18M4.500 13H2.500m17 0h2" ${line}/>`,
  shut: `<path d="m6 6 12 12M18 6 6 18" ${line}/>`,
  out: `<path d="M10 4H5v16h5" ${line}/><path d="M10 12h10m-4-4 4 4-4 4" ${line}/>`,
  up: `<path d="M4 20h4v-4h4v-4h4V8h4" ${line}/><path d="M5 9.5V3.5m-2.6 2.6L5 3.5l2.6 2.6" ${line}/>`,
  down: `<path d="M4 8h4v4h4v4h4v4h4" ${line}/><path d="M18 3.5v6m-2.6-2.6L18 9.5l2.6-2.6" ${line}/>`,
  pennant:
    '<path d="M6 3v18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M7 4.5 20 9 7 13.5Z" fill="#FFD24A" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  sprout: `<path d="M12 21v-9" ${line}/><path d="M12 13C12 8 8.5 6 4 6c0 5 3.5 7 8 7Zm0-2c0-4.5 3-6.5 7.5-6.5 0 4.5-3 6.5-7.5 6.5Z" fill="#5DBB78" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`,
  book: `<path d="M12 6C9.5 4 6 3.800 3 4.5v14.5c3-.7 6.5-.5 9 1.5 2.5-2 6-2.200 9-1.5V4.5c-3-.7-6.5-.5-9 1.5Z" fill="#fff" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 6v14.5" ${line}/><circle cx="16.5" cy="11" r="2.200" fill="#E0527B"/><path d="M6 9h3M6 12.5h3" ${line}/>`,
  can: `<path d="M14 16.800 20.200 8" ${line}/><path d="m18 6.600 4 2.800" ${line}/><path d="M5.800 10.500C5.800 4.500 13.200 4.500 13.200 10.500" ${line}/><path d="M5 12.700H3.700A1.700 1.700 0 0 0 2 14.400v.8a2.400 2.400 0 0 0 3 2.300" ${line}/><path d="M4.800 10.500h9.400v8.700a1.500 1.500 0 0 1-1.500 1.500H6.300a1.500 1.500 0 0 1-1.500-1.500Z" fill="#FFD24A" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/>`,
  basket: `<path d="M5.800 11C5.800 2.300 18.200 2.300 18.200 11" ${line}/><path d="M3.200 11h17.600l-1.900 8.200a1.900 1.900 0 0 1-1.900 1.500H7a1.900 1.900 0 0 1-1.900-1.500Z" fill="#DDA56A" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M4.200 15.300h15.600M8.700 11.200l.9 9.300m5.700-9.300-.9 9.300" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"/>`,
  hand: `<path d="M12 21c-3.5 0-5-2-6.5-5L3.600 12.300c-.6-1.300 1-2.300 2-1.200L7.800 13.5V5.300a1.400 1.400 0 0 1 2.800 0V4a1.400 1.400 0 0 1 2.800 0v1.300a1.400 1.400 0 0 1 2.800 0V7a1.400 1.400 0 0 1 2.800 0v7.5c0 4-2.5 6.5-7 6.5Z" fill="#FFE3C2" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10.600 5.5V11m2.800-5.5V11m2.800-4v4.5" ${line}/>`,
  lure: `<path d="M12 2.5v8" ${line}/><circle cx="12" cy="15.5" r="5.300" fill="#E9B567" stroke="currentColor" stroke-width="2"/><g fill="currentColor"><circle cx="10" cy="14.200" r="1"/><circle cx="14" cy="14.200" r="1"/><circle cx="12" cy="17.600" r="1"/></g>`,
  knock: `<path d="M6.5 12.5V8.300a1.700 1.700 0 0 1 3.400 0V7.200a1.700 1.700 0 0 1 3.400 0v.8a1.700 1.700 0 0 1 3.400 0v5c0 3.400-2 5.5-5.100 5.5-2.800 0-5.100-1.700-5.100-6Z" fill="#FFE3C2" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9.900 8.5v3m3.400-3v3M19 4.5l1.600-1.600M20 8.5h2M15.5 3.300l.4-2M4 21.5h15" ${line}/>`,
  tune: `<path d="M9 17.500V6.200l10-2.400v11.200" ${line}/><path d="M9 9.700 19 7.300" ${line}/><ellipse cx="6.700" cy="17.600" rx="2.700" ry="2.200" fill="#E0527B" stroke="currentColor" stroke-width="1.900"/><ellipse cx="16.700" cy="15.200" rx="2.700" ry="2.200" fill="#27BFB0" stroke="currentColor" stroke-width="1.900"/>`,
  brush:
    '<path d="m13.5 13-2.700-2.700L18 3.200a1.900 1.900 0 0 1 2.700 2.700Z" fill="#DDA56A" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M10.400 11.200c2.300 0 3.300 2.5 2.300 4.6-1.300 2.900-4.900 4.6-9.700 4.200 2-1.200 1.900-2.600 2.300-4.5.6-2.700 2.400-4.300 5.100-4.300Z" fill="#8C9BF2" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  frame: `<path d="M2.5 4.5q9.5 2.600 19 0" ${line}/><path d="M5 6h14v14H5Z" fill="#fff" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 16.5c0-3 1.700-4.5 4-4.5s4 1.5 4 4.5Z" fill="#8C9BF2"/><circle cx="12" cy="9.700" r="1.900" fill="#FFD24A"/>`,
  feast: `<path d="M2 5q10 7.500 20 0" ${line}/><g stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="m4.300 7.200 4.100 1.700-3.200 4.600Z" fill="#E0527B"/><path d="M9.800 9.200h4.400L12 14.500Z" fill="#FFD24A"/><path d="m15.600 8.900 4.100-1.700-.9 6.300Z" fill="#27BFB0"/></g><path d="M6 18.500v.01M12 20v.01M18 18.500v.01" ${line}/>`,
  list: `<path d="M5 3h14v18H5Z" fill="#fff" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4" ${line}/>`,
};
const BULGE = 'M7 17.5a4 4 0 0 1-.6-7.95A5.2 5.2 0 0 1 16.4 8a4.8 4.8 0 0 1 1 9.5Z';
const cloud = (fill) =>
  `<path d="${BULGE}" fill="${fill}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`;
Object.assign(SIGNS, {
  sit: `<path d="M5 4.5h14v6H5Z" fill="#A9DD8C" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M3.5 11.5h17v3.4h-17Z" fill="#F6C98B" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M6 15v5m12-5v5" ${line}/>`,
  stand: `<path d="M12 15V4m-4.6 4.5L12 4l4.6 4.5" ${line}/><path d="M4 19.5h16" ${line}/>`,
  bed: `<path d="M3 11.5h18v5H3Z" fill="#27BFB0" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M5 11.5V9.300q0-1.300 1.300-1.300H10q1.300 0 1.300 1.300v2.200" fill="#fff" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3 5v14.500M21 11.5v8" ${line}/>`,
  vase: `<path d="M9.500 11h5l1.500 5.500a4.200 4.200 0 0 1-8 0Z" fill="#fff" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 11V7m-1.500 4L8.500 7.500m5 3.500 2-3.500" ${line}/><circle cx="12" cy="4.800" r="2.300" fill="#E0527B"/><circle cx="7.600" cy="6.200" r="1.900" fill="#FFD24A"/><circle cx="16.400" cy="6.200" r="1.900" fill="#8C9BF2"/><path d="M4 21h16" ${line}/>`,
  shelf: `<path d="M4 3h16v18H4Z" fill="#EBC493" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M4 12h16" ${line}/><path d="M7 5.500h2v6H7Z" fill="#E0527B"/><path d="M9.600 5.500h2v6h-2Z" fill="#27BFB0"/><path d="M12.200 6.500h2v5h-2Z" fill="#4F5FCC"/><circle cx="14.500" cy="17.300" r="2.600" fill="#F2943A"/><path d="M7 14.500h2v6H7Z" fill="#fff"/>`,
  chest: `<path d="M3.500 12h17v8h-17Z" fill="#C98A52" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M4.500 9.500C4.500 5.500 8 4 12 4s7.500 1.500 7.500 5.500Z" fill="#DDA56A" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M10.300 11h3.400v4.200h-3.400Z" fill="#FFD24A" stroke="currentColor" stroke-width="1.500" stroke-linejoin="round"/>`,
  wardrobe: `<path d="M5 3.500h14V19H5Z" fill="#A9B3F4" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 3.500V19M7 19v2m10-2v2" ${line}/><path d="M10 10.500v2.500m4-2.500v2.500" stroke="#FFD24A" stroke-width="2.200" stroke-linecap="round"/>`,
  duck: `<path d="M4 13.500c1.500 1 3.500.8 5-.3-1.700-1.200-2.500-2.500-2.500-4.200a4.300 4.300 0 0 1 8.600 0c0 1-.3 1.800-.8 2.600 2 .2 4-.4 5.700-1.800.5 6-2.700 9.200-8.500 9.200-4 0-6.800-1.900-7.500-5.500Z" fill="#FFD24A" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M6.600 8.300 3.200 9.600l3.600 1.500Z" fill="#F2943A" stroke="currentColor" stroke-width="1.500" stroke-linejoin="round"/><circle cx="9.700" cy="8.200" r="1.100" fill="currentColor"/>`,
  keys: `<path d="M3 5h18v14H3Z" fill="#fff" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M7.500 12v7m4.500-7v7m4.500-7v7" stroke="currentColor" stroke-width="1.600"/><path d="M6 5h3v7.500H6Zm4.500 0h3v7.500h-3ZM15 5h3v7.500h-3Z" fill="currentColor"/>`,
  nose: `<path d="M5 14.500q3 5.500 7 5.500t7-5.500" ${line}/><path d="M9.500 4c.5 3-2.800 5.200-2.800 8 0 2 1.900 2.800 3.200 1.800.8 1.500 3.400 1.500 4.200 0 1.300 1 3.200.2 3.200-1.800 0-2.800-3.300-5-2.800-8" fill="#FFE3C2" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/>`,
  leap: `<path d="M3.500 20.500v-7m5.700 7v-7m5.600 7v-7m5.700 7v-7M2 16.500h20" ${line}/><path d="M4 9.500C7.500 3 15 2.500 19 8.200m.6-4.400-.4 4.700-4.600-.6" ${line}/>`,
  blow: `<path d="M12 12c0-4.500 1.500-7.500 5-8 .5 3.500-1 6.500-5 8Zm0 0c4.500 0 7.500 1.500 8 5-3.500.5-6.500-1-8-5Zm0 0c0 4.500-1.500 7.500-5 8-.5-3.500 1-6.500 5-8Zm0 0c-4.500 0-7.500-1.500-8-5 3.500-.5 6.500 1 8 5Z" fill="#E0527B" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round"/><circle cx="12" cy="12" r="1.700" fill="#FFD24A" stroke="currentColor" stroke-width="1.200"/>`,
  bird: `<path d="M4 13.500c2.200.6 4-.4 5-2.200C10 9 11.500 7 14.500 7c2 0 3.300 1.200 3.600 2.800l2.900 1-2.900 1.200c-.2 4.500-3.200 7-7.100 7-3.700 0-6-2-7-5.500Z" fill="#A98566" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M13.500 12.500c1.900.8 3.500.5 4.500-.6-.2 4-2.700 6-6.300 6.100-.4-2.200.2-4.400 1.800-5.500Z" fill="#F0834A"/><circle cx="15.200" cy="9.700" r="1.100" fill="currentColor"/><path d="M10.500 19v2.500m3-2.800v2.800" ${line}/>`,
  wish: `<circle cx="12" cy="8.500" r="5.500" fill="#FFD24A" stroke="currentColor" stroke-width="1.900"/><path d="m12 5.200 1 2 2.200.3-1.600 1.500.4 2.200-2-1-2 1 .4-2.200L8.800 7.500l2.200-.3Z" fill="#fff"/><path d="M3 18.500q2.250-2 4.500 0t4.500 0 4.500 0 4.500 0" ${line}/>`,
  crab: `<path d="M5 13.500a7 5 0 0 1 14 0c0 2.800-3 4.500-7 4.500s-7-1.700-7-4.500Z" fill="#5F9E62" stroke="currentColor" stroke-width="1.900"/><path d="M5.500 11.500 3 8.500m0 0 .2-3.500m-.2 3.500 3-1.200M18.500 11.500 21 8.500m0 0-.2-3.500m.2 3.500-3-1.200M7 17.500l-2 2.500m12-2.500 2 2.500" ${line}/><circle cx="9.700" cy="12.500" r="1.200" fill="currentColor"/><circle cx="14.300" cy="12.500" r="1.200" fill="currentColor"/>`,
  wave: `<path d="M8 20.500c-2.500-1.500-3.500-4-3.200-7L3.500 9a1.400 1.400 0 0 1 2.600-.9L7.300 11 6.600 5.500a1.400 1.400 0 0 1 2.700-.5l1 5.400.4-6a1.400 1.400 0 0 1 2.800 0l.1 6.200 1.500-4.900a1.400 1.400 0 0 1 2.700.6L16.500 13c1-.8 2.600-.9 3.600.2-2 1-2.900 5-5.600 6.900-1.900 1.300-4.500 1.500-6.500.4Z" fill="#FFE3C2" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round"/><path d="M19.500 3.500c1.200.8 2 2 2.200 3.500" ${line}/>`,
  dance: `<path d="M12 21.500V4" ${line}/><path d="M12 4.500C8 7 5.500 10.500 5 16m7-11.500c4 2.500 6.500 6 7 11.500" fill="none" stroke="#E0527B" stroke-width="2.200" stroke-linecap="round"/><path d="M12 4.500C10 8 9 11 9 16.500m3-12c2 3.500 3 6.500 3 12" fill="none" stroke="#F0B32C" stroke-width="2.200" stroke-linecap="round"/><circle cx="12" cy="3.500" r="1.700" fill="#27BFB0" stroke="currentColor" stroke-width="1.400"/>`,
  swing: `<path d="M12 2.500v5" ${line}/><path d="M7 12.500a5 5 0 0 1 10 0c0 2.800-2 5-5 5s-5-2.200-5-5Z" fill="#F2943A" stroke="currentColor" stroke-width="1.900"/><path d="M12 7.500v10M12 17.500v3" ${line}/><path d="M3.500 9.500c-.8 2-.8 4 0 6m17-6c.8 2 .8 4 0 6" ${line}/>`,
  bell: `<path d="M6 16.500c1.500-1.500 1.500-3.500 1.500-6a4.500 4.500 0 0 1 9 0c0 2.500 0 4.500 1.500 6Z" fill="#FFD24A" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M12 6V3.500M10.300 19.500a1.800 1.800 0 0 0 3.400 0" ${line}/>`,
  tree: `<path d="M12 21.500v-8" ${line}/><path d="M12 2.500a5 5 0 0 1 4.600 3.200 4.600 4.600 0 0 1-.6 9H8a4.600 4.600 0 0 1-.6-9A5 5 0 0 1 12 2.500Z" fill="#5DBB78" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M2.500 17.500c.8 1 .8 2 0 3m19-3c-.8 1-.8 2 0 3" ${line}/>`,
  skip: `<path d="M2.500 19.500h19" stroke="#58B8E0" stroke-width="2.400" stroke-linecap="round"/><path d="M3 9c3-3.500 5.500-1 6.500 7.500C10.500 11 14 11 15 16.500c.6-3 3-3.500 4.500-1.500" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-dasharray="2.600 2.600"/><ellipse cx="19" cy="12.500" rx="2.900" ry="1.800" fill="#B4BBD2" stroke="currentColor" stroke-width="1.700" transform="rotate(18 19 12.500)"/>`,
  scope: `<path d="m3 14.500 11.500-7 2.500 4.200-11.500 7Z" fill="#C98A52" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="m14 6.500 4.500-2.700 3 5.200-4.500 2.700Z" fill="#FFD24A" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M11 15.500 8.500 21.500M11.500 15.500l3.500 6" ${line}/>`,
  cloth: `<path d="M4 5h16v14H4Z" fill="#D6EEFA" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="m8 15 8-8m-3.500 8.500 4-4" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/><path d="M3 21c2-2.500 4.500-2.500 6-1.200" ${line}/>`,
  sledge: `<path d="M3 9.500h13.500v3H3Z" fill="#DDA56A" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M5.500 12.500v4.500m8-4.500v4.500" ${line}/><path d="M2.500 17.500H17c3 0 4.500-2 4.500-4.300 0-2-1.300-3.200-2.700-3.200" fill="none" stroke="#E0527B" stroke-width="2.600" stroke-linecap="round"/><path d="M2.500 21.500h7m3 0h3" ${line}/><path d="M16.500 9.500 19 5.500" ${line}/>`,
  zip: `<path d="M2.500 4 21.500 8" ${line}/><path d="M11.500 7.500 6 14.500m5.500-7 6.500 7" ${line}/><circle cx="11.500" cy="5.900" r="2" fill="#FFD24A" stroke="currentColor" stroke-width="1.700"/><path d="M4.500 14.500h15c0 4.200-3.200 6.500-7.500 6.500s-7.500-2.300-7.500-6.500Z" fill="#DDA56A" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M8 17.500c1.300.8 6.700.8 8 0" ${line}/>`,
  pet: `<path d="M12 20.500C5.500 16 3 12.700 3 9.200a4.600 4.600 0 0 1 9-1.500 4.600 4.600 0 0 1 9 1.500c0 3.500-2.500 6.800-9 11.300Z" fill="#E0527B" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M6.500 9.200c0-1 .7-1.900 1.700-2.100" stroke="#fff" stroke-width="1.800" stroke-linecap="round" fill="none"/>`,
  feather: `<path d="M20.500 3.500C12 3.500 6.500 8 6.200 16.800 14.500 17.500 20.500 12 20.500 3.500Z" fill="#8FE0D4" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M16 8 3.500 20.500M12.500 11.500V8.200m-3 6.300V11.300m3 .2h3.600m-6.600 3h3.800" ${line}/>`,
  swings: `<path d="M3 3.500h18" ${line}/><path d="M8.500 3.500 4 15.500M18.500 3.500 14 15.500" ${line}/><path d="m2.500 14.200 13 2.600-.6 3-13-2.600Z" fill="#DDA56A" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M18 19.500c1.800-.9 3.100-2.300 3.900-4.200" ${line}/>`,
  podium: `<path d="M2.500 14.500H9v6H2.500Z" fill="#8C9BF2" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M15 16.500h6.500v4H15Z" fill="#E0527B" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M9 9.500h6v11H9Z" fill="#FFD24A" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="m10.700 13.400 1.500-1.200v5.300" ${line}/><path d="M12 2v3.500M6.800 4.200l1.900 2.300m8.500-2.300-1.900 2.300" ${line}/>`,
  cheer: `<circle cx="12" cy="9" r="3.600" fill="#F6C98B" stroke="currentColor" stroke-width="1.900"/><path d="M8.200 21.500v-5.500c0-1.600 1.200-2.600 2.600-2.600h2.400c1.400 0 2.600 1 2.600 2.600v5.500" fill="#27BFB0" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M8.400 15.500 4 6.500m11.600 9L20 6.500" ${line}/><path d="M3.200 3.200 3 3m18 0-.200.200M12 2.500v.100" ${line}/>`,
  ballot: `<path d="M7.500 3h9v9h-9Z" fill="#fff" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="m10 6 4 4m0-4-4 4" stroke="#E0527B" stroke-width="2.200" stroke-linecap="round"/><path d="M3.500 11.500h17v9h-17Z" fill="#8C9BF2" stroke="currentColor" stroke-width="1.900" stroke-linejoin="round"/><path d="M7.500 11.500h9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>`,
  next: `<path d="M5 12h13m-5-5 5 5-5 5" ${line}/>`,
  again: `<path d="M5.200 14.500a7 7 0 1 0 1.200-6.300" ${line}/><path d="M5.500 4v4.800h4.800" ${line}/>`,
  lamp: `<path d="M8 3.500h8l3 8.500H5Z" fill="#FFD24A" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 12v8.500M8 20.500h8M16 12v3.500" ${line}/>`,
  globe: `<circle cx="12" cy="10" r="6.500" fill="#6CBCEB" stroke="currentColor" stroke-width="1.8"/><path d="M8.500 6.500c1.800-.8 3.300.2 2.900 1.800-.4 1.500-2.500 1.200-3 2.900-1.700-.7-1.800-3.400.1-4.700Zm5 5.200c1.200-1.300 3-.9 3.300.3-.7 1.600-2 2.600-3.300 3Z" fill="#5DBB78"/><path d="M12 16.500v3.500M8 20.500h8" ${line}/>`,
  clock: `<circle cx="12" cy="12" r="8.500" fill="#fff" stroke="currentColor" stroke-width="2"/><path d="M12 7v5.200l3.400 2" ${line}/>`,
  roll: `<path d="M5 13.500a7 7 0 1 1 7 7" ${line}/><path d="m2.200 11.500 2.800 2.800 2.800-2.800" ${line}/><circle cx="12" cy="13.500" r="2.800" fill="#F7B48C" stroke="currentColor" stroke-width="1.700"/>`,
  sun: `<circle cx="12" cy="12" r="4.6" fill="#FFD24A" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.4v2.2m0 14.8v2.2M2.4 12h2.2m14.8 0h2.2M5.2 5.2l1.6 1.6m10.4 10.4 1.6 1.6m0-13.6-1.6 1.6M6.8 17.2l-1.6 1.6" ${line}/>`,
  cloud: cloud('#E6ECF8'),
  dusk: `<path d="M6.6 16a5.4 5.4 0 0 1 10.8 0Z" fill="#F2943A" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M2.5 16h19M5 20h14M12 4.5v2.600M4.700 8.700l1.900 1.700m12.700-1.700-1.900 1.700" ${line}/>`,
  rain: `<g transform="translate(0 -2.5)">${cloud('#C9D6EC')}</g><path d="m8 18-1 3m5.5-3-1 3m5.5-3-1 3" fill="none" stroke="#2F8FD0" stroke-width="2.2" stroke-linecap="round"/>`,
  wind: `<path d="M3 9.5h11.5a2.7 2.7 0 1 0-2.7-2.7M3 13.5h15.3a2.8 2.8 0 1 1-2.8 2.8M3 17.5h7.5" ${line}/>`,
  fog: `<g transform="translate(0 -3.5)">${cloud('#EEF2FA')}</g><path d="M4 17.5h13M7 21h13" ${line}/>`,
  snow: `<g transform="translate(0 -2.5)">${cloud('#E6ECF8')}</g><g fill="#4E8FD8"><circle cx="7.5" cy="19" r="1.5"/><circle cx="12.2" cy="21" r="1.5"/><circle cx="16.6" cy="18.8" r="1.5"/></g>`,
  spring: `<g fill="#F7A6C4" stroke="currentColor" stroke-width="1.5">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="12" cy="6.8" rx="3.1" ry="4" transform="rotate(${a} 12 12)"/>`).join('')}</g><circle cx="12" cy="12" r="2.7" fill="#FFD24A" stroke="currentColor" stroke-width="1.5"/>`,
  summer:
    '<path d="M4 12.5a8 8 0 0 1 16 0Z" fill="#E0527B" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 4.5c-2.6 2-3 5-3 8m3-8c2.6 2 3 5 3 8" stroke="#fff" stroke-width="1.7" fill="none"/><path d="M12 12.5V19a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  autumn:
    '<path d="M12 3c5 3 7 6.5 5.5 10.5C16.5 16.5 14 18 12 18s-4.5-1.5-5.5-4.5C5 9.5 7 6 12 3Z" fill="#EA8A35" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 8v13.5m0-8 3-2.5m-3 5-3-2.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  winter: `<path d="M12 3v18M4.2 7.5l15.6 9m0-9-15.6 9" ${line}/><path d="m9.7 4.6 2.3 2 2.3-2m-4.6 14.8 2.3-2 2.3 2M4.7 10.7l2.9-1-.6-3m12.3 10.6-2.9-1-.6 3.1M4.7 13.3l2.9 1-.6 3m12.3-6.6-2.9-1 .6-3" fill="none" stroke="#4E8FD8" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`,
});
/** The colour of each season on the calendar. */
export const SEASON_TONES = { spring: '#F28AAA', summer: '#F2B02A', autumn: '#E2763A', winter: '#5E9FE0' };
/** The sign for some weather on an island. Where it never gets light, nobody has seen the sun yet. */
export const skyOf = (island, weather) => (weather === 'sun' && art.islands[island]?.night ? 'moon' : weather);
/** A leaf of the calendar with the day on it, and the weather in its corner. */
export const sheetOf = (season, date, weather) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z" fill="#fff"/><path d="M3.5 9V6.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2V9Z" fill="${SEASON_TONES[season]}"/><path d="M3.5 6.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2ZM8 2.8V6m8-3.2V6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><text x="12" y="18.3" text-anchor="middle" font-size="9.5" font-weight="800" font-family="var(--display)" fill="currentColor">${date}</text></svg><i class="corner">${sign(weather)}</i>`;
export const sign = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${SIGNS[name]}</svg>`;
