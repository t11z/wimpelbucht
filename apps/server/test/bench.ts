import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { About, AppState, Change, End, Hear, Household, Member, Say, Whole } from '@wimpelbucht/protocol';
import { Mirror } from '@wimpelbucht/protocol';
import type { Action, Catalogue } from '@wimpelbucht/rules';
import { readContent } from '@wimpelbucht/rules/files';
import type { FastifyInstance, InjectOptions } from 'fastify';
import { onTestFinished } from 'vitest';
import WebSocket from 'ws';
import { buildApp } from '../src/app.ts';
import type { Config } from '../src/config.ts';
import { DB_FILE, type Db, migrate, openDb } from '../src/db.ts';
import { bind, Shelves, type Volume } from '../src/library.ts';
import * as store from '../src/store.ts';
import type { Timers } from '../src/timers.ts';

export const ORIGIN = 'https://bucht.example';
const folder = (name: string) => resolve(import.meta.dirname, '../../..', name);
export const content = readContent(folder('content'), folder('packs'));
export const volume = bind(content, 'rules-1');

export const ABOUT: About = {
  name: 'Mia',
  look: 'F0A1-9QXD-M2TP-7K3F-9QXD',
  voice: { timbre: 'warm', pitch: 310, pace: 1.05 },
  flag: { sign: 'stern', a: '#27BFB0', b: '#FFF3C4' },
  boat: {
    hull: 'deckel',
    a: '#E0527B',
    b: '#FFD24A',
    sail: 'dreieck',
    c: '#FFF3C4',
    d: '#E0527B',
    print: 'ringel',
    bow: 'keine',
  },
};

const config = (dataDir: string): Config => ({
  origin: ORIGIN,
  port: 0,
  host: '127.0.0.1',
  dataDir,
  trustProxy: false,
  secure: true,
  passkeysFor: new URL(ORIGIN).hostname,
  webRoot: null,
  contentDir: '',
  packsDir: '',
  rateLimit: false,
});

/** Waits for something that happens by itself in a moment. */
export async function until(isSo: () => boolean): Promise<void> {
  const end = performance.now() + 3000;
  while (!isSo()) {
    if (performance.now() > end) throw new Error('This has not happened.');
    await new Promise<void>((done) => setTimeout(done, 1));
  }
}

/** A server with a folder of its own and a clock that is turned by hand. It can be stopped, killed and started again. */
export class Bench {
  readonly dataDir = mkdtempSync(join(tmpdir(), 'wimpelbucht-'));
  readonly pages = new Set<Page>();
  app!: FastifyInstance;
  db!: Db;
  /** The game this server knows. An update brings another one. */
  game: Catalogue = content;
  rules = 'rules-1';
  library!: Shelves;
  now = Date.UTC(2027, 0, 5, 12);
  #sequence = 0;
  readonly #pending = new Map<number, { due: number; callback: () => void }>();

  static async open(): Promise<Bench> {
    const bench = new Bench();
    await bench.start();
    onTestFinished(async () => {
      await bench.stop();
      rmSync(bench.dataDir, { recursive: true });
    });
    return bench;
  }

  async start(): Promise<void> {
    this.db = openDb(join(this.dataDir, DB_FILE));
    migrate(this.db);
    const timers: Timers = {
      set: (callback, ms) => {
        this.#sequence += 1;
        this.#pending.set(this.#sequence, { due: this.now + ms, callback });
        return this.#sequence;
      },
      clear: (handle) => void this.#pending.delete(handle as number),
    };
    this.library = new Shelves(this.db, this.game, { rules: this.rules });
    this.app = await buildApp({
      config: config(this.dataDir),
      db: this.db,
      library: this.library,
      build: 'build-1',
      now: () => this.now,
      timers,
    });
    await this.app.listen({ port: 0, host: '127.0.0.1' });
  }
  async stop(): Promise<void> {
    await this.app.close();
    if (this.db.isOpen) this.db.close();
    await until(() => this.pages.size === 0);
    this.#pending.clear();
  }
  /** Nothing gets written down any more, as if somebody had pulled the plug. */
  async kill(): Promise<void> {
    this.db.close();
    await this.app.close().catch(() => {});
    await until(() => this.pages.size === 0);
    this.#pending.clear();
  }
  /** What somebody plays with who has no packs but those of the game. */
  get volume(): Volume {
    return this.library.volumeFor([]);
  }
  get address(): string {
    return `ws://127.0.0.1:${(this.app.server.address() as AddressInfo).port}`;
  }

  /** Lets everything that is under way arrive: at the server first, and then what the server says to it at everybody. */
  async settle(): Promise<void> {
    for (let i = 0; i < 2; i += 1) await Promise.all([...this.pages].map((page) => page.sync()));
  }
  /** Turns the clock. */
  async advance(ms: number): Promise<void> {
    const target = this.now + ms;
    for (;;) {
      await this.settle();
      const due = [...this.#pending].filter(([, timer]) => timer.due <= target);
      const next = due.sort(([a, p], [b, q]) => p.due - q.due || a - b)[0];
      if (!next) break;
      this.#pending.delete(next[0]);
      this.now = Math.max(this.now, next[1].due);
      next[1].callback();
    }
    this.now = target;
  }

  /** The code whoever starts the server finds in its log. */
  firstCode(): string {
    const code = store.issueFirstCode(this.db, this.now);
    if (!code) throw new Error('Somebody lives here already.');
    return code;
  }
  async pair(code: string, label = 'Tablet'): Promise<Browser> {
    const browser = new Browser(this);
    const response = await browser.post('/api/pair', { code, label });
    if (response.statusCode !== 200) throw new Error(`${response.statusCode} ${response.body}`);
    return browser;
  }
  /** The first device of a new household. */
  host(): Promise<Browser> {
    return this.pair(this.firstCode(), 'Host');
  }
}

/** A browser with its cookies. */
export class Browser {
  readonly bench: Bench;
  cookie = '';

