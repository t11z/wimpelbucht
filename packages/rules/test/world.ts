/* What all tests need: the real content, a world with somebody in it, and short words for doing things. */
import { fileURLToPath } from 'node:url';
import { readContent } from '../src/files.ts';
import { type Action, apply, type Catalogue, type News, newWorld, type Reason, type World } from '../src/index.ts';

export const content: Catalogue = readContent(fileURLToPath(new URL('../../../content', import.meta.url)));

/** A world and the people in it. Every deed answers with what happened or throws the reason why not. */
export class Table {
  world: World;
  readonly content: Catalogue;

  constructor(names: readonly string[] = ['mia'], from: Catalogue = content) {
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
  sleep(...names: string[]): News[] {
    return (names.length ? names : ['mia']).flatMap((name) => this.do({ do: 'sleep' }, name));
  }
  sail(to: string, by = 'mia', crew: string | null = null): void {
    this.do({ do: 'sail', to, crew, rest: false }, by);
    this.do({ do: 'land' }, by);
  }
}
