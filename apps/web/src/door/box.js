/* A bay as a text that one can copy. Whoever has played alone takes it along to a household in this way. */
import { BOX_SIGN } from '@wimpelbucht/protocol';

/** box: { format, world, players }, see Box in the protocol. */
export async function boxed(box) {
  const packed = new Blob([JSON.stringify(box)]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(packed).arrayBuffer());
  let text = '';
  for (let n = 0; n < bytes.length; n += 0x8000) text += String.fromCharCode(...bytes.subarray(n, n + 0x8000));
  return BOX_SIGN + btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