  constructor(bench: Bench) {
    this.bench = bench;
  }
  async ask(options: InjectOptions) {
    const headers = { origin: ORIGIN, ...(this.cookie ? { cookie: this.cookie } : {}), ...options.headers };
    const response = await this.bench.app.inject({ ...options, headers });
    const [given] = response.cookies as { name: string; value: string }[];
    if (given) this.cookie = given.value ? `${given.name}=${given.value}` : '';
    return response;
  }
  get(url: string) {
    return this.ask({ method: 'GET', url });
  }
  post(url: string, payload: object = {}) {
    return this.ask({ method: 'POST', url, payload });
  }
  delete(url: string) {
    return this.ask({ method: 'DELETE', url });
  }
  async household(): Promise<Household> {
    const { household } = (await this.get('/api/state')).json<AppState>();
    if (!household) throw new Error('This browser does not belong to a household.');
    return household;
  }
  async newPlayer(): Promise<string> {
    const response = await this.post('/api/players');
    if (response.statusCode !== 200) throw new Error(`${response.statusCode} ${response.body}`);
    return response.json<{ id: string }>().id;
  }
  async open(player: string): Promise<Page> {
    const page = new Page(this, player);
    await page.connect();
    return page;
  }
}

/** An open page of the game: a connection and the world as the page shows it. */
export class Page {
  readonly browser: Browser;
  readonly player: string;
  readonly run = randomBytes(9).toString('base64url');
  socket: WebSocket | null = null;
  mirror!: Mirror;
  whole!: Whole;
  members: Record<string, Member> = {};
  readonly heard: Hear[] = [];
  readonly changes: Change[] = [];
  stopped: End | null = null;
  closed: number | null = null;

  constructor(browser: Browser, player: string) {
    this.browser = browser;
    this.player = player;
  }

  /** Returns the status the server answers with, which is 101 if it lets the page in. */
  async connect(options: WebSocket.ClientOptions = {}): Promise<number> {
    const { bench, cookie } = this.browser;
    const url = `${bench.address}/api/play?player=${this.player}&run=${this.run}`;
    const socket = new WebSocket(url, { headers: { origin: ORIGIN, cookie }, ...options });
    this.closed = null;
    const status = await new Promise<number>((done, fail) => {
      socket.on('unexpected-response', (_request, response) => {
        socket.terminate();
        done(response.statusCode ?? 0);
      });
      socket.on('open', () => {
        this.socket = socket;
        bench.pages.add(this);
      });
      socket.on('message', (data) => {
        this.#hear(JSON.parse(data.toString()) as Hear);
        done(101);
      });
      socket.on('close', (code) => {
        this.closed = code;
        if (this.socket !== socket) return;
        this.socket = null;
        bench.pages.delete(this);
      });
      socket.on('error', fail);
    });
    await bench.settle();
    return status;
  }

  #hear(message: Hear): void {
    this.heard.push(message);
    if (message.t === 'world') {
      this.whole = message;
      this.members = message.members;
      const { content: ours } = this.browser.bench.library.volumeFor(message.world.packs);
      if (!this.mirror) this.mirror = new Mirror(ours, message, (say) => this.say(say));
      else {
        this.mirror.hear(message);
        this.mirror.repeat();
      }
      return;
    }
    if (message.t === 'stop') this.stopped = message.why;
    if (message.t === 'gone' && this.members[message.who])
      Object.assign(this.members[message.who] ?? {}, { on: false, here: null });
    if (message.t === 'here')
      this.members[message.who] = { about: null, ...this.members[message.who], here: message.here, on: true };
    if (message.t === 'about')
      this.members[message.who] = { here: null, ...this.members[message.who], about: message.about, on: true };
    const change = this.mirror.hear(message);
    if (change) this.changes.push(change);
  }

  /** What was sent before this has arrived, and so has everything the server had to say until then. */
  async sync(): Promise<void> {
    const { socket } = this;
    if (socket?.readyState !== WebSocket.OPEN) return;
    const token = randomBytes(6).toString('hex');
    await new Promise<void>((done) => {
      const onPong = (data: Buffer) => {
        if (data.toString() === token) over();
      };
      const over = () => {
        socket.off('pong', onPong);
        socket.off('close', over);
        done();
      };
      socket.on('pong', onPong);
      socket.on('close', over);
      socket.ping(token);
    });
  }

  say(say: Say): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(say));
  }
  do(action: Action) {
    return this.mirror.act(action);
  }
  /** As if a cable was pulled: what is under way may arrive or not. */
  async break(): Promise<void> {
    this.socket?.terminate();
    await this.#gone();
  }
  /** Somebody closes the page. */
  async shut(): Promise<void> {
    this.socket?.close();
    await this.#gone();
  }
  async #gone(): Promise<void> {
    const { bench } = this.browser;
    const [household] = store.listHouseholds(bench.db);
    await until(() => this.socket === null && !bench.app.tables.peek(household?.id ?? '')?.isOn(this.player));
    await bench.settle();
  }
}

export const gather = (spot: number, source = 'driftwood'): Action => ({ do: 'gather', source, spot });
