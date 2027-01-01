import { createHash, createPublicKey, type KeyObject, verify } from 'node:crypto';
import { z } from 'zod';

/*
 * Who has approved a text. Two kinds of keys are understood: those that ssh-keygen signs with, above all the ones made of
 * metal that somebody has to touch, and passkeys. All of it works without a network and needs nothing but Node.
 *
 * This stays as it is for good. A server that somebody has set up once and never looked at again reads with it what is
 * approved in ten years. Something may be added, for a newer game, and nothing may be taken away.
 */

/** What an approval is for. ssh-keygen asks for it (-n), and a signature for anything else counts for nothing here. */
export const PURPOSE = 'packs@wimpelbucht';

/**
 * What a key wants from whoever uses it: a touch and a proof that it is their own, by PIN or by fingerprint, or only the
 * touch, or nothing at all, as a file on a disk. It stands with every key, so that nobody has to guess.
 */
const asks = z.enum(['proof', 'touch', 'nothing']);
const name = z.string().min(1).max(60);

const keySchema = z.union([
  /** The first two words of a line that ssh-keygen writes into a file .pub: the kind of the key, and the key. */
  z.object({ name, asks, ssh: z.string().regex(/^[\w@.-]{1,80} [\w+/]{1,4000}={0,2}$/) }),
  /** A passkey: the address of the page it was made for, and the key as the browser gives it out. */
  z.object({ name, asks, site: z.string().min(1).max(253), passkey: z.base64url().max(4000) }),
]);
export type Key = z.infer<typeof keySchema>;

/** What a key leaves under a text. */
const approvalSchema = z.union([
  /** The file that ssh-keygen -Y sign writes. */
  z.object({ ssh: z.string().max(10_000) }),
  /** What a passkey gives back: authenticatorData, clientDataJSON and signature. */
  z.object({ passkey: z.object({ place: z.base64url(), said: z.base64url(), signature: z.base64url() }) }),
]);
export type Approval = z.infer<typeof approvalSchema>;

/** The keys of a list that this version of the game can read. Later there may be kinds that it has never heard of. */
export const keysIn = (list: readonly unknown[]): Key[] =>
  list.flatMap((entry) => {
    const { data } = keySchema.safeParse(entry);
    return data && (!('ssh' in data) || KINDS.has(kindOf(data))) ? [data] : [];
  });

export const isSameKey = (a: Key, b: Key): boolean =>
  'ssh' in a ? 'ssh' in b && a.ssh === b.ssh : 'site' in b && a.site === b.site && a.passkey === b.passkey;

/** The first of these keys that has approved the text. */
export const approvedBy = (text: string, approvals: readonly unknown[], keys: readonly Key[]): Key | undefined =>
  keys.find((key) =>
    approvals.some((approval) => {
      const { data } = approvalSchema.safeParse(approval);
      if (!data) return false;
      try {
        if ('ssh' in key) return 'ssh' in data && isSigned(key, text, data.ssh);
        return 'passkey' in data && isConfirmed(key, text, data.passkey);
      } catch {
        // It is cut off, or it never was one.
        return false;
      }
    }),
  );

const sha = (kind: 'sha256' | 'sha512', data: string | Uint8Array): Buffer => createHash(kind).update(data).digest();

/** Both kinds of keys note down whether somebody was there, and whether they have proved that the key is theirs. */
const [THERE, PROVED] = [1, 4];
const hasAsked = ({ asks }: Key, flags: number): boolean =>
  asks === 'nothing' || ((flags & THERE) !== 0 && (asks === 'touch' || (flags & PROVED) !== 0));

/* ------------------------------------------------------------------ ssh-keygen */

/** What SSH writes, one after the other: four bytes that say how long it is, and then the thing itself. */
class Things {
  readonly #bytes: Buffer;
  #at = 0;
  constructor(bytes: Buffer) {
    this.#bytes = bytes;
  }
  next(): Buffer {
    const size = this.#bytes.readUInt32BE(this.#at);
    const from = this.#at + 4;
    if (from + size > this.#bytes.length) throw new Error('cut off');
    this.#at = from + size;
    return this.#bytes.subarray(from, this.#at);
  }
  rest(): Buffer {
    return this.#bytes.subarray(this.#at);
  }
}
const thing = (bytes: Buffer): Buffer => {
  const size = Buffer.alloc(4);
  size.writeUInt32BE(bytes.length);
  return Buffer.concat([size, bytes]);
};

const ed25519 = (x: Buffer): KeyObject =>
  createPublicKey({ format: 'jwk', key: { kty: 'OKP', crv: 'Ed25519', x: x.toString('base64url') } });
const p256 = (point: Buffer): KeyObject => {
  const part = (from: number, to: number) => point.subarray(from, to).toString('base64url');
  return createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: part(1, 33), y: part(33, 65) } });
};
/** SSH writes a number as short as it gets, and Node wants all of its 32 bytes. */
const whole = (number: Buffer): Buffer => Buffer.concat([Buffer.alloc(32), number]).subarray(-32);

