/*
 * A small case for every day. Something has gone from the island, and one of those who live in its holes has it. Nobody
 * has done anything bad: they had a use for it. Three traces lie around. Each of them says one thing about whoever it was,
 * and only one of the four whose pictures hang on the board is all three of them.
 */
import type { ActionOf } from './actions.ts';
import type { Catalogue } from './catalogue.ts';
import { chance, pick, seedOf } from './chance.ts';
import { hasBrought } from './jetty.ts';
import type { CasesContent } from './schemas.ts';
import { ashore, bring, demand, earnStars, type Turn } from './turn.ts';
import type { World } from './world.ts';

/** So many pictures hang on the board, and so many traces lie around. */
export const [PICTURES, TRACES] = [4, 3];

export interface Case {
  /** What has gone. */
  thing: string;
  /** Who has it, by the hole they live in. */
  who: string;
  /** Whose pictures hang on the board, in this order. */
  pictures: string[];
  /** The first one lies where the thing has been. Whatever fits most of them comes first. */
  traces: { spot: string; trait: string }[];
  /** What the others have noticed: something that is true of whoever has it, and if possible nothing a trace tells. */
  heard: string;
}

/** Every choice of so many out of a list. */
function choices<T>(list: readonly T[], many: number): T[][] {
  if (!many) return [[]];
  return list.flatMap((one, n) => choices(list.slice(n + 1), many - 1).map((more) => [one, ...more]));
}

function shuffled<T>(list: readonly T[], roll: () => number): T[] {
  const left = [...list];
  return list.flatMap(() => left.splice(Math.floor(roll() * left.length), 1));
}

/**
 * All that a case about somebody can be made of: who else hangs on the board, and what the traces tell. Every trace rules
 * out at least one of the others, and all of them together leave nobody else.
 */
export function plotsFor({ suspects }: Pick<CasesContent, 'suspects'>, who: string) {
  const fits = (one: string, trait: string) => Boolean(suspects[one]?.is.includes(trait));
  const others = choices(
    Object.keys(suspects).filter((one) => one !== who),
    PICTURES - 1,
  );
  return choices(suspects[who]?.is ?? [], TRACES).flatMap((traits) =>
    others.flatMap((three) => {
      const isClear = !three.some((one) => traits.every((trait) => fits(one, trait)));
      return isClear && traits.every((trait) => !three.every((one) => fits(one, trait))) ? [{ three, traits }] : [];
    }),
  );
}

/** What comes up on a day: everything on the list once before anything comes again, and never the same twice in a row. */
function upOn<T>(list: readonly T[], day: number, seed: (round: number) => number): T {
  const order = (round: number) => shuffled(list, chance(seed(round)));
  const round = Math.floor(day / list.length);
  const now = order(round);
  if (round && now[0] === order(round - 1).at(-1)) now.splice(0, 2, now[1] as T, now[0] as T);
  return now[day % list.length] as T;
}

/** The case of the day, or undefined where there never is any, or nobody has put up a board to hang it on yet. */
export function caseAt(content: Catalogue, { seed, day, islands }: World, id: string): Case | undefined {
  const [about, island] = [content.islands[id], islands[id]];
  const cases = about?.cases;
  if (!cases || !island || (cases.after && !hasBrought(island, about, cases.after))) return undefined;
  const thing = upOn(cases.things, day, (round) => seedOf(seed, 'gone', id, round));
  const who = upOn(Object.keys(cases.suspects), day, (round) => seedOf(seed, 'who', id, round));
  const roll = chance(seedOf(seed, 'case', id, day));
  const { three, traits } = pick(roll, plotsFor(cases, who));
  const pictures = shuffled([who, ...three], roll);
  const many = (trait: string) => pictures.filter((one) => cases.suspects[one]?.is.includes(trait)).length;
  const others = cases.spots.filter((spot) => spot !== thing.spot);
  const spots = [thing.spot, ...shuffled(others, roll)];
  const untold = cases.suspects[who]?.is.filter((trait) => !traits.includes(trait)) ?? [];
  return {
    thing: thing.id,
    who,
    pictures,
    traces: traits.sort((a, b) => many(b) - many(a)).map((trait, n) => ({ spot: spots[n] as string, trait })),
    heard: pick(roll, untold.length ? untold : traits),
  };
}

/** Has somebody solved the case of today? */
export function hasSolved({ day, players }: World, who: string, id: string): boolean {
  return (players[who]?.cases[id]?.day ?? 0) >= day;
}

/** Which title so many cases are worth, or -1 where there is none yet. */
export function rankOf({ ranks }: Pick<CasesContent, 'ranks'>, solved: number): number {
  return ranks.findLastIndex((one) => one.cases <= solved);
}

/** Finds the thing with whoever has it. Everybody of a household solves the case of the day for themselves. */
export function solve(turn: Turn, { who }: ActionOf<'solve'>): void {
  const { id, about } = ashore(turn);
  const { by, content, news, player, world } = turn;
  const { cases } = about;
  const today = caseAt(content, world, id);
  demand(cases && today, 'unknown');
  const { solved: before = 0, day = 0 } = player.cases[id] ?? {};
  demand(day < world.day, 'over');
  demand(who === today.who, 'unknown');
  const solved = before + 1;
  player.cases[id] = { solved, day: world.day };
  const rank = cases.ranks.findIndex((one) => one.cases === solved);
  news.push({ what: 'solved', who: by, island: id, thing: today.thing, solved, rank: rank < 0 ? null : rank });
  bring(turn, cases.suspects[who]?.gives ?? {});
  earnStars(turn, by, cases.ranks[rank]?.stars ?? 0);
}
