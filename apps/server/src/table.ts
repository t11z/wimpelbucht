import { randomInt } from 'node:crypto';
import {
  type About,
  type Done,
  type End,
  type Hear,
  type Here,
  type Hour,
  type Member,
  type Refusal,
  type Say,
  sumOfText,
} from '@wimpelbucht/protocol';
import { type Action, apply, farewell, type News, newWorld, received, type World } from '@wimpelbucht/rules';
import { type Db, tx } from './db.ts';
import type { Library, Volume } from './library.ts';
import * as store from './store.ts';
import type { Timers } from './timers.ts';

/** What a table needs of a connection. */
export interface Wire {
  send(text: string): void;
  close(code: number, why: string): void;
}

export interface Seat {
  readonly player: string;
  readonly run: string;
  readonly wire: Wire;
  /** The last deed of this page that was judged. */
  judged: number;
  here: Here | null;
  notes: string | null;
}

export interface TableContext {
  db: Db;
  household: string;
  library: Library;
  timers: Timers;
  /** The page that belongs to this server. */
  build: string | null;
  onError: (error: unknown, what: string) => void;
  /** Nobody is there any more, and everything is written down. */
  onEmpty?: () => void;
}

/** Whoever loses the connection is still there for a while. A tablet that changes rooms does not miss the evening. */
export const PATIENCE = 60_000;
/** After a deed the world is written down so much later at the latest. The logbook has the deed at once. */
export const SAVE_AFTER = 1_000;
/** So long everybody may look at a sea chart they have just bought. Then the pack comes, and all pages load themselves again. */
export const UNROLLING = 10_000;

/** Somebody has put another world in the place of this one while it was played, from the outside. */
class Exchanged extends Error {}

/**
 * The world of one household while somebody plays. All deeds pass through here one after the other. What works is written
 * into the logbook and told to everybody, in the same order for all.
 */
export class Table {
  readonly #ctx: TableContext;
  readonly #seats = new Map<string, Seat>();
  /** Those who have lost their connection, and when they count as gone. */
  readonly #leaving = new Map<string, unknown>();
  #world!: World;
  /** What this world is played with. */
  #volume!: Volume;
  #seq = 0;
  #epoch = 0;
  /** What is not written down yet waits for this. */
  #saving: unknown = null;
  /** A pack whose chart they have bought waits for this. */
  #unrolling: unknown = null;

  constructor(ctx: TableContext) {
    this.#ctx = ctx;
    this.#load();
  }

  get world(): World {
    return this.#world;
  }
  get volume(): Volume {
    return this.#volume;
  }
  get hour(): Hour {
    const { seed, day, time } = this.#world;
    return { seed, day, time };
  }
  get seq(): number {
    return this.#seq;
  }
  isOn(player: string): boolean {
    return this.#seats.has(player);
  }

  /* ---------------------------------------------------------------- coming and going */

  sit(player: string, run: string, wire: Wire): Seat {
    const { db, household } = this.#ctx;
    const before = this.#seats.get(player);
    if (before) this.#part(before, 'elsewhere');
    this.#stay(player);
    const judged = before?.run === run ? before.judged : store.lastOf(db, household, player, run);
    const seat: Seat = { player, run, wire, judged, here: null, notes: null };
    if (!this.#world.players[player]?.present) this.#do(player, { do: 'come' }, null);
    this.#seats.set(player, seat);
    this.#greet(seat);
    return seat;
  }

  /** The connection is closed, for whatever reason. */
  rise(seat: Seat): void {
    if (this.#seats.get(seat.player) !== seat) return;
    this.#keepNotes(seat);
    this.#seats.delete(seat.player);
    this.#tell({ t: 'gone', who: seat.player });
    this.#leaveSoon(seat.player);
  }

  /** Ends the connection of whoever does not belong here any more. */
  dismiss(player: string, why: End): void {
    const seat = this.#seats.get(player);
    if (!seat) return;
    this.#part(seat, why);
    this.#tell({ t: 'gone', who: player });
    this.#leaveSoon(player);
  }

  /** Writes everything down and lets everybody go. Their pages come back as soon as there is a server again. */
  close(): void {
    for (const handle of [...this.#leaving.values(), this.#unrolling]) this.#ctx.timers.clear(handle);
    this.#leaving.clear();
    for (const seat of this.#seats.values()) {
      this.#keepNotes(seat);
      seat.wire.close(1012, 'restart');
    }
    this.#seats.clear();
    this.#save();
  }

  #part(seat: Seat, why: End): void {
    this.#keepNotes(seat);
    this.#seats.delete(seat.player);
    seat.wire.send(JSON.stringify({ t: 'stop', why } satisfies Hear));
    seat.wire.close(why === 'elsewhere' ? 4001 : 4003, why);
  }

  #leaveSoon(player: string): void {
    const { timers } = this.#ctx;
    this.#stay(player);
    this.#leaving.set(
      player,
      timers.set(() => {
        this.#leaving.delete(player);
        if (this.#world.players[player]?.present) this.#do(player, { do: 'leave' }, null);
        if (this.#seats.size || this.#leaving.size) return;
        this.#save();
        this.#ctx.onEmpty?.();
      }, PATIENCE),
    );
  }
  #stay(player: string): void {
    this.#ctx.timers.clear(this.#leaving.get(player));
    this.#leaving.delete(player);
  }

  #greet(seat: Seat): void {
    const rows = store.listPlayers(this.#ctx.db, this.#ctx.household);
    const members = rows.map(({ id, about }): [string, Member] => {
      const other = this.#seats.get(id);
      return [id, { about, here: other?.here ?? null, on: other !== undefined }];
    });
    this.#send(seat, {
      t: 'world',
      seq: this.#seq,
      n: seat.judged,
      world: this.#world,
      by: seat.player,
      members: Object.fromEntries(members),
      notes: seat.notes ?? rows.find(({ id }) => id === seat.player)?.notes ?? null,
      build: this.#ctx.build,
      content: this.#volume.id,
    });
  }

