/*
 * What one can do with a thing: { title, words, swap, buttons }, a sentence if one is needed, what it costs
 * and what comes of it, and the ways there are. Everything asks the rules first. signs() writes it on the thing
 * itself, card() on the card at the lower edge, for a small game that goes on.
 *
 * A way is { act, label, say, icon, ware, main, off, asks, tool }. say is the short word below its sign, ware a picture of
 * goods instead of an icon, mark a few letters. asks: it costs something or ends the day, so nobody does it by accident.
 * tool: 'can', 'basket' or 'bag:' and what is in it. One draws it over all that are to get something (strokes.js), and what
 * act says is only for whoever does not draw it.
 * told: title and words are what the thing has just said, and not what there is to know about it.
 */
import * as rules from '@wimpelbucht/rules/play';
import { roofless } from './goals.js';
import { burning } from './hearth.js';
import { dealsOf } from './panels.js';
import { row, sign, ware } from './pictures.js';
import { content, homeNow, store } from './store.js';
import { callsOf, count, nameOf, nights, text, toWhom } from './words.js';

/** What makes every plant grow faster. */
const [FEED] = Object.keys(content.start.feed);
/** plain: only the sign. aside: the way out, which the Enter key never takes. */
const button = ({ act, label, icon = null, main = false, off = false, plain = false, aside = false }) =>
  `<button type="button" class="${main ? 'main-button' : 'plain-button'}${plain ? ' is-round' : ''}${aside ? ' is-aside' : ''}" data-do="${act}"${off ? ' aria-disabled="true"' : ''}${plain ? ` aria-label="${label}" title="${label}"` : ''}>${icon ? sign(icon) : ''}${plain ? '' : `<span>${label}</span>`}</button>`;
/** A card from its parts. swap: [what goes in, what comes out]. */
export function card({ title = '', words = '', swap = null, buttons = [] }) {
  const said = title || words || swap;
  const deal = swap
    ? `<span class="swap">${row(swap[0], { need: true, seek: true })}${swap[1] ? `<svg viewBox="0 0 24 16" aria-hidden="true"><path d="M2 8h18m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>${row(swap[1])}` : ''}</span>`
    : '';
  return `${said ? `<div class="offer">${title ? `<b>${title}</b>` : ''}${words ? `<p>${words}</p>` : ''}${deal}</div>` : ''}${buttons.length ? `<div class="deeds">${buttons.map(button).join('')}</div>` : ''}`;
}
const quote = (note) => `„${note}“`;

/* ------------------------------------------------------------------ on the thing itself */

/** What a click on the thing itself does: the obvious way, if it is free and there is no doubt which one it is. */
export function wayOf({ swap = null, buttons = [] }) {
  const mains = buttons.filter(({ main }) => main);
  const way = buttons.length === 1 ? buttons[0] : mains.length === 1 ? mains[0] : null;
  return way && !way.off && !way.asks && !swap ? way : null;
}
/** Is there a tool among the signs that one can draw over the plants? */
export const hasTools = ({ buttons = [] }) => buttons.some(({ tool }) => tool);
/**
 * Whatever has only one way needs no sign, because a click does it. There are signs where one has a choice, where one has
 * to see the price first, and where a tool lies. ground: a click only means to walk there, so there even a single way is
 * offered.
 */
export const isChoice = (offer, ground = false) =>
  offer.buttons?.length > 1 || (offer.buttons?.length === 1 && (ground || hasTools(offer) || !wayOf(offer)));
const round = ({
  act,
  label,
  say = label,
  icon = null,
  ware: good = null,
  mark = '',
  main = false,
  off = false,
  tool = null,
}) =>
  `<button type="button" class="option${main ? ' is-main' : ''}${tool ? ` is-tool is-${tool.split(':')[0]}` : ''}" data-do="${act}"${tool ? ` data-tool="${tool}"` : ''}${off ? ' aria-disabled="true"' : ''} aria-label="${label}"${tool ? '' : ` title="${label}"`}><i>${mark || (good ? ware(good) : sign(icon ?? 'hand'))}</i><span>${say}</span></button>`;
