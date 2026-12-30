/*
 * Goods, islands, neighbours and stories. For whoever plays alone they come with the page, from the folder "content",
 * checked and in one piece. A household gets them from its server, because it may have more of them than others.
 */
import { content as own } from 'virtual:content';
import { opened } from './door/opened.js';

export const content = own ?? opened.content;

const LANGUAGE = 'de';
/** What something is called and says, in the language of the game. */
export const text = (thing) => thing.texts[LANGUAGE];
