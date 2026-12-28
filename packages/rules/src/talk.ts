import type { Talk } from './schemas.ts';

/** Something new if there is anything new, else what was told the longest time ago. */
export const freshest = (heard: readonly string[], keys: readonly string[]): string | undefined =>
  keys.toSorted((a, b) => heard.indexOf(a) - heard.indexOf(b))[0];

/** How a talk went. */
export interface Heard {
  /** The bubbles in the order in which they were read. */
  path: string[];
  notes: string[];
  /** Broken off before anything came of it. */
  stopped: boolean;
}

/** Follows a talk with the answers that were given, by number from 0. Null if they do not fit the talk. */
export function hear(talk: Talk, answers: readonly number[], known: readonly string[] = []): Heard | null {
  const heard: Heard = { path: [], notes: [], stopped: false };
  const left = [...answers];
  let at: string | undefined = 'begin';
  while (at !== undefined) {
    const node: Talk[string] | undefined = talk[at];
    if (!node || heard.path.includes(at)) return null;
    heard.path.push(at);
    if (node.note) heard.notes.push(node.note);
    if (node.stop) heard.stopped = true;
    if (node.ask) {
      at = node.ask[left.shift() ?? -1];
      if (at === undefined) return null;
    } else at = after(node, [...known, ...heard.notes]);
  }
  return left.length ? null : heard;
}

/** The next bubble where there is nothing to answer. */
export function after(node: Talk[string], known: readonly string[]): string | undefined {
  return Object.entries(node.noted ?? {}).find(([note]) => known.includes(note))?.[1] ?? node.go;
}

/** All bubbles that can follow one. */
export const nextOf = (node: Talk[string]): string[] => [
  ...(node.ask ?? []),
  ...Object.values(node.noted ?? {}),
  ...(node.go === undefined ? [] : [node.go]),
];

/** The bubbles on the longest way through a talk. */
export function longest(talk: Talk): number {
  const known = new Map<string, number>();
  const from = (at: string): number => {
    const node = talk[at];
    if (!node) return 0;
    const seen = known.get(at);
    if (seen !== undefined) return seen;
    known.set(at, 0);
    const long = 1 + Math.max(0, ...nextOf(node).map(from));
    known.set(at, long);
    return long;
  };
  return from('begin');
}
