import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/server';
import type { AppState, Ceremony, DeviceCard, Invitation, PasskeyCard } from '@wimpelbucht/protocol';
import { describe, expect, it, vi } from 'vitest';
import { runCommand } from '../src/commands.ts';
import { loadConfig } from '../src/config.ts';
import { MIGRATIONS, migrate, openDb } from '../src/db.ts';
import * as store from '../src/store.ts';
import { Authenticator } from './authenticator.ts';
import { Bench, Browser } from './bench.ts';

/** Somebody makes a passkey in a browser. Returns what the server says to it. */
async function make(browser: Browser, key: Authenticator, label = 'YubiKey') {
  const asked = await browser.post('/api/passkeys/new');
  if (asked.statusCode !== 200) return asked;
  const { id, options } = asked.json<Ceremony<PublicKeyCredentialCreationOptionsJSON>>();
  return browser.post('/api/passkeys', { id, response: key.make(options), label });
}
async function show(browser: Browser, key: Authenticator, label = 'Laptop') {
  const { id, options } = (await browser.post('/api/passkeys/ask')).json<
    Ceremony<PublicKeyCredentialRequestOptionsJSON>
  >();
  return browser.post('/api/passkeys/show', { id, response: key.show(options), label });
}
const why = async (answer: ReturnType<Browser['post']>) => (await answer).json<{ error?: string }>().error;
const isThere = async (browser: Browser) => (await browser.get('/api/state')).json<AppState>().passkeys;

