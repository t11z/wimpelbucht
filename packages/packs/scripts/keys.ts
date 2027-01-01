/*
 * npm run keys -- <folder>                        who may approve packs, and since when
 * npm run keys -- <folder> add <name> <file.pub>  one more key; --touch or --nothing if it asks for less than a PIN
 * npm run keys -- <folder> strike <name>          this one does not count any more
 *
 *   --key <file>         sign with this one, instead of any that lies in .ssh and counts
 *   --publishers <file>  who hands out packs, for trying things out
 */
import { parseArgs } from 'node:util';
import { approvedBy, isSameKey, type Key, keysIn, type Signed, type Trust, textOfKeys, trusted } from '../src/post.ts';
import { publisherIn, run, signedBy } from './post/desk.ts';
import { approved, hangOut, lastOf, nextList } from './post/drawer.ts';
import { printOf, publicOf } from './post/pen.ts';

run(() => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      touch: { type: 'boolean' },
      nothing: { type: 'boolean' },
      key: { type: 'string' },
      publishers: { type: 'string' },
    },
  });
  const [folder, what, name, file] = positionals;
  if (!folder) throw new Error('Which folder?');
  const publisher = publisherIn(values.publishers);
  const last = lastOf(folder, publisher);
  const trust = last?.trust ?? publisher.trust;
  if (!what) return tell(trust);
  if (!last)
    throw new Error('Nothing hangs out yet. Until then the keys are simply those in packages/packs/src/root.ts.');
  if (!name) throw new Error('Which key?');

  const asks = values.nothing ? 'nothing' : values.touch ? 'touch' : 'proof';
  const next = what === 'add' ? added(trust, name, asks, file) : what === 'strike' ? struck(trust, name) : null;
  if (!next) throw new Error(`Nobody knows what "${what}" means here.`);

  const text = textOfKeys(next);
  console.log('First one of the keys that count until now.');
  const approvals = [signedBy(trust.keys, values.key)(text)];
  for (const key of next.keys.filter((one) => !trust.keys.some((old) => isSameKey(old, one)))) {
    console.log(`Now "${key.name}", to show that it works.`);
    approvals.push(signedBy([key], file?.replace(/\.pub$/, ''))(text));
  }
  const change: Signed = { text, approvals };
  const now = trusted(trust, [change]);
  if (now.number !== next.number) throw new Error('That does not count, so nothing has changed.');

  // Whoever has approved the list may be the one that is struck off.
  let { list } = last.notice;
  if (!approvedBy(list.text, list.approvals, now.keys)) {
    console.log('The list of packs was approved with the old key, so it needs another approval.');
    list = approved(nextList(last, publisher, last.list.packs, new Date()), signedBy(now.keys, values.key));
  }
  tell(hangOut(folder, publisher, { changes: [...last.notice.changes, change], list }).trust);
  console.log('Commit post/, and push it. The next version of the game may begin with these keys.');
});

function added({ number, keys }: Trust, name: string, asks: Key['asks'], file?: string): Trust {
  if (!file) throw new Error('Which file? ssh-keygen has written one that ends in .pub.');
  const [key] = keysIn([{ name, asks, ssh: publicOf(file) }]);
  if (!key) throw new Error(`${file} is no key that the game can read.`);
  if (keys.some((one) => one.name === name)) throw new Error(`There is a key called "${name}" already.`);
  return { number: number + 1, keys: [...keys, key] };
}
function struck({ number, keys }: Trust, name: string): Trust {
  const left = keys.filter((key) => key.name !== name);
  if (left.length === keys.length) throw new Error(`There is no key called "${name}".`);
  if (!left.length) throw new Error('It is the only one. Add another one first.');
  return { number: number + 1, keys: left };
}
function tell({ number, keys }: Trust): void {
  console.log(`List ${number} of the keys:`);
  for (const key of keys) console.log(`  ${key.name}, asks for ${key.asks}, ${printOf(key)}`);
  console.log(JSON.stringify({ number, keys }));
}
