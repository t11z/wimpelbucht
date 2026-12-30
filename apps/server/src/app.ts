import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import websocket from '@fastify/websocket';
import {
  type AppState,
  BEAT,
  BOX_MAX,
  type Ceremony,
  type DeviceCard,
  type Hear,
  type Invitation,
  type PasskeyCard,
} from '@wimpelbucht/protocol';
import { boxInput, numberSchema, pairInput, passkeyInput, playQuery, saySchema } from '@wimpelbucht/protocol/schemas';
import { packsOf, unboxed } from '@wimpelbucht/rules';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest, LogController } from 'fastify';
import { ZodError } from 'zod';
import { openBox } from './box.ts';
import type { Config } from './config.ts';
import type { Db } from './db.ts';
import { type Library, Unreadable, type Volume } from './library.ts';
import { askOptions, newOptions, Questions, readNew, readUsed } from './passkeys.ts';
import * as store from './store.ts';
import type { Seat } from './table.ts';
import { Tables } from './tables.ts';
import { realTimers, type Timers } from './timers.ts';

export type Context = {
  config: Config;
  db: Db;
  library: Library;
  /** The page that belongs to this server. */
  build?: string | null;
  /** Injected so tests can move time. */
  now: () => number;
  timers?: Timers;
  logger?: boolean;
};

declare module 'fastify' {
  interface FastifyInstance {
    tables: Tables;
  }
}

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** No player does more than this, not even one who runs through a ripe field. A script might. */
const BURST = 400;
const PER_SECOND = 40;

