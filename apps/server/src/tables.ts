import type { Db } from './db.ts';
import type { Library } from './library.ts';
import { Table } from './table.ts';
import type { Timers } from './timers.ts';

/** So often the server looks whether somebody has changed the database from the outside, in milliseconds. */
export const LOOK = 2_000;

interface TablesContext {
  db: Db;
  library: Library;
  timers: Timers;
  build: string | null;
  onError: (error: unknown, what: string) => void;
}

/** The worlds in which somebody plays. The others lie in the database. */
export class Tables {
  readonly #ctx: TablesContext;
  readonly #tables = new Map<string, Table>();
  #version: number;
  #looking: unknown;

  constructor(ctx: TablesContext) {
    this.#ctx = ctx;
    this.#version = this.#read();
    this.#looking = ctx.timers.set(() => this.#look(), LOOK);
  }

  of(household: string): Table {
    const there = this.#tables.get(household);
    if (there) return there;
    const table = new Table({
      ...this.#ctx,
      household,
      onEmpty: () => void (this.#tables.get(household) === table && this.#tables.delete(household)),
    });
    this.#tables.set(household, table);
    return table;
  }
  /** Has a look at a world in which nobody plays. */
  visit(household: string): void {
    if (this.#tables.has(household)) return;
    try {
      this.of(household).close();
    } catch (error) {
      this.#ctx.onError(error, household);
    }
    this.#tables.delete(household);
  }
  peek(household: string): Table | undefined {
    return this.#tables.get(household);
  }
  /** Whether nobody plays, and nobody has left only a moment ago. */
  get isQuiet(): boolean {
    return this.#tables.size === 0;
  }

  close(): void {
    this.#ctx.timers.clear(this.#looking);
    for (const table of this.#tables.values()) table.close();
    this.#tables.clear();
  }

  /** It is another number as soon as anybody else has written into the file. */
  #read(): number {
    return (this.#ctx.db.prepare('PRAGMA data_version').get() as { data_version: number }).data_version;
  }
  #look(): void {
    const version = this.#read();
    if (version !== this.#version) {
      this.#ctx.library.look();
      for (const table of this.#tables.values()) table.refresh();
    }
    this.#version = version;
    this.#looking = this.#ctx.timers.set(() => this.#look(), LOOK);
  }
}