/** One way is only a word. Several, or one that has its price, are round signs. */
export function signs({ title = '', words = '', swap = null, buttons = [] }) {
  const said = title || words || swap;
  const deal = swap
    ? `<span class="swap">${row(swap[0], { need: true, seek: true })}${swap[1] ? `<svg viewBox="0 0 24 16" aria-hidden="true"><path d="M2 8h18m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>${row(swap[1])}` : ''}</span>`
    : '';
  const [one] = buttons;
  const single = buttons.length === 1 && !one.tool && wayOf({ swap, buttons });
  const ways = single
    ? `<button type="button" class="word" data-do="${one.act}">${one.label}</button>`
    : buttons.length
      ? `<div class="options">${buttons.map(round).join('')}</div>`
      : '';
  return `${said ? `<div class="offer">${title ? `<b>${title}</b>` : ''}${words ? `<p>${words}</p>` : ''}${deal}</div>` : ''}${ways}`;
}

/* ------------------------------------------------------------------ doors */

/** way: the door one stands at, if there are several. */
export function atDoor(who, way) {
  if (!who)
    return {
      title: 'Hier wohnt noch niemand.',
      buttons: [{ act: 'board', label: 'Wer zieht ein?', icon: 'board', main: true }],
    };
  // Whoever belongs to the household comes and goes.
  if (!content.cast[who])
    return {
      buttons: [{ act: `visit:${who}:${way}`, label: `Zu ${toWhom(who)} reingehen`, icon: 'door', main: true }],
    };
  const { island, place, habit, asleep } = rules.whereabouts(content, store.world, who) ?? {};
  const title = `Zettel an der Tür von ${toWhom(who)}`;
  // A house can wait for somebody who has never come home yet.
  const later = content.moved[who];
  if (later?.island === store.me.at && !hasMoved(who)) return { title, words: quote(text(later).empty) };
  const lines = text(homeNow(who));
  if (asleep)
    return {
      title: `${nameOf(who)} schläft.`,
      words: 'Abgeschlossen ist hier nie.',
      buttons: [{ act: `visit:${who}:${way}`, label: 'Leise reingehen', icon: 'door', main: true }],
    };
  if (place === 'inside')
    return { buttons: [{ act: `visit:${who}:${way}`, label: `Bei ${toWhom(who)} klopfen`, icon: 'door', main: true }] };
  const feast =
    island === store.me.at
      ? 'Bin beim Fest. Unten am Strand. Komm auch!'
      : `Bin zum Fest gefahren, ${callsOf(island).to}. Komm auch!`;
  return {
    title,
    words: quote(
      place === 'outside' ? (lines.habits?.[habit] ?? (habit === rules.FEAST ? feast : lines.out)) : lines.away,
    ),
  };
}

/** Somebody has found home at last, and does not live where they used to any more. */
export const hasMoved = (who) => Boolean(rules.movedOf(content, store.world, who));
/** What hangs there now, where they used to live. */
export const atOldHome = (who) => ({ title: `Zettel von ${toWhom(who)}`, words: quote(text(content.moved[who]).left) });

export function atHome(way) {
  const bed = { act: 'sleep', label: 'Schlafen', icon: 'moon', plain: true, asks: true };
  if (roofless()) {
    const why = (tiles) => ({
      act: `roof:${tiles}`,
      asks: true,
      ware: tiles === 'reet' ? 'reed' : 'tile',
      off: tiles === 'reet' ? (store.reach.reed ?? 0) < 6 : (store.reach.tile ?? 0) < 8,
    });
    return {
      title: 'Deine Kiste hat noch kein Dach.',
      buttons: [
        { ...why('reet'), label: 'Aus 6 Schilf', icon: 'build', main: !why('reet').off },
        { ...why('beere'), label: 'Aus 8 Ziegeln', icon: 'build', main: !why('beere').off },
        bed,
      ],
    };
  }
  return {
    buttons: [
      { act: `home:${way}`, label: 'Reingehen', icon: 'door', main: true },
      { act: 'build', label: 'Umbauen', icon: 'build' },
      bed,
    ],
  };
}