describe('a passkey', () => {
  it('is made by the host, and from then on nobody is invited without it', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    expect(await isThere(host)).toBe(false);
    expect((await host.post('/api/invitations')).statusCode).toBe(200);

    const key = new Authenticator();
    expect((await make(host, key)).statusCode).toBe(200);
    expect(await isThere(host)).toBe(true);
    expect((await host.get('/api/passkeys')).json<PasskeyCard[]>()).toEqual([
      { id: key.id.toString('base64url'), label: 'YubiKey', made: '2027-01-05', used: null },
    ]);
    // Whoever has made it was there just now.
    const { code } = (await host.post('/api/invitations')).json<Invitation>();
    const guest = await bench.pair(code, 'Handy');
    const player = await guest.newPlayer();
    const [, handy] = (await host.get('/api/devices')).json<DeviceCard[]>();

    bench.now += store.CONFIRMED_TTL;
    expect(await why(host.post('/api/invitations'))).toBe('unconfirmed');
    expect(await why(host.delete(`/api/devices/${handy?.id}`))).toBe('unconfirmed');
    expect(await why(host.delete(`/api/players/${player}`))).toBe('unconfirmed');
    expect(await why(host.delete(`/api/passkeys/${key.id.toString('base64url')}`))).toBe('unconfirmed');
    expect(await why(host.post('/api/passkeys/new'))).toBe('unconfirmed');
    // Looking is free.
    expect((await host.get('/api/devices')).statusCode).toBe(200);

    expect((await show(host, key)).statusCode).toBe(200);
    expect((await host.post('/api/invitations')).statusCode).toBe(200);
    expect((await host.delete(`/api/devices/${handy?.id}`)).statusCode).toBe(200);
    expect((await host.get('/api/passkeys')).json<PasskeyCard[]>()[0]?.used).toBe('2027-01-05');
  });

  it('lets the host in on a device that has never been here', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const key = new Authenticator();
    await make(host, key);
    const laptop = new Browser(bench);
    expect(await isThere(laptop)).toBe(true);
    expect((await show(laptop, key)).statusCode).toBe(200);
    expect((await laptop.household()).host).toBe(true);
    expect((await laptop.post('/api/invitations')).statusCode).toBe(200);
    const devices = (await laptop.get('/api/devices')).json<DeviceCard[]>();
    expect(devices.map(({ label, own }) => [label, own])).toEqual([
      ['Host', false],
      ['Laptop', true],
    ]);
  });

  it('does not make a host of a device that belongs to somebody else', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const key = new Authenticator();
    await make(host, key);
    const guest = await bench.pair((await host.post('/api/invitations')).json<Invitation>().code);
    expect(await why(guest.post('/api/passkeys/new'))).toBe('not_host');
    expect(await why(guest.get('/api/passkeys'))).toBe('not_host');
    expect((await show(guest, key)).statusCode).toBe(200);
    expect((await guest.household()).host).toBe(false);
    expect(await why(guest.post('/api/invitations'))).toBe('not_host');
  });

  it('is one of many, and the last one takes its rule along', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const [first, second] = [new Authenticator(), new Authenticator()];
    await make(host, first, 'YubiKey');
    await make(host, second, 'Handy');
    expect((await make(host, second)).statusCode).toBe(400);
    const remove = (key: Authenticator) => host.delete(`/api/passkeys/${key.id.toString('base64url')}`);
    expect((await remove(first)).statusCode).toBe(200);
    expect((await remove(first)).statusCode).toBe(404);
    expect((await show(new Browser(bench), first)).statusCode).toBe(403);
    expect((await show(new Browser(bench), second)).statusCode).toBe(200);
    expect((await remove(second)).statusCode).toBe(200);
    bench.now += store.CONFIRMED_TTL;
    expect((await host.post('/api/invitations')).statusCode).toBe(200);
  });

  it('answers one question, once, for this server, and with somebody there', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const key = new Authenticator();
    await make(host, key);
    const laptop = new Browser(bench);
    const ask = async () =>
      (await laptop.post('/api/passkeys/ask')).json<Ceremony<PublicKeyCredentialRequestOptionsJSON>>();
    const [one, other] = [await ask(), await ask()];
    // The answer to another question.
    expect(await why(laptop.post('/api/passkeys/show', { id: one.id, response: key.show(other.options) }))).toBe(
      'invalid_passkey',
    );
    // That one is used up by now, and the other one is too old after a while.
    expect(await why(laptop.post('/api/passkeys/show', { id: one.id, response: key.show(one.options) }))).toBe(
      'too_late',
    );
    bench.now += 11 * 60_000;
    expect(await why(laptop.post('/api/passkeys/show', { id: other.id, response: key.show(other.options) }))).toBe(
      'too_late',
    );
    // A page from somewhere else, somebody who has only touched it, and a key that nobody knows.
    key.origin = 'https://bucht.example.org';
    expect((await show(laptop, key)).statusCode).toBe(403);
    Object.assign(key, { origin: 'https://bucht.example', isVerified: false });
    expect((await show(laptop, key)).statusCode).toBe(403);
    expect((await show(laptop, new Authenticator())).statusCode).toBe(403);
    // A key that only says that it is the one.
    const thief = new Authenticator();
    Object.assign(thief, { id: key.id });
    expect((await show(laptop, thief)).statusCode).toBe(403);
    expect((await laptop.get('/api/state')).json<AppState>().household).toBeNull();
    key.isVerified = true;
    expect((await show(laptop, key)).statusCode).toBe(200);
  });

  it('cannot be made with the question for showing one', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    const { id, options } = (await host.post('/api/passkeys/ask')).json<
      Ceremony<PublicKeyCredentialRequestOptionsJSON>
    >();
    const response = new Authenticator().make({
      challenge: options.challenge,
      rp: { id: options.rpId ?? '', name: '' },
    } as PublicKeyCredentialCreationOptionsJSON);
    expect(await why(host.post('/api/passkeys', { id, response }))).toBe('too_late');
  });

  it('is forgotten by whoever runs the server, if nobody has it any more', async () => {
    const bench = await Bench.open();
    const host = await bench.host();
    await make(host, new Authenticator());
    vi.stubEnv('DATA_DIR', bench.dataDir);
    const said: string[] = [];
    const run = (command: string) => runCommand(command, [], (line) => said.push(line));
    expect(await run('passkeys')).toBe(0);
    expect(said.splice(0)).toEqual(['YubiKey: made 2027-01-05, never used']);
    bench.now += store.CONFIRMED_TTL;
    expect((await host.post('/api/invitations')).statusCode).toBe(403);
    expect(await run('forget-passkeys')).toBe(0);
    expect((await host.post('/api/invitations')).statusCode).toBe(200);
    vi.unstubAllEnvs();
  });
});

describe('an address', () => {
  const name = (PUBLIC_URL: string) => loadConfig({ PUBLIC_URL }).passkeysFor;
  it('has passkeys if it is encrypted and has a name', () => {
    expect(name('https://bucht.example')).toBe('bucht.example');
    expect(name('https://bucht.example:8443')).toBe('bucht.example');
    expect(name('http://localhost:8080')).toBe('localhost');
    expect(name('http://bucht.local')).toBeNull();
    expect(name('http://192.168.1.20:8080')).toBeNull();
    expect(name('https://192.168.1.20')).toBeNull();
    expect(name('https://[fd00::1]')).toBeNull();
  });
});

describe('a server from before there were passkeys', () => {
  it('keeps its devices', () => {
    const db = openDb(':memory:');
    migrate(db, { migrations: MIGRATIONS.slice(0, 2) });
    const household = store.createHousehold(db, 'home', 1);
    db.prepare(
      `INSERT INTO devices (hash, public_id, household, host, label, created_at, last_seen_at, expires_at)
       VALUES ('hash', 'id', ?, 1, 'Tablet', 1, 1, 9)`,
    ).run(household);
    expect(migrate(db)).toMatchObject({ from: 2, to: MIGRATIONS.length });
    expect(store.listDevices(db, household, '', 2).map(({ label }) => label)).toEqual(['Tablet']);
    expect(store.isAnyPasskey(db)).toBe(false);
  });
});
