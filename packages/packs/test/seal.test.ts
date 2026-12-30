import { createHash, generateKeyPairSync, type KeyObject, sign } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { type Approval, approvedBy, challengeOf, isSameKey, type Key, keysIn } from '../src/seal.ts';

/*
 * All of these signatures were made by ssh-keygen (OpenSSH 9.6) itself, with keys that exist nowhere else: three of them
 * by a program that pretends to be a key made of metal, one with a file. What was signed is always the same text.
 */
const text = 'Vier Mützen für Norwegen.\n';
const armor = (lines: string) =>
  `-----BEGIN SSH SIGNATURE-----\n${lines.trim().replace(/ +/g, '')}\n-----END SSH SIGNATURE-----\n`;

const metal: Key = {
  name: 'metal',
  asks: 'proof',
  ssh: 'sk-ssh-ed25519@openssh.com AAAAGnNrLXNzaC1lZDI1NTE5QG9wZW5zc2guY29tAAAAIIamjrja+QcKtAW+tvyMTJjVzmErQ63Xh9PHaDvB6WI9AAAAD3NzaDp3aW1wZWxidWNodA==',
};
const byMetal = armor(`
  U1NIU0lHAAAAAQAAAFUAAAAac2stc3NoLWVkMjU1MTlAb3BlbnNzaC5jb20AAAAghqaOuN
  r5Bwq0Bb62/IxMmNXOYStDrdeH08doO8HpYj0AAAAPc3NoOndpbXBlbGJ1Y2h0AAAAEXBh
  Y2tzQHdpbXBlbGJ1Y2h0AAAAAAAAAAZzaGE1MTIAAABnAAAAGnNrLXNzaC1lZDI1NTE5QG
  9wZW5zc2guY29tAAAAQM266IWPcVPnZrW+hGNn0/dOm715uvKLQiOYm+m+t2Z8zffyx6hB
  Wk4T018OM0tKehF10Y+chqpiccnzBxE0WgMFAAAABw==`);

/** The same kind, but it was only touched. Nobody has proved that it is their own. */
const touched: Key = {
  name: 'touched',
  asks: 'touch',
  ssh: 'sk-ssh-ed25519@openssh.com AAAAGnNrLXNzaC1lZDI1NTE5QG9wZW5zc2guY29tAAAAIKSXn/IiyQZuG9uMPwIEuOAvkMD7yBxWmslR5hwqbtO7AAAAD3NzaDp3aW1wZWxidWNodA==',
};
const byTouch = armor(`
  U1NIU0lHAAAAAQAAAFUAAAAac2stc3NoLWVkMjU1MTlAb3BlbnNzaC5jb20AAAAgpJef8i
  LJBm4b24w/AgS44C+QwPvIHFaayVHmHCpu07sAAAAPc3NoOndpbXBlbGJ1Y2h0AAAAEXBh
  Y2tzQHdpbXBlbGJ1Y2h0AAAAAAAAAAZzaGE1MTIAAABnAAAAGnNrLXNzaC1lZDI1NTE5QG
  9wZW5zc2guY29tAAAAQGkdegpJQoWtnPT64ViXEloRcDvDQR4yIhSED23b2rjcQPYlxkR1
  Lu2hOdnn+LWmYb3AYcxMTuq4bnykBL0pxQsBAAAABw==`);

/** The other kind of number that such a key may be made of. */
const curved: Key = {
  name: 'curved',
  asks: 'proof',
  ssh: 'sk-ecdsa-sha2-nistp256@openssh.com AAAAInNrLWVjZHNhLXNoYTItbmlzdHAyNTZAb3BlbnNzaC5jb20AAAAIbmlzdHAyNTYAAABBBKhJO0C6TDGYcdes4rEAsn88W/EsI8l/IxRWwVP9qYC4iqPBz3X5DQq4MfVWfH7wYKPH0lmk1tuogJtefX4VRacAAAAPc3NoOndpbXBlbGJ1Y2h0',
};
const byCurve = armor(`
  U1NIU0lHAAAAAQAAAIoAAAAic2stZWNkc2Etc2hhMi1uaXN0cDI1NkBvcGVuc3NoLmNvbQ
  AAAAhuaXN0cDI1NgAAAEEEqEk7QLpMMZhx16zisQCyfzxb8SwjyX8jFFbBU/2pgLiKo8HP
  dfkNCrgx9VZ8fvBgo8fSWaTW26iAm159fhVFpwAAAA9zc2g6d2ltcGVsYnVjaHQAAAARcG
  Fja3NAd2ltcGVsYnVjaHQAAAAAAAAABnNoYTUxMgAAAHgAAAAic2stZWNkc2Etc2hhMi1u
  aXN0cDI1NkBvcGVuc3NoLmNvbQAAAEkAAAAgEER+RLjqdKUaAlkP8qyV2oMv5WVdmt0UxM
  c60RlMCAwAAAAhAPoInrxEUZZ3m+hvon6nacx7p0+lZ6GE6A2VITRUtLtKBQAAAAc=`);

