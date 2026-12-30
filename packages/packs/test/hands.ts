/* Somebody with a key. All of them are passkeys, because those can be made and used right here, without ssh-keygen. */
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { type Approval, challengeOf, type Key } from '../src/seal.ts';

export interface Hand {
  key: Key;
  approve(text: string): Approval;
}
const site = 'packs.example.org';
const sha = (data: string | Uint8Array) => createHash('sha256').update(data).digest();

export function hand(name: string): Hand {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const passkey = publicKey.export({ type: 'spki', format: 'der' }).toString('base64url');
  return {
    key: { name, asks: 'nothing', site, passkey },
    approve(text) {
      const place = Buffer.concat([sha(site), Buffer.alloc(5)]);
      const challenge = challengeOf(text).toString('base64url');
      const said = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge }));
      const signature = sign(null, Buffer.concat([place, sha(said)]), privateKey);
      const [a, b, c] = [place, said, signature].map((part) => part.toString('base64url')) as [string, string, string];
      return { passkey: { place: a, said: b, signature: c } };
    },
  };
}