export async function buildApp(ctx: Context): Promise<FastifyInstance> {
  const { config, db, library, now, timers = realTimers, build = null } = ctx;
  const app = Fastify({
    // Requests are not logged one by one: a household does not need an access log.
    logger: ctx.logger
      ? { level: process.env.LOG_LEVEL ?? 'info', redact: ['req.headers.cookie', 'req.headers.authorization'] }
      : false,
    logController: new LogController({ disableRequestLogging: true }),
    trustProxy: config.trustProxy,
    bodyLimit: 64 * 1024,
  });

  const tables = new Tables({
    db,
    library,
    timers,
    build,
    onError: (error, what) => app.log.error({ err: error, what }, 'something went wrong at a table'),
  });
  app.decorate('tables', tables);
  // First of all everybody is let go, or the server would wait for them for ever. This has to come before the hook of the
  // websockets, which would let them go without a word.
  app.addHook('preClose', async () => tables.close());

  await app.register(cookie);
  await app.register(rateLimit, { global: false });
  await app.register(websocket, { options: { maxPayload: 96 * 1024 } });
  const limit = (max: number) => ({
    config: { rateLimit: { max: config.rateLimit ? max : 1_000_000, timeWindow: 60_000 } },
  });
  /** Codes are worth guessing at, so whoever tries is slowed down per address. */
  const throttled = limit(10);

  const cookieName = `${config.secure ? '__Host-' : ''}wimpelbucht`;
  const cookieBase = { path: '/', httpOnly: true, sameSite: 'strict', secure: config.secure } as const;
  const deviceCookie = { ...cookieBase, maxAge: Math.floor(store.DEVICE_TTL / 1000) };

  /* ------------------------------------------------------------ for every request */

  const socketOrigin = config.origin.replace(/^http/, 'ws');
  const POLICY = [
    "default-src 'self'",
    // Pictures are painted in the page, and some browsers do not count the socket as the same origin.
    "img-src 'self' data: blob:",
    `connect-src 'self' ${socketOrigin}`,
    "style-src-attr 'unsafe-inline'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join('; ');

  app.addHook('onRequest', async (request) => {
    if (!request.url.startsWith('/api/')) return;
    const isSocket = request.headers.upgrade !== undefined;
    if (!isSocket && (request.method === 'GET' || request.method === 'HEAD')) return;
    if (request.headers.origin !== config.origin) {
      throw new HttpError(403, 'forbidden_origin', 'This request did not come from the game itself.');
    }
  });

  app.addHook('onSend', async (request, reply) => {
    reply.header('Content-Security-Policy', POLICY);
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header('Cross-Origin-Resource-Policy', 'same-origin');
    reply.header(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), publickey-credentials-get=(self), publickey-credentials-create=(self)',
    );
    if (config.secure) {
      reply.header('Strict-Transport-Security', 'max-age=31536000');
      // Without encryption the browser ignores this one, and complains about it.
      reply.header('Cross-Origin-Opener-Policy', 'same-origin');
    }
    if (request.url.startsWith('/api/') && !reply.hasHeader('Cache-Control')) reply.header('Cache-Control', 'no-store');
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof HttpError)
      return reply.status(error.status).send({ error: error.code, message: error.message });
    if (error instanceof ZodError)
      return reply.status(400).send({ error: 'invalid_input', message: 'The request is incomplete or malformed.' });
    const status = (error as { statusCode?: number }).statusCode;
    if (status === 429)
      return reply
        .status(429)
        .send({ error: 'rate_limited', message: 'Too many attempts. Wait a minute and try again.' });
    if (status && status >= 400 && status < 500)
      return reply.status(status).send({ error: 'bad_request', message: 'The request could not be processed.' });
    request.log.error(error);
    return reply.status(500).send({ error: 'internal', message: 'Something went wrong on the server.' });
  });

  /* ------------------------------------------------------------------ who asks */

  function currentDevice(request: FastifyRequest): store.Device | null {
    const secret = request.cookies[cookieName];
    return secret ? store.useDevice(db, secret, now()) : null;
  }
  function requireDevice(request: FastifyRequest): store.Device {
    const device = currentDevice(request);
    if (!device) throw new HttpError(401, 'unpaired', 'This device does not belong to a household yet.');
    return device;
  }
  function requireHost(request: FastifyRequest): store.Device {
    const device = requireDevice(request);
    if (!device.host) throw new HttpError(403, 'not_host', 'Only a device of the host may do this.');
    return device;
  }
  /** The host in person, for whatever changes who belongs here. Without a passkey the device is all there is to go by. */
  function requireConfirmed(request: FastifyRequest): store.Device {
    const device = requireHost(request);
    const isFresh = device.confirmed !== null && now() - device.confirmed < store.CONFIRMED_TTL;
    if (!isFresh && store.passkeysOf(db, device.household).length)
      throw new HttpError(403, 'unconfirmed', 'The host has to show a passkey for this.');
    return device;
  }
  /** What somebody plays with who has these packs. code: what a page hears if the server cannot read one of them. */
  function volumeFor(packs: readonly string[], code: string): Volume {
    try {
      return library.volumeFor(packs);
    } catch (error) {
      if (!(error instanceof Unreadable)) throw error;
      throw new HttpError(409, code, error.message);
    }
  }
  /** What a household plays with, whether anybody is playing or not. */
  const volumeOf = (household: string): Volume =>
    tables.peek(household)?.volume ??
    volumeFor(library.withGifts(store.packsOf(db, household) ?? []), 'unreadable_pack');
  const roomOf = ({ content: { start, islands } }: Volume): number => islands[start.home]?.map?.lots.length ?? 0;

  app.get('/healthz', async () => ({ ok: true }));

  app.get('/api/state', async (request, reply): Promise<AppState> => {
    const device = currentDevice(request);
    const { origin } = config;
    const passkeys = config.passkeysFor === null ? null : store.isAnyPasskey(db);
    if (!device) return { origin, passkeys, household: null };
    // Renewing the cookie keeps a device that is in use paired. One that nobody uses lapses on its own.
    reply.setCookie(cookieName, request.cookies[cookieName] ?? '', deviceCookie);
    const { household, host } = device;
    const table = tables.peek(household);
    const volume = volumeOf(household);
    return {
      origin,
      passkeys,
      household: {
        host,
        content: volume.id,
        looks: volume.looks.map(({ id, sum }) => ({ id, sum })),
        room: roomOf(volume),
        players: store.cardsOf(store.listPlayers(db, household), (id) => table?.isOn(id) ?? false),
        now: table?.hour ?? store.hourOf(db, household),
      },
    };
  });

  /** Something that is called by its sum. Whatever has another sum is another thing, so a browser may keep it for good. */
  const lasting = (reply: FastifyReply, packed: Buffer) =>
    reply
      .header('Cache-Control', 'private, max-age=31536000, immutable')
      .header('Content-Encoding', 'gzip')
      .type('application/json')
      .send(packed);

  /** The goods, islands and stories of the household. */
  app.get<{ Params: { id: string } }>('/api/content/:id', async (request, reply) => {
    const volume = volumeOf(requireDevice(request).household);
    if (request.params.id !== volume.id) throw new HttpError(404, 'not_found', 'There is another content by now.');
    return lasting(reply, volume.packed);
  });
  /** What everything looks like that has come with a pack. */
  app.get<{ Params: { pack: string; sum: string } }>('/api/looks/:pack/:sum', async (request, reply) => {
    const { pack, sum } = request.params;
    const { looks } = volumeOf(requireDevice(request).household);
    const found = looks.find((one) => one.id === pack && one.sum === sum);
    if (!found) throw new HttpError(404, 'not_found', 'The household does not have this pack, or it looks different.');
    return lasting(reply, found.packed);
  });

  /* ------------------------------------------------------------------ devices */

  app.post('/api/pair', throttled, async (request, reply) => {
    const { code, label } = pairInput.parse(request.body);
    // Whoever lives here already may tap the invitation all the same. It stays good for somebody else.
    const device = currentDevice(request);
    const known = device && store.lookUpCode(db, code, now());
    if (known && known.household === device.household && (device.host || !known.host)) return { ok: true };
    const secret = store.pairDevice(db, code, label, now());
    if (!secret) throw new HttpError(403, 'invalid_code', 'This code is not valid. Maybe it has been used already.');
    forget(request);
    reply.setCookie(cookieName, secret, deviceCookie);
    return { ok: true };
  });

  /** Whoever joins another household leaves the one they were in. */
  function forget(request: FastifyRequest): void {
    const device = currentDevice(request);
    if (device) store.removeDevice(db, device.household, device.id);
  }
  app.post('/api/unpair', async (request, reply) => {
    forget(request);
    reply.clearCookie(cookieName, cookieBase);
    return { ok: true };
  });

  app.post('/api/invitations', limit(30), async (request): Promise<Invitation> => {
    const { household } = requireConfirmed(request);
    return { code: store.createCode(db, household, false, store.CODE_TTL, now()), until: now() + store.CODE_TTL };
  });

  app.get('/api/devices', async (request): Promise<DeviceCard[]> => {
    const { household, id } = requireHost(request);
    return store.listDevices(db, household, id, now());
  });

  app.delete<{ Params: { id: string } }>('/api/devices/:id', async (request) => {
    const device = requireConfirmed(request);
    if (request.params.id === device.id) throw new HttpError(409, 'own_device', 'This is the device you are using.');
    if (!store.removeDevice(db, device.household, request.params.id))
      throw new HttpError(404, 'not_found', 'There is no such device.');
    for (const open of sockets)
      if (open.device === request.params.id) tables.peek(open.household)?.dismiss(open.player, 'removed');
    return { ok: true };
  });

  /* ------------------------------------------------------------------ passkeys */

  const questions = new Questions<{ challenge: string; household: string | null }>();
  function passkeyPlace(): { origin: string; name: string } {
    const { origin, passkeysFor: name } = config;
    if (name === null) throw new HttpError(409, 'no_passkeys', 'There cannot be any passkeys under this address.');
    return { origin, name };
  }
  /** What the browser has been asked. household: whose passkey is to be made, or null if one is to be shown. */
  function questionOf(id: string, household: string | null): string {
    const question = questions.take(id, now());
    if (question?.household !== household)
      throw new HttpError(400, 'too_late', 'This question is not open any more. Ask for a new one.');
    return question.challenge;
  }

  app.get(
    '/api/passkeys',
    async (request): Promise<PasskeyCard[]> => store.listPasskeys(db, requireHost(request).household),
  );

  app.post('/api/passkeys/new', throttled, async (request): Promise<Ceremony> => {
    const place = passkeyPlace();
    const { household } = requireConfirmed(request);
    const options = await newOptions(place, household, store.passkeysOf(db, household));
    return { id: questions.ask({ challenge: options.challenge, household }, now()), options };
  });
  app.post('/api/passkeys', throttled, async (request) => {
    const place = passkeyPlace();
    const device = requireConfirmed(request);
    const { id, response, label } = passkeyInput.parse(request.body);
    const { household } = device;
    const made = await readNew(place, questionOf(id, household), response);
    if (!made || store.findPasskey(db, made.id))
      throw new HttpError(400, 'invalid_passkey', 'This is not the passkey that was asked for.');
    store.addPasskey(db, { ...made, household }, label, now());
    // Whoever has just made it has shown it as well.
    store.confirmDevice(db, device, now());
    return { ok: true };
  });

  app.post('/api/passkeys/ask', throttled, async (): Promise<Ceremony> => {
    const options = await askOptions(passkeyPlace());
    return { id: questions.ask({ challenge: options.challenge, household: null }, now()), options };
  });
  /** The host is there in person. On a device from somewhere else this is the way in. */
  app.post('/api/passkeys/show', throttled, async (request, reply) => {
    const place = passkeyPlace();
    const { id, response, label } = passkeyInput.parse(request.body);
    const challenge = questionOf(id, null);
    const passkey = store.findPasskey(db, response.id);
    const counter = passkey && (await readUsed(place, challenge, response, passkey));
    if (!passkey || counter === null)
      throw new HttpError(403, 'invalid_passkey', 'This passkey does not belong to this server.');
    const { household } = passkey;
    store.usePasskey(db, passkey.id, counter, now());
    const device = currentDevice(request);
    if (device?.household === household) {
      store.confirmDevice(db, device, now());
      return { ok: true };
    }
    forget(request);
    reply.setCookie(cookieName, store.addDevice(db, { household, host: true, label, confirmed: now() }, now()), {
      ...deviceCookie,
    });
    return { ok: true };
  });

  app.delete<{ Params: { id: string } }>('/api/passkeys/:id', async (request) => {
    const { household } = requireConfirmed(request);
    if (!store.removePasskeys(db, household, request.params.id))
      throw new HttpError(404, 'not_found', 'There is no such passkey.');
    return { ok: true };
  });

  /* ------------------------------------------------------------------ players */

  app.post('/api/players', limit(20), async (request) => {
    const { household } = requireDevice(request);
    const id = store.createPlayer(db, household, roomOf(volumeOf(household)), now());
    if (!id) throw new HttpError(409, 'full', 'There is no lot left for anybody else.');
    return { id };
  });

  app.delete<{ Params: { id: string } }>('/api/players/:id', async (request) => {
    const { household } = requireConfirmed(request);
    const { id } = request.params;
    if (!store.listPlayers(db, household).some((player) => player.id === id))
      throw new HttpError(404, 'not_found', 'There is no such player.');
    tables.of(household).remove(id);
    store.removePlayer(db, household, id);
    return { ok: true };
  });

  /**
   * Somebody has played alone and moves in with all they have: their bay takes the place of the one in which nobody lives
   * yet.
   */
  app.post('/api/world', { ...limit(10), bodyLimit: BOX_MAX + 1024 }, async (request) => {
    const { household } = requireHost(request);
    const box = openBox(boxInput.parse(request.body).box);
    const { content } = volumeFor(packsOf(box?.world) ?? [], 'missing_pack');
    const brought = unboxed(content, box?.world);
    if (!brought.ok && brought.why === 'strange')
      throw new HttpError(409, 'strange_box', 'There is something in this box that this server does not know.');
    const people = Object.entries(box?.players ?? {});
    const isWhole = brought.ok && people.length === Object.keys(brought.world.players).length;
    if (!isWhole || !people.every(([id]) => Object.hasOwn(brought.world.players, id)))
      throw new HttpError(400, 'broken_box', 'This is no box, or a part of it is missing.');
    if (store.listPlayers(db, household).length)
      throw new HttpError(409, 'lived_in', 'Somebody lives in this bay already.');
    tables.of(household).exchange(brought.world, 'brought', () => {
      for (const [id, { about, notes }] of people) store.moveIn(db, household, { id, about, notes }, now());
    });
    return { ok: true };
  });

  /* ------------------------------------------------------------------ the game */

  /** All connections, and on which device they are. */
  const sockets = new Set<{ device: string; household: string; player: string }>();

  app.get(
    '/api/play',
    {
      websocket: true,
      // Whoever may not play hears it before there is a connection.
      preValidation: async (request) => {
        const { household } = requireDevice(request);
        const { player } = playQuery.parse(request.query);
        if (!store.listPlayers(db, household).some(({ id }) => id === player))
          throw new HttpError(404, 'not_found', 'There is no such player.');
        volumeOf(household);
      },
    },
    (socket, request: FastifyRequest) => {
      const { id: device, household } = requireDevice(request);
      const { player, run } = playQuery.parse(request.query);
      const table = tables.of(household);
      const entry = { device, household, player };
      let seat: Seat | null = null;
      let isAlive = true;
      let [tokens, filled] = [BURST, now()];
      let beating: unknown = null;

      const beat = () => {
        // Whoever has not answered since the last time is not there any more, even if nobody has said so.
        if (!isAlive) return socket.terminate();
        isAlive = false;
        socket.ping();
        socket.send(JSON.stringify({ t: 'beat' } satisfies Hear));
        beating = timers.set(beat, BEAT);
      };
      socket.on('pong', () => {
        isAlive = true;
      });
      socket.on('message', (data) => {
        isAlive = true;
        tokens = Math.min(BURST, tokens + ((now() - filled) / 1000) * PER_SECOND) - 1;
        filled = now();
        if (tokens < 0) return socket.close(1008, 'too much at once');
        let words: unknown;
        try {
          words = JSON.parse(data.toString());
        } catch {
          return socket.close(1008, 'not a message');
        }
        const said = saySchema.safeParse(words);
        if (said.success) {
          if (seat) table.hear(seat, said.data);
          return;
        }
        // One thing that is wrong does not end the game. Whoever waits for an answer gets one.
        request.log.warn({ issues: said.error.issues }, 'a page says something that is not understood');
        const asked = numberSchema.safeParse(words);
        if (seat && asked.success) table.refuse(seat, asked.data.n);
      });
      socket.on('close', () => {
        timers.clear(beating);
        sockets.delete(entry);
        if (seat) table.rise(seat);
      });
      socket.on('error', (error) => request.log.debug({ err: error }, 'a connection broke'));

      sockets.add(entry);
      seat = table.sit(player, run, socket);
      beating = timers.set(beat, BEAT);
    },
  );

  /* ------------------------------------------------------------------ the page */

  if (config.webRoot) {
    await app.register(fastifyStatic, {
      root: config.webRoot,
      // The build has packed the large files already.
      preCompressed: true,
      setHeaders(reply, path) {
        // Vite puts a content hash into every file name below assets/, so those may be cached for good.
        const hashed = path.includes('/assets/');
        reply.header('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    });
  }
  app.setNotFoundHandler((_request: FastifyRequest, reply: FastifyReply) =>
    reply.status(404).send({ error: 'not_found', message: 'Not found.' }),
  );

  return app;
}
