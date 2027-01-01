/* What all tests need: the real content, a world with somebody in it, and short words for doing things. */
import { fileURLToPath } from 'node:url';
import { readContent } from '../src/files.ts';
import {
  type Action,
  apply,
  type Catalogue,
  type ChartOffer,
  type News,
  newWorld,
  type Reason,
  ROWS,
  type World,
} from '../src/index.ts';

const folder = (name: string) => fileURLToPath(new URL(`../../../${name}`, import.meta.url));
export const content: Catalogue = readContent(folder('content'), folder('packs'));

/** The same content under a clear sky, so that a test about a field is not about the weather. */
export const weather = (kind: 'sun' | 'rain' | 'wind' | 'fog'): Catalogue => ({
  ...content,
  calendar: {
    ...content.calendar,
    weather: { spring: { [kind]: 1 }, summer: { [kind]: 1 }, autumn: { [kind]: 1 }, winter: { [kind]: 1 } },
  },
});
const clear = weather('sun');

/** The same content with sea charts on the table: one to be saved up for, and one that waits for a later game. */
export const withCharts = (from: Catalogue, ...charts: readonly Partial<ChartOffer>[]): Catalogue => ({
  ...from,
  charts: charts.map((one, n) => ({
    id: `chart${n}`,
    stars: 15,
    texts: { de: { name: 'Eine Insel', about: 'Niemand weiß, was es dort gibt.' } },
    ...one,
  })),
});

/** A world and the people in it. Every deed answers with what happened or throws the reason why not. */
export class Table {
  world: World;
  readonly content: Catalogue;

  constructor(names: readonly string[] = ['mia'], from: Catalogue = clear) {
    this.content = from;
    this.world = newWorld(from, 7);
    for (const name of names) this.do({ do: 'come' }, name);
  }

  do(action: Action, by = 'mia'): News[] {
    const outcome = apply(this.content, this.world, by, action);
    if (!outcome.ok) throw new Error(`${action.do}: ${outcome.reason} ${JSON.stringify(outcome.goods ?? {})}`);
    this.world = outcome.world;
    return outcome.news;
  }
  /** The reason why something does not work, or null if it does. Nothing happens either way. */
  why(action: Action, by = 'mia'): Reason | null {
    const outcome = apply(this.content, this.world, by, action);
    return outcome.ok ? null : outcome.reason;
  }

  get bay() {
    return this.at('bay');
  }
  get norway() {
    return this.at('norway');
  }
  at(id: string) {
    const island = this.world.islands[id];
    if (!island) throw new Error(`There is no island ${id}.`);
    return island;
  }
  who(name = 'mia') {
    const player = this.world.players[name];
    if (!player) throw new Error(`Nobody is called ${name}.`);
    return player;
  }

  /** Fills the store at home, so that a test can start in the middle. */
  give(goods: Record<string, number>, island = 'bay'): this {
    for (const [good, count] of Object.entries(goods)) {
      const { store } = this.at(island);
      store[good] = (store[good] ?? 0) + count;
    }
    return this;
  }
  /** Waters a whole field, one row after the other. */
  water(plot: number, by = 'mia'): void {
    for (let row = 0; row < ROWS; row += 1) this.do({ do: 'water', plot, row }, by);
  }
  /** Reaps it the same way. */
  reap(plot: number, by = 'mia'): void {
    for (let row = 0; row < ROWS; row += 1) this.do({ do: 'harvest', plot, row }, by);
  }
  sleep(...names: string[]): News[] {
    return (names.length ? names : ['mia']).flatMap((name) => this.do({ do: 'sleep' }, name));
  }
  sail(to: string, by = 'mia', crew: string | null = null): void {
    this.do({ do: 'sail', crew }, by);
    this.do({ do: 'land', at: to }, by);
  }
}
