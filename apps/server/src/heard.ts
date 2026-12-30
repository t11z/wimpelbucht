import { FORMAT, manifestSchema } from '@wimpelbucht/packs';
import {
  HEAVIEST,
  type Notice,
  type Parcel,
  type Publisher,
  type Read,
  read,
  Worthless,
} from '@wimpelbucht/packs/post';
import { type ChartOffer, LANGUAGES } from '@wimpelbucht/rules';
import type { Db } from './db.ts';
import * as store from './store.ts';

/* What the server has heard about packs that it does not have. */

/** What counted until now. The game may have been given other keys since, and then it does not count any more. */
export function heardBefore(notice: string | null, { trust }: Publisher): Read | null {
  try {
    return notice === null ? null : read(notice, trust);
  } catch (error) {
    if (error instanceof Worthless) return null;
    throw error;
  }
}

/** What to keep of a notice. Of the changes of keys only those that counted, so that they lead to the same keys again. */
export const toKeep = ({ trust, notice }: Read): string =>
  JSON.stringify({ changes: [...(trust.changes ?? [])], list: notice.list } satisfies Notice);

/** Whether this version of the game cannot even open the pack. */
export const isForLater = ({ format, size }: Parcel): boolean => format > FORMAT || size > HEAVIEST.parcel;

/**
 * The sea charts of packs that need an update of the game. They lie on the table all the same, so that somebody asks for it.
 * What is said about them may come from a much later version, so it is only shown if it looks like something one can show.
 */
export function chartsForLater(db: Db, publishers: readonly Publisher[]): ChartOffer[] {
  const heard = publishers.map((one) => heardBefore(store.readPublisher(db, one.id).notice, one));
  return heard
    .flatMap((one) => one?.list.packs ?? [])
    .flatMap((parcel) => {
      const { id, chart, texts } = parcel;
      if (!chart || !isForLater(parcel)) return [];
      const known = Object.fromEntries(LANGUAGES.map((language) => [language, texts[language]]));
      const said = manifestSchema.shape.texts.safeParse(known);
      return said.success ? [{ id, stars: chart.stars, late: true, texts: said.data }] : [];
    });
}