/* ------------------------------------------------------------------ plots */

const more = (n) => ({ act: `plot:${n}`, label: 'Mehr', icon: 'list', plain: true });

function atField(n, use) {
  const crops = Object.values(content.crops).filter((crop) => rules.suits(crop.only, store.me.at));
  if (!use.crop) {
    const buttons = crops.map((crop) => {
      const off = !store.can({ do: 'sow', plot: n, crop: crop.id });
      return {
        act: `sow:${n}:${crop.id}`,
        label: `${text(crop).name} säen`,
        say: text(crop).name,
        ware: Object.keys(crop.gives)[0],
        main: true,
        off,
        tool: off ? null : `bag:${crop.id}`,
      };
    });
    const [crop] = crops;
    return { ...(crop?.seed ? { swap: [{ [crop.seed]: 1 }] } : {}), buttons: [...buttons, more(n)] };
  }
  const crop = content.crops[use.crop];
  if (rules.ripeRows(content, use).length) {
    const label = use.reaped ? 'Weiter ernten' : `${count(...Object.entries(rules.harvestOf(use, crop))[0])} ernten`;
    return {
      title: `${text(crop).name} ist reif.`,
      buttons: [{ act: `harvest:${n}`, label, say: 'Ernten', icon: 'basket', main: true, tool: 'basket' }, more(n)],
    };
  }
  const feed = { act: `feed:${n}`, label: 'Düngen', ware: FEED };
  const offers = !use.fed && (store.reach[FEED] ?? 0) > 0 ? [feed] : [];
  const dry = rules.dryRows(content, use).length;
  if (dry)
    return {
      buttons: [
        {
          act: `water:${n}`,
          label: dry < rules.ROWS ? 'Weiter gießen' : 'Gießen',
          say: 'Gießen',
          icon: 'can',
          main: true,
          tool: 'can',
        },
        ...offers,
        more(n),
      ],
    };
  return { title: `${text(crop).name}: ${nights(crop.days - use.grown)}.`, buttons: [...offers, more(n)] };
}
function atWorkshop(n, use) {
  const craft = content.crafts[use.craft];
  const left = rules.goesLeft(content, store.world, store.isle, use, store.by);
  const { verb } = text(craft);
  if (!left) return { title: `${text(craft).name}: Für heute ist Feierabend.`, buttons: [more(n)] };
  const [need, have] = Object.entries(craft.takes).map(([good, k]) => [k, store.reach[good] ?? 0])[0];
  const most = Math.min(left, Math.floor(have / need));
  const buttons = [{ act: `make:${n}:1`, label: verb, ware: Object.keys(craft.gives)[0], main: true, off: !most }];
  if (most > 1) buttons.push({ act: `make:${n}:${most}`, label: `${most} Mal`, mark: `${most}×` });
  return { swap: [craft.takes, craft.gives], buttons: [...buttons, more(n)] };
}
export function atPlot(n) {
  const { owner, use } = store.isle.plots[n];
  if (owner && owner !== store.by) return { title: 'Dieser Platz gehört jemand anderem.' };
  if (!use) return { buttons: [{ act: `plot:${n}`, label: 'Hier bauen', icon: 'build', main: true }] };
  if (use.kind === 'field') return atField(n, use);
  return atWorkshop(n, use);
}

/* ------------------------------------------------------------------ people and trade */

