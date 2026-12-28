/** Numbers that look random and are the same for the same seed. The rules know no other chance. */
export function chance(seed: number): () => number {
  let s = (Math.abs(Math.trunc(seed)) * 48271 + 11) % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** One seed out of several values, so that every player and every day draws lots of their own. */
export function seedOf(...parts: (string | number)[]): number {
  let hash = 2166136261;
  for (const letter of parts.join('|')) hash = Math.imul(hash ^ (letter.codePointAt(0) ?? 0), 16777619) >>> 0;
  return hash;
}

export function pick<T>(roll: () => number, list: readonly T[]): T {
  const found = list[Math.floor(roll() * list.length)];
  if (found === undefined) throw new Error('Nothing to pick from.');
  return found;
}
