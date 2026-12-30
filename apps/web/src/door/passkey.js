/*
 * The passkey of the host. Without it nobody is invited or sent away any more, as soon as there is one, and with it the
 * host comes in on a device that has never been here. Nobody else needs any of this to play.
 */
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { ask, Refused } from './ask.js';
import { kindOf } from './device.js';

/** Can this browser do it, under the address the server has? passkeys: what the server says about them. */
export const canHave = (passkeys) => passkeys !== null && browserSupportsWebAuthn();

const REASONS = { InvalidStateError: 'passkey_exists', NotAllowedError: 'passkey_kept', AbortError: 'passkey_kept' };
/** The browser asks whoever sits in front of it. */
async function person(asks) {
  try {
    return await asks();
  } catch (error) {
    throw new Refused(REASONS[error.name] ?? 'passkey_trouble', 0, error.message);
  }
}
/** What it is called in the list: a key that one plugs in, or whatever holds it. */
function nameOf({ authenticatorAttachment, response: { transports = [] } }) {
  if (authenticatorAttachment !== 'cross-platform') return kindOf();
  return transports.includes('hybrid') ? 'Handy oder Tablet' : 'Sicherheitsschlüssel';
}

export async function makePasskey() {
  const { id, options } = await ask('passkeys/new', { method: 'POST' });
  const response = await person(() => startRegistration({ optionsJSON: options }));
  await ask('passkeys', { method: 'POST', body: { id, response, label: nameOf(response) } });
}
/** On a device that belongs to nobody yet this is the way in. */
export async function showPasskey() {
  const { id, options } = await ask('passkeys/ask', { method: 'POST' });
  const response = await person(() => startAuthentication({ optionsJSON: options }));
  await ask('passkeys/show', { method: 'POST', body: { id, response, label: kindOf() } });
}
