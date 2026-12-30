/*
 * Whoever comes along in a boat: who can be asked, what they say on the way, and what they think of the places they get
 * to. All of it stands in the content. Whoever has moved says some of it in a new way, and the rest as before.
 */
import * as rules from '@wimpelbucht/rules/play';
import { portrait } from '../game/pictures.js';
import { content, store } from '../game/store.js';
import { nameOf, text } from '../game/words.js';
import { escaped } from './bench.js';

/** What somebody says in a boat: first what is new since they moved, then what they brought along. Other players have none. */
function linesOf(who) {
  const one = Object.hasOwn(content.cast, who) ? text(content.cast[who]).aboard : null;
  if (!one) return [];
  const moved = rules.movedOf(content, store.world, who);
  return [...(moved ? [text(moved).aboard ?? {}] : []), one];
}

/** All the small remarks of somebody in a boat, or null for whoever never gets into one. */
export function aboardOf(who) {
  const lines = linesOf(who);
  return lines.length ? Object.assign({}, ...lines.reverse()) : null;
}

/**
 * What somebody thinks of an island: { sight, ashore, leaving, at }. at: what they say at the stops there, by their names.
 * The island itself knows best what suits its place, unless somebody has moved since then.
 */
export function thoughtsOf(who, island) {
  const lines = linesOf(who);
  const there = lines.map(({ islands }) => islands?.[island]);
  there.splice(-1, 0, text(content.islands[island]).crew[who]);
  const of = (what) => [...there, ...lines].find((one) => one?.[what])?.[what];
  return {
    sight: of('sight'),
    ashore: of('ashore'),
    leaving: of('leaving'),
    at: there.find((one) => Object.keys(one?.at ?? {}).length)?.at ?? {},
  };
}

/** Is somebody on this island for a visit, because a boat has brought them? */
export function visits(who, island) {
  const { island: at, place } = rules.whereabouts(content, store.world, who) ?? {};
  return at === island && place === 'along';
}

/** All who could come along from an island: whoever lives there, and then whoever happens to be there. */
export function askable(island) {
  const all = Object.values(content.cast).flatMap(({ id, sails }) => (sails ? [id] : []));
  const [living, staying] = [rules.homeOf, rules.whereabouts].map((where) =>
    all.filter((who) => where(content, store.world, who)?.island === island),
  );
  return [...new Set([...living, ...staying])];
}

/** Why somebody cannot come along today, or null. */
export const absent = (who) => store.why({ do: 'sail', crew: who });

/** Those who can be asked, one below the other. Each of them carries the verb "mate". */
export const mates = (all, chosen) =>
  `<div class="crew">${all
    .map((who) => {
      const off = absent(who);
      return `<button type="button" data-do="mate:${who}" aria-pressed="${who === chosen}"${off ? ' disabled' : ''}>${portrait(who)}<div><b>${escaped(nameOf(who))}</b><span>${off ? 'Ist heute unterwegs.' : escaped(aboardOf(who).why)}</span></div></button>`;
    })
    .join('')}</div>`;