const file: Key = {
  name: 'file',
  asks: 'nothing',
  ssh: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIEGjbXHkOCJqmvSQBQXzyb8I4NyZ1GsYcND6GFDRG2Z2',
};
const byFile = armor(`
  U1NIU0lHAAAAAQAAADMAAAALc3NoLWVkMjU1MTkAAAAgQaNtceQ4Imqa9JAFBfPJvwjg3J
  nUaxhw0PoYUNEbZnYAAAARcGFja3NAd2ltcGVsYnVjaHQAAAAAAAAABnNoYTUxMgAAAFMA
  AAALc3NoLWVkMjU1MTkAAABA/YHz87RyLRk2lhll0Z/o45mpUtTovxvk3/5xdQXhlvNm1B
  +CvbT7j+PAV19+Mtv7Q08h5OkXmSAR167Q9NrWDg==`);

const all = [metal, touched, curved, file];
const who = (approval: unknown, keys: readonly Key[] = all, of = text) => approvedBy(of, [approval], keys)?.name;
/** The signature with something else in one place, counted from the end. */
const bent = (made: string, place: number, to: number): string => {
  const blob = Buffer.from(made.replace(/-----[^-]+-----|\s/g, ''), 'base64');
  blob[blob.length + place] = to;
  return armor(blob.toString('base64'));
};

describe('what ssh-keygen has signed', () => {
  it('counts for the key that has signed it', () => {
    expect(who({ ssh: byMetal })).toBe('metal');
    expect(who({ ssh: byTouch })).toBe('touched');
    expect(who({ ssh: byCurve })).toBe('curved');
    expect(who({ ssh: byFile })).toBe('file');
    // Windows ends a line with two characters.
    expect(who({ ssh: byMetal.replaceAll('\n', '\r\n') })).toBe('metal');
  });

  it('counts for nothing under any other text, or for any other key', () => {
    expect(who({ ssh: byMetal }, all, 'Fünf Mützen für Norwegen.\n')).toBeUndefined();
    expect(who({ ssh: byMetal }, all, text.trim())).toBeUndefined();
    expect(who({ ssh: byMetal }, [touched, curved, file])).toBeUndefined();
    expect(who({ ssh: byFile }, [])).toBeUndefined();
  });

  it('counts only if the key has wanted what it has to want', () => {
    const strict: Key[] = all.map((key) => ({ ...key, asks: 'proof' }));
    expect(who({ ssh: byMetal }, strict)).toBe('metal');
    expect(who({ ssh: byCurve }, strict)).toBe('curved');
    expect(who({ ssh: byTouch }, strict)).toBeUndefined();
    // A file never notes down whether anybody was there.
    expect(who({ ssh: byFile }, strict)).toBeUndefined();
    expect(who({ ssh: byFile }, [{ ...file, asks: 'touch' }])).toBeUndefined();
  });

  it('counts for nothing if anybody has changed as much as one byte in it', () => {
    // What the key has noted down: that somebody was there and has proved it, and how often it was used.
    expect(who({ ssh: bent(byTouch, -5, 5) }, [{ ...touched, asks: 'proof' }])).toBeUndefined();
    expect(who({ ssh: bent(byMetal, -1, 8) })).toBeUndefined();
    expect(who({ ssh: bent(byMetal, -20, 0) })).toBeUndefined();
    expect(who({ ssh: bent(byCurve, -20, 0) })).toBeUndefined();
    expect(who({ ssh: bent(byFile, -20, 0) })).toBeUndefined();
    // Approved for something else than packs.
    const other = Buffer.from('packs@wimpelbucht').toString('latin1');
    const blob = Buffer.from(byFile.replace(/-----[^-]+-----|\s/g, ''), 'base64');
    blob.write('files', blob.indexOf(other), 'latin1');
    expect(who({ ssh: armor(blob.toString('base64')) })).toBeUndefined();
  });

  it('may be anything at all, and nothing happens', () => {
    const lines = byMetal.split('\n');
    const cut = lines.slice(0, -3).map((_, at) => ({ ssh: lines.slice(0, at + 1).join('\n') }));
    const strange = [
      undefined,
      null,
      7,
      'ssh',
      {},
      { ssh: 7 },
      { ssh: '' },
      { ssh: 'x'.repeat(20_000) },
      { gpg: byMetal },
    ];
    for (const approval of [...cut, ...strange]) expect(who(approval)).toBeUndefined();
    // Among all of that the right one still counts.
    expect(approvedBy(text, [...strange, { ssh: byMetal }], all)?.name).toBe('metal');
  });
});

