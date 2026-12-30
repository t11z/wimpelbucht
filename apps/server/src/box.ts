import { gunzipSync } from 'node:zlib';
import { BOX_SIGN, type Box } from '@wimpelbucht/protocol';
import { boxSchema } from '@wimpelbucht/protocol/schemas';

/** A few kilobytes can turn into gigabytes when they are unpacked. No bay is that large. */
const LARGEST = 16 * 1024 * 1024;

/** What somebody has packed for their move, or null if this is no such box. */
export function openBox(text: string): Box | null {
  // Whatever carries a long text around likes to break it into lines.
  const packed = text.replace(/\s+/g, '');
  if (!packed.startsWith(BOX_SIGN)) return null;
  try {
    const bytes = gunzipSync(Buffer.from(packed.slice(BOX_SIGN.length), 'base64url'), { maxOutputLength: LARGEST });
    return boxSchema.parse(JSON.parse(bytes.toString('utf8')));
  } catch {
    return null;
  }
}
