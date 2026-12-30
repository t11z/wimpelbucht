/*
 * What the household saves up for, as the table on the beach, its card, the note with the next idea and the map want to
 * know it. What it costs and who has thrown in how much is up to the rules (jars.ts there).
 */
import * as rules from '@wimpelbucht/rules/play';
import { content, store } from './store.js';
import { text } from './words.js';

/** So many charts lie side by side on the table. */
const ROOM = 4;

const isPaid = (id) => Object.hasOwn(store.world.charts, id);

/** A chart as it lies there: what it costs, how many stars are in its jar, and whether that is all of them. */
function chartOf(offer) {
  const { id, late = false } = offer;
  const { jars, charts } = store.world;
  const paid = isPaid(id);
  const price = paid ? rules.starsIn({ stars: charts[id] }) : rules.priceOf(offer, store.world);
  return { id, late, paid, price, stars: paid ? price : rules.starsIn(jars[id]), ...text(offer) };
}
/** Everything one can save up for, and what has just been paid for, as long as its pack is still on the way. */
export function offered() {
  const open = rules.chartsFor(content, store.world);
  const { packs } = store.world;
  return content.charts.filter((one) => open.includes(one) || (isPaid(one.id) && !packs.includes(one.id))).map(chartOf);
}
/** What of it lies on the table. Where there is not enough room for all of them, those come first that somebody saves up for. */
export function onTable() {
  const all = offered();
  if (all.length <= ROOM) return all;
  const first = [...all].sort((a, b) => Boolean(b.stars) - Boolean(a.stars)).slice(0, ROOM);
  return all.filter((one) => first.includes(one));
}
/** The charts that belong to the household. */
export const bought = () => content.charts.filter(({ id }) => isPaid(id)).map(chartOf);
/** Is there a table at all? It has come with the first chart, and stays. Nothing comes to the bay one only looks around in. */
export const isOpen = () => !store.probing && (offered().length > 0 || Object.keys(store.world.charts).length > 0);

/** Who has thrown in how many stars, whoever has given the most first. Those who do not play here any more have no name. */
export const saversOf = (id) =>
  Object.entries(store.world.charts[id] ?? store.world.jars[id]?.stars ?? {})
    .filter(([who]) => store.world.players[who])
    .sort(([, a], [, b]) => b - a);

/** Is there a chart that one has not looked at yet? */
export const hasNews = () => isOpen() && offered().some(({ id }) => !store.self.seen.charts?.includes(id));
/** Nobody has to be told about these again. */
export function look() {
  store.self.seen.charts = content.charts.map(({ id }) => id);
  store.save();
}
