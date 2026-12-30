/*
 * What everything looks like that comes with a pack, by its kind and its name. It is data and nothing else: draw.js makes
 * something of it that one can see, and whoever wants to know how a thing is held or used asks here. The page knows the
 * packs that ship with the game. What a household has besides them comes from its server.
 */
import { packs } from 'virtual:packs';
import { opened } from '../door/opened.js';

const KINDS = ['goods', 'crops', 'crafts', 'sources', 'pieces', 'islands', 'rooms', 'slides', 'cast', 'quests'];
export const art = Object.fromEntries(KINDS.map((kind) => [kind, {}]));

/** Takes in what a pack looks like. Its tones and its things are its own, so everything keeps those of its pack. */
export function learn({ art: { tones, things, ...own } }) {
  for (const kind of KINDS)
    for (const [id, one] of Object.entries(own[kind])) art[kind][id] = { ...one, tones, things };
}
for (const pack of [...packs, ...opened.looks]) learn(pack);