const givesTo = (who) => !store.me.gave.includes(who) && Object.values(store.reach).some((n) => n > 0);
/** Whoever sleeps finds in the morning what one leaves there. guest: they do not live here. */
export const atSleeper = (who, { guest = false } = {}) => ({
  title: `${nameOf(who)} schläft.`,
  buttons: !guest && givesTo(who) ? [{ act: `gift:${who}`, label: 'Etwas dalassen', icon: 'gift', main: true }] : [],
});
/** fresh: they have something to tell that has not been heard today. guest: they do not live here. more: what else one can do. */
export function atPerson(who, { fresh = true, trade = null, guest = false, more = [] } = {}) {
  const gifts = !guest && givesTo(who);
  const buttons = [
    { act: `talk:${who}`, label: `Mit ${toWhom(who)} reden`, say: 'Reden', icon: 'talk', main: fresh || !trade },
  ];
  if (trade) buttons.push(trade);
  buttons.push(...more);
  if (gifts) buttons.push({ act: `gift:${who}`, label: 'Etwas schenken', say: 'Schenken', icon: 'gift', plain: true });
  return { buttons };
}
/** How often something can still be swapped today, and how often one could pay for it. */
export function swaps(deal) {
  const left = rules.tradesLeft(store.world, store.isle, deal, store.by);
  return {
    left,
    most: Math.min(left, ...Object.entries(deal.takes).map(([good, n]) => Math.floor((store.reach[good] ?? 0) / n))),
  };
}
/** Something is swapped here, a few times a day. */
export function atTrade(id, label, icon = null) {
  const deal = store.trades.find((one) => one.id === id);
  const { left, most } = swaps(deal);
  if (left < 1) return { title: 'Für heute ist Schluss. Morgen geht der Tausch weiter.' };
  const buttons = [{ act: `trade:${id}:1`, label, icon: icon ?? 'crate', main: true, off: !most }];
  if (most > 1) buttons.push({ act: `trade:${id}:${most}`, label: `${most} Mal`, mark: `${most}×` });
  return { words: text(deal).text, swap: [deal.takes, deal.gives], buttons };
}
/** Bolle's oven: a card as long as he bakes one thing, else a list of what he makes of it. */
export function atOven() {
  const deals = dealsOf('bolle');
  if (deals.length < 2) return atTrade('oven', 'Backen lassen', 'oven');
  const best = deals.find((deal) => deal.id !== 'oven' && swaps(deal).most > 0);
  return {
    ...(best ? { words: text(best).text } : {}),
    buttons: [{ act: 'bake', label: 'Bolles Backliste', icon: 'oven', main: true }],
  };
}
/**
 * A place to sit: { key, swing }. sits: one already does. fire: it is beside one. Whoever sits can wait there for the
 * evening, unless rests is false.
 */
export function atSeat({ key, swing = null, podium = false }, { sits = false, fire = false, rests = true } = {}) {
  const [label, icon] = swing ? ['Schaukeln', 'swings'] : podium ? ['Aufs Treppchen', 'podium'] : ['Hinsetzen', 'sit'];
  if (!sits) return { buttons: [{ act: `sit:${key}`, label, icon, main: true }] };
  const phase = rules.phaseOf(content, store.world);
  const late =
    fire && burning(content, store.world).lit ? 'Am Feuer sitzen, bis es Nacht ist' : 'Bis in die Nacht sitzen';
  const until = [
    ['evening', 'Bis zum Abend sitzen', 'sun', 'Bis abends'],
    ['night', late, 'moon', 'Bis nachts'],
  ].slice(phase === 'day' ? 0 : 1);
  const up = { act: 'rise', label: 'Aufstehen', icon: 'stand', plain: true };
  if (!rests) return { buttons: [{ ...up, main: true }] };
  if (phase === 'night')
    return { words: 'Später wird es heute nicht mehr. Die Sterne sind schon alle da.', buttons: [up] };
  return {
    buttons: [
      ...until.map(([id, label, icon, say]) => ({ act: `rest:${id}`, label, say, icon, asks: true })),
      { ...up, main: true },
    ],
  };
}
