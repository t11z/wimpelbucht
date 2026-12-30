/*
 * What passkeys are good for here, and how one looks at them. A browser is asked something, and what it answers belongs
 * to that question, to this server and to somebody who was really there.
 */
import {
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  type RegistrationResponseJSON,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import { randomToken } from './secrets.ts';
import type { Passkey } from './store.ts';

/** Finding a key in a drawer takes a while, in milliseconds. */
const PATIENCE = 10 * 60_000;
/** Nobody has so many browsers. Beyond that the oldest question is forgotten. */
const OPEN = 200;

type Where = { origin: string; name: string };

/** What browsers have been asked and have not answered yet. Whoever is asked while the server starts anew is asked again. */
export class Questions<About> {
  readonly #open = new Map<string, { about: About; until: number }>();

  ask(about: About, now: number): string {
    const id = randomToken(24);
    this.#open.set(id, { about, until: now + PATIENCE });
    if (this.#open.size > OPEN) this.#open.delete(this.#open.keys().next().value ?? '');
    return id;
  }
  /** Every question is answered once. */
  take(id: string, now: number): About | null {
    const found = this.#open.get(id);
    this.#open.delete(id);
    return found && found.until > now ? found.about : null;
  }
}

/** Asks for a new passkey. known: the ones there are already, so that nobody makes the same one twice. */
export const newOptions = ({ name }: Where, household: string, known: readonly Passkey[]) =>
  generateRegistrationOptions({
    rpName: 'Wimpelbucht',
    rpID: name,
    userName: 'Gastgeber',
    userDisplayName: 'Gastgeber der Wimpelbucht',
    userID: new Uint8Array(Buffer.from(household, 'base64url')),
    attestationType: 'none',
    excludeCredentials: known.map(({ id, transports }) => ({ id, transports })),
    // The browser finds it without being told whose it is, and whoever uses it proves that it is theirs.
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
  });

/** Returns the new passkey, or null if something about it is wrong. */
export async function readNew(
  { origin, name }: Where,
  challenge: string,
  response: unknown,
): Promise<Omit<Passkey, 'household'> | null> {
  try {
    const { verified, registrationInfo } = await verifyRegistrationResponse({
      response: response as RegistrationResponseJSON,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRPID: name,
      requireUserVerification: true,
    });
    if (!verified) return null;
    const { id, publicKey, counter, transports = [] } = registrationInfo.credential;
    return { id, publicKey, counter, transports };
  } catch {
    return null;
  }
}

/** Asks for any passkey that belongs here. */
export const askOptions = ({ name }: Where) =>
  generateAuthenticationOptions({ rpID: name, userVerification: 'required', allowCredentials: [] });

/** Returns how often the passkey has been used by now, or null if this is not the one. */
export async function readUsed(
  { origin, name }: Where,
  challenge: string,
  response: unknown,
  { id, publicKey, counter, transports }: Passkey,
): Promise<number | null> {
  try {
    const { verified, authenticationInfo } = await verifyAuthenticationResponse({
      response: response as AuthenticationResponseJSON,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRPID: name,
      requireUserVerification: true,
      credential: {
        id,
        publicKey: new Uint8Array(publicKey),
        counter,
        transports: transports as AuthenticatorTransport[],
      },
    });
    return verified ? authenticationInfo.newCounter : null;
  } catch {
    return null;
  }
}
