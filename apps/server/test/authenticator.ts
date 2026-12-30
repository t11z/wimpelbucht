import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { ORIGIN } from './bench.ts';

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest();
const packed = (data: Buffer | string) => Buffer.from(data).toString('base64url');

/** As much CBOR as an authenticator needs: whole numbers, bytes, texts, and maps as lists of pairs. */
type Thing = number | string | Buffer | [Thing, Thing][];
function cbor(thing: Thing): Buffer {
  const head = (kind: number, n: number) =>
    n < 24 ? Buffer.from([(kind << 5) | n]) : n < 256 ? Buffer.from([(kind << 5) | 24, n]) : head16(kind, n);
  const head16 = (kind: number, n: number) => Buffer.from([(kind << 5) | 25, n >> 8, n & 255]);
  if (typeof thing === 'number') return thing < 0 ? head(1, -1 - thing) : head(0, thing);
  if (typeof thing === 'string') return Buffer.concat([head(3, Buffer.byteLength(thing)), Buffer.from(thing)]);
  if (Buffer.isBuffer(thing)) return Buffer.concat([head(2, thing.length), thing]);
  return Buffer.concat([head(5, thing.length), ...thing.flat().map((one) => cbor(one as Thing))]);
}

const [PRESENT, VERIFIED, ATTACHED] = [1, 4, 64];

/** Holds passkeys as a security key does. Whatever is wrong with an answer can be made wrong on purpose. */
export class Authenticator {
  readonly id = randomBytes(16);
  readonly #keys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  #used = 0;
  /** Has somebody proven that the key is theirs? */
  isVerified = true;
  origin = ORIGIN;

  #about(name: string, more = 0): Buffer {
    const head = Buffer.alloc(5);
    head[0] = PRESENT | (this.isVerified ? VERIFIED : 0) | more;
    head.writeUInt32BE(this.#used, 1);
    return Buffer.concat([sha256(name), head]);
  }
  #client(type: string, challenge: string): string {
    return JSON.stringify({ type, challenge, origin: this.origin, crossOrigin: false });
  }

  make({ challenge, rp }: PublicKeyCredentialCreationOptionsJSON): RegistrationResponseJSON {
    const { x = '', y = '' } = this.#keys.publicKey.export({ format: 'jwk' });
    const key = cbor([
      [1, 2],
      [3, -7],
      [-1, 1],
      [-2, Buffer.from(x, 'base64url')],
      [-3, Buffer.from(y, 'base64url')],
    ]);
    const length = Buffer.from([0, this.id.length]);
    const data = Buffer.concat([this.#about(rp.id ?? '', ATTACHED), Buffer.alloc(16), length, this.id, key]);
    const id = packed(this.id);
    return {
      id,
      rawId: id,
      type: 'public-key',
      clientExtensionResults: {},
      response: {
        clientDataJSON: packed(this.#client('webauthn.create', challenge)),
        attestationObject: packed(
          cbor([
            ['fmt', 'none'],
            ['attStmt', []],
            ['authData', data],
          ]),
        ),
        transports: ['usb', 'nfc'],
      },
    };
  }

  show({ challenge, rpId = '' }: PublicKeyCredentialRequestOptionsJSON): AuthenticationResponseJSON {
    this.#used += 1;
    const client = this.#client('webauthn.get', challenge);
    const data = this.#about(rpId);
    const id = packed(this.id);
    return {
      id,
      rawId: id,
      type: 'public-key',
      clientExtensionResults: {},
      response: {
        clientDataJSON: packed(client),
        authenticatorData: packed(data),
        signature: packed(sign('sha256', Buffer.concat([data, sha256(client)]), this.#keys.privateKey)),
      },
    };
  }
}
