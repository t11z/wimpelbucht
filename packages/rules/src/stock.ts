/** How much there is of what. What is not named is not there. */
export type Stock = Record<string, number>;

export const amount = (stock: Stock, good: string): number => stock[good] ?? 0;

export const isEmpty = (stock: Stock): boolean => Object.values(stock).every((n) => n <= 0);

/** Adds to a stock in place. */
export function plus(stock: Stock, more: Stock, times = 1): Stock {
  for (const [good, count] of Object.entries(more)) set(stock, good, amount(stock, good) + count * times);
  return stock;
}

/** Takes from a stock in place. Whoever calls this has made sure that enough is there. */
export function minus(stock: Stock, less: Stock, times = 1): Stock {
  return plus(stock, less, -times);
}

function set(stock: Stock, good: string, count: number): void {
  if (count < 0) throw new Error(`There is not that much ${good}.`);
  if (count === 0) delete stock[good];
  else stock[good] = count;
}

export const times = (stock: Stock, n: number): Stock => plus({}, stock, n);

export const sum = (...stocks: Stock[]): Stock => stocks.reduce((all, stock) => plus(all, stock), {});

/** What is missing of a cost, or null if nothing is. */
export function lacking(have: Stock, cost: Stock): Stock | null {
  const out: Stock = {};
  for (const [good, count] of Object.entries(cost))
    if (count > amount(have, good)) out[good] = count - amount(have, good);
  return isEmpty(out) ? null : out;
}

/** What has to be paid and what comes back when one thing becomes another. */
export function change(from: Stock, to: Stock): { due: Stock; back: Stock } {
  return { due: lacking(from, to) ?? {}, back: lacking(to, from) ?? {} };
}