describe('what a passkey has approved', () => {
  const sha = (data: string | Uint8Array) => createHash('sha256').update(data).digest();
  const site = 'packs.example.org';
  const [curve, edwards, old] = [
    generateKeyPairSync('ec', { namedCurve: 'P-256' }),
    generateKeyPairSync('ed25519'),
    generateKeyPairSync('rsa', { modulusLength: 2048 }),
  ];
  const keyOf = (pair: { publicKey: KeyObject }, name: string): Key & { passkey: string } => ({
    name,
    asks: 'proof',
    site,
    passkey: pair.publicKey.export({ type: 'spki', format: 'der' }).toString('base64url'),
  });
  /** Does what a browser does together with the key. */
  function confirm(
    { privateKey }: { privateKey: KeyObject },
    { from = site, flags = 5, type = 'webauthn.get', challenge = challengeOf(text).toString('base64url') } = {},
  ): Approval {
    const place = Buffer.concat([sha(from), Buffer.from([flags]), Buffer.alloc(4)]);
    const said = Buffer.from(JSON.stringify({ type, challenge, origin: `https://${from}`, crossOrigin: false }));
    const method = privateKey.asymmetricKeyType === 'ed25519' ? null : 'sha256';
    const signature = sign(method, Buffer.concat([place, sha(said)]), privateKey);
    const [a, b, c] = [place, said, signature].map((part) => part.toString('base64url')) as [string, string, string];
    return { passkey: { place: a, said: b, signature: c } };
  }
  const keys = [keyOf(curve, 'curve'), keyOf(edwards, 'edwards'), keyOf(old, 'old')];

  it('counts for that passkey, whatever kind of number it is made of', () => {
    expect(who(confirm(curve), keys)).toBe('curve');
    expect(who(confirm(edwards), keys)).toBe('edwards');
    expect(who(confirm(old), keys)).toBe('old');
  });

  it('counts for nothing if it was for something else, or made elsewhere, or nobody was there', () => {
    expect(who(confirm(curve), keys, 'Something else')).toBeUndefined();
    expect(who(confirm(curve, { challenge: sha(text).toString('base64url') }), keys)).toBeUndefined();
    expect(who(confirm(curve, { type: 'webauthn.create' }), keys)).toBeUndefined();
    expect(who(confirm(curve, { from: 'packs.example.com' }), keys)).toBeUndefined();
    expect(who(confirm(curve, { flags: 1 }), keys)).toBeUndefined();
    expect(who(confirm(curve, { flags: 0 }), [{ ...keyOf(curve, 'lazy'), asks: 'touch' }])).toBeUndefined();
    expect(who(confirm(curve, { flags: 1 }), [{ ...keyOf(curve, 'lazy'), asks: 'touch' }])).toBe('lazy');
    expect(who(confirm(generateKeyPairSync('ec', { namedCurve: 'P-256' })), keys)).toBeUndefined();
  });

  it('is never mixed up with the other kind of key', () => {
    expect(who({ ssh: byMetal }, keys)).toBeUndefined();
    expect(who(confirm(curve), all)).toBeUndefined();
    expect(who({ ...confirm(curve), ssh: byFile }, [...keys, file])).toBe('file');
    expect(who({ passkey: { place: '', said: '', signature: '' } }, keys)).toBeUndefined();
  });
});

describe('a list of keys', () => {
  it('may name kinds of keys that nobody has heard of yet', () => {
    const later = [
      { ...file, ssh: 'ssh-mldsa65 AAAAB3NzaC1yc2E=' },
      { ...file, ssh: 'toString AAAAB3NzaC1yc2E=' },
      { ...file, asks: 'voice' },
      { name: 'moon', lunar: 7 },
      'key',
      null,
    ];
    expect(keysIn([...later, metal, { ...file, since: 2031 }]).map((key) => key.name)).toEqual(['metal', 'file']);
  });

  it('knows a key by what it is made of, and not by its name', () => {
    expect(isSameKey(metal, { ...metal, name: 'other', asks: 'touch' })).toBe(true);
    expect(isSameKey(metal, touched)).toBe(false);
    const pass: Key = { name: 'pass', asks: 'proof', site: 'example.org', passkey: 'AAAA' };
    expect(isSameKey(pass, metal)).toBe(false);
    expect(isSameKey(pass, { ...pass, site: 'example.com' })).toBe(false);
    expect(isSameKey(pass, { ...pass, name: 'other' })).toBe(true);
  });
});