  /* ---------------------------------------------------------------- listening and telling */

  hear(seat: Seat, say: Say): void {
    const { player } = seat;
    if (this.#seats.get(player) !== seat) return;
    if (say.t === 'do') this.#judge(seat, say.n, say.action);
    else if (say.t === 'here') {
      seat.here = say.here;
      this.#tell({ t: 'here', who: player, here: say.here }, seat);
    } else if (say.t === 'about') this.#introduce(seat, say.about);
    else if (say.t === 'notes') {
      seat.notes = say.notes;
      this.#saveSoon();
    } else if (say.t === 'away') {
      if (say.away === !this.#world.players[player]?.present) return;
      this.#do(player, { do: say.away ? 'leave' : 'come' }, null);
    } else this.#greet(seat);
  }

  /** Nobody could make sense of this deed. */
  refuse(seat: Seat, n: number): void {
    if (this.#seats.get(seat.player) !== seat || n <= seat.judged) return;
    seat.judged = n;
    this.#send(seat, { t: 'refused', n, reason: 'unknown' });
  }

  #judge(seat: Seat, n: number, action: Action): void {
    const { player, run } = seat;
    // It has come through already, and only the answer was lost.
    if (n <= seat.judged) return;
    seat.judged = n;
    // Who is there and who is not the server sees for itself.
    const own = action.do !== 'come' && action.do !== 'leave';
    if (own && !this.#world.players[player]?.present) this.#do(player, { do: 'come' }, null);
    const refusal = own ? this.#do(player, action, { run, n }) : ({ reason: 'unknown' } as const);
    if (refusal) this.#send(seat, { t: 'refused', n, ...refusal });
  }

  #introduce(seat: Seat, about: About): void {
    store.saveAbout(this.#ctx.db, this.#ctx.household, seat.player, about);
    this.#tell({ t: 'about', who: seat.player, about }, seat);
  }

  #send(seat: Seat, message: Hear): void {
    seat.wire.send(JSON.stringify(message));
  }
  #tell(message: Hear, except?: Seat): void {
    const text = JSON.stringify(message);
    for (const seat of this.#seats.values()) if (seat !== except) seat.wire.send(text);
  }

  /* ---------------------------------------------------------------- the world */

  /** Does it, writes it down and tells everybody. Returns the reason if it does not work. */
  #do(by: string, action: Action, from: { run: string; n: number } | null): Omit<Refusal, 't' | 'n'> | null {
    const { db, household, onError } = this.#ctx;
    let news: News[];
    let text: string;
    const seq = this.#seq + 1;
    try {
      const outcome = apply(this.#volume.content, this.#world, by, action);
      if (!outcome.ok) return { reason: outcome.reason, goods: outcome.goods };
      tx(db, () => {
        if (store.epochOf(db, household) !== this.#epoch) throw new Exchanged();
        const { run = null, n = null } = from ?? {};
        store.writeDeed(db, household, this.#world.day, { seq, by, action, run, n });
      });
      news = outcome.news;
      this.#world = outcome.world;
      text = JSON.stringify(outcome.world);
    } catch (error) {
      if (error instanceof Exchanged) this.refresh();
      else onError(error, `deed ${action.do}`);
      return { reason: 'unknown' };
    }
    this.#seq = seq;
    const done: Done = { t: 'done', seq, by, action, sum: sumOfText(text), n: from?.n };
    this.#tell(done);
    if (news.some(({ what }) => what === 'night')) this.#keepNight();
    else this.#saveSoon();
    if (news.some(({ what }) => what === 'chart'))
      this.#unrolling ??= this.#ctx.timers.set(() => this.refresh(), UNROLLING);
    return null;
  }

  #load(): void {
    const { db, household, library, onError } = this.#ctx;
    tx(db, () => {
      const row = store.presentWorld(db, household, (packs) => library.volumeFor(packs).content);
      const packs = library.packsFor(row?.world);
      const volume = library.volumeFor(packs);
      const { content, version } = volume;
      if (!row) {
        const world = received(content, newWorld(content, randomInt(2 ** 31)), packs);
        store.exchangeWorld(db, household, { seq: 0, world, version }, 'begin');
        this.#world = world;
        this.#seq = 0;
      } else {
        if (row.dropped) onError(new Error(`${row.dropped} deeds no longer work`), 'replay');
        this.#world = row.world;
        this.#seq = row.seq;
        const come = packs.slice(row.world.packs.length);
        if (row.version !== version || come.length) {
          // There is a way back to the world as it was before.
          const why = come.length ? 'pack' : 'update';
          store.writeSnapshot(db, household, row, why);
          this.#seq += 1;
          this.#world = received(content, row.world, come);
          store.exchangeWorld(db, household, { seq: this.#seq, world: this.#world, version }, why);
        }
      }
      this.#volume = volume;
      this.#epoch = store.epochOf(db, household);
    });
    // Whoever was there when the server stopped has a while to come back.
    for (const [player, { present }] of Object.entries(this.#world.players))
      if (present && !this.#seats.has(player)) this.#leaveSoon(player);
  }

  /**
   * Looks whether somebody has exchanged the world from the outside, or whether a pack has come, and shows everybody how
   * things are now.
   */
  refresh(): void {
    const { db, household, library } = this.#ctx;
    if (store.epochOf(db, household) === this.#epoch) {
      if (library.volumeFor(library.packsFor(this.#world)).id === this.#volume.id) return;
      // Whatever was done until now was done with the packs from before.
      this.#save();
    }
    this.#ctx.timers.clear(this.#saving);
    this.#ctx.timers.clear(this.#unrolling);
    this.#saving = null;
    this.#unrolling = null;
    this.#load();
    this.#regreet();
  }
  #regreet(): void {
    for (const seat of [...this.#seats.values()]) {
      this.#stay(seat.player);
      if (!this.#world.players[seat.player]?.present) this.#do(seat.player, { do: 'come' }, null);
    }
    for (const seat of this.#seats.values()) this.#greet(seat);
  }

  /** Puts another world in the place of this one. also: what has to be written down together with it. */
  exchange(world: World, why: store.Occasion, also: () => void = () => {}): void {
    const { db, household, library } = this.#ctx;
    const { version } = library.volumeFor(world.packs);
    this.#save();
    tx(db, () => {
      const seq = store.lastSeq(db, household) + 1;
      store.exchangeWorld(db, household, { seq, world, version }, why);
      also();
    });
    this.refresh();
  }

  /** Somebody does not belong to the household any more. What was theirs goes to the others. */
  remove(player: string): void {
    this.#stay(player);
    this.dismiss(player, 'removed');
    this.#stay(player);
    if (this.#world.players[player]) this.exchange(farewell(this.#volume.content, this.#world, player), 'farewell');
  }

  #keepNight(): void {
    const { db, household } = this.#ctx;
    this.#save();
    tx(db, () => {
      const state = { seq: this.#seq, world: this.#world, version: this.#volume.version };
      store.writeSnapshot(db, household, state, 'night');
      store.forgetOldDays(db, household, this.#world.day);
    });
  }

  #saveSoon(): void {
    this.#saving ??= this.#ctx.timers.set(() => {
      this.#saving = null;
      this.#save();
    }, SAVE_AFTER);
  }
  #save(): void {
    const { db, household, timers } = this.#ctx;
    timers.clear(this.#saving);
    this.#saving = null;
    for (const seat of this.#seats.values()) this.#keepNotes(seat);
    if (!store.saveWorld(db, household, this.#seq, JSON.stringify(this.#world), this.#epoch)) this.refresh();
  }
  #keepNotes(seat: Seat): void {
    if (seat.notes === null) return;
    store.saveNotes(this.#ctx.db, this.#ctx.household, seat.player, seat.notes);
    seat.notes = null;
  }
}