/** What a key made of metal really signs: the word it was made for, its notes, and what it was shown. */
const noted = (word: Buffer, notes: Buffer, data: Buffer): Buffer =>
  Buffer.concat([sha('sha256', word), notes, sha('sha256', data)]);

/** By the kind of the key: whether it has signed the data. key: what comes after its kind. notes: a flag and a counter. */
const KINDS = new Map<string, (key: Things, data: Buffer, mark: Buffer, notes: Buffer) => boolean>([
  ['ssh-ed25519', (key, data, mark) => verify(null, data, ed25519(key.next()), mark)],
  [
    'sk-ssh-ed25519@openssh.com',
    (key, data, mark, notes) => {
      const x = key.next();
      return verify(null, noted(key.next(), notes, data), ed25519(x), mark);
    },
  ],
  [
    'sk-ecdsa-sha2-nistp256@openssh.com',
    (key, data, mark, notes) => {
      const [, point, numbers] = [key.next(), key.next(), new Things(mark)];
      const pair = Buffer.concat([whole(numbers.next()), whole(numbers.next())]);
      return verify('sha256', noted(key.next(), notes, data), { key: p256(point), dsaEncoding: 'ieee-p1363' }, pair);
    },
  ],
]);
const kindOf = ({ ssh }: { ssh: string }): string => ssh.split(' ')[0] ?? '';

/** The format is described in PROTOCOL.sshsig, and that of the keys that want to be touched in PROTOCOL.u2f, of OpenSSH. */
function isSigned(key: Key & { ssh: string }, text: string, armor: string): boolean {
  const blob = Buffer.from(armor.replace(/-----[^-]+-----|\s/g, ''), 'base64');
  const magic = Buffer.from('SSHSIG');
  if (!blob.subarray(0, 6).equals(magic) || blob.readUInt32BE(6) !== 1) return false;
  const parts = new Things(blob.subarray(10));
  const [whose, purpose, reserved, hash] = [parts.next(), parts.next(), parts.next(), parts.next()];
  if (purpose.toString() !== PURPOSE || hash.toString() !== 'sha512') return false;
  const kind = kindOf(key);
  if (!whose.equals(Buffer.from(key.ssh.slice(kind.length), 'base64'))) return false;
  const signature = new Things(parts.next());
  if (signature.next().toString() !== kind) return false;
  const mark = signature.next();
  const notes = signature.rest();
  if (!hasAsked(key, notes[0] ?? 0)) return false;
  const material = new Things(whose);
  if (material.next().toString() !== kind) return false;
  const data = Buffer.concat([magic, ...[purpose, reserved, hash, sha('sha512', text)].map(thing)]);
  return KINDS.get(kind)?.(material, data, mark, notes) ?? false;
}

/* ------------------------------------------------------------------ passkeys */

/** What a page has to put in the place of the random number when it asks a passkey to approve a text. */
export const challengeOf = (text: string): Buffer => sha('sha256', `${PURPOSE}\n${text}`);

type Confirmed = Extract<Approval, { passkey: object }>['passkey'];
function isConfirmed(key: Key & { passkey: string; site: string }, text: string, given: Confirmed): boolean {
  const [place, said, mark] = [given.place, given.said, given.signature].map((part) => Buffer.from(part, 'base64url'));
  if (!place || !said || !mark) return false;
  const { type, challenge } = JSON.parse(said.toString()) as { type: unknown; challenge: unknown };
  if (type !== 'webauthn.get' || challenge !== challengeOf(text).toString('base64url')) return false;
  if (!place.subarray(0, 32).equals(sha('sha256', key.site)) || !hasAsked(key, place[32] ?? 0)) return false;
  const whose = createPublicKey({ key: Buffer.from(key.passkey, 'base64url'), format: 'der', type: 'spki' });
  const method = whose.asymmetricKeyType === 'ed25519' ? null : 'sha256';
  return verify(method, Buffer.concat([place, sha('sha256', said)]), whose, mark);
}
