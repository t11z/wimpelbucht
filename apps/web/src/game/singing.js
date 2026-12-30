/*
 * Somebody sings, and would like to hear it again. Every tone of the song has a key, the low ones on the left, and a key
 * lights up while its tone is to be heard, so all of it works without a sound as well. One whistles the song back, verse
 * after verse. A wrong tone costs nothing: the verse comes once more and slower, and from then on it can be read off. If
 * that has not helped either, the next key glows.
 */
import { card } from './offers.js';

/** So long is a beat, and a tone at least. In seconds. */
const [BEAT, SHORT] = [0.56, 0.34];
/** So much slower a verse is every time it has to be sung again, and never slower than that. */
const [SLOWER, SLOWEST] = [1.3, 2];
/** One has so much time for the next tone. Whoever is somewhere else with their thoughts gets to hear it again. */
const PATIENCE = 40;
/** Below this tone, on a piano, a song sounds like a hollow bottle, and above it like a flute. */
const HOLLOW = 78;
/** The keys of a song from the lowest to the highest, each as the light and the shade of its colour. */
const TONES = [
  ['#A9B3F4', '#7F8BDB'],
  ['#7FDDD0', '#4FB8AA'],
  ['#FFD24A', '#E5AE28'],
  ['#F58FB0', '#D9668C'],
];
/** What is said before the second verse, and before the third. */
const VERSES = ['Das war die erste Strophe.', 'Eine fehlt noch.'];

/** A song, as whoever plays it wants it: its keys from low to high, and the colour of each. */
export function scoreOf(song) {
  const keys = [...new Set(song.flatMap((verse) => verse.map(([key]) => key)))].sort((a, b) => a - b);
  // Two tones are never the two that look most alike.
  const from = keys.length === 4 ? 0 : 1;
  const step = keys.length === 2 ? 2 : 1;
  const tones = new Map(keys.map((key, n) => [key, TONES[from + n * step]]));
  return { keys, toneOf: (key) => tones.get(key), hollow: keys.at(-1) < HOLLOW };
}
/** How long a tone is to be heard, in seconds. */
export const lasts = (beats, slow = 1) => Math.max(SHORT, beats * BEAT) * slow;

/**
 * play: the small game, see onfoot.js. song: its verses, and words: a syllable for each of their tones. lesson: how it
 * goes, for whoever does it for the first time. sings(key, seconds, word) and whistles(key): what is to be heard and seen
 * of either of them. wonders(): that was wrong. likes(): that was right. Tells whether all of it was right in the end, and
 * not whether one has given up.
 */
export async function singing(play, { song, words, lesson, sings, whistles, wonders, likes }) {
  const { keys, toneOf } = scoreOf(song);
  const verbs = keys.map((_, n) => `tone${n}`);
  const high = (key) => keys.indexOf(key) / (keys.length - 1);
  const stop = { act: 'stop', label: 'Aufhören', icon: 'shut', plain: true, aside: true };
  play.letters(Object.fromEntries(verbs.map((verb, n) => [n + 1, verb])));

  /** until: so many tones have been sung. ahead: whether one sees those that are still to come. on, long: the key that has just been struck. next: one that glows. */
  function show(verse, syllables, { title, said = '', until, ahead = false, on = null, long = 0.3, next = null }) {
    const notes = verse.map(([key], n) => {
      const known = n < until || ahead;
      const look = `${n < until ? '' : known ? ' is-ahead' : ' is-open'}${n === until - 1 && on !== null ? ' is-now' : ''}`;
      return `<i class="sung${look}" style="--high:${known ? high(key) : 0.5};--tone:${toneOf(key)[0]}">${known ? syllables[n] : ''}</i>`;
    });
    const row = keys.map((key, n) => {
      const look = `${key === on ? ' is-struck' : ''}${key === next ? ' is-next' : ''}`;
      return `<button type="button" class="pipe is-aside${look}" data-do="${verbs[n]}" style="--high:${high(key)};--tone:${toneOf(key)[0]};--shade:${toneOf(key)[1]};--long:${long}s" aria-label="Ton ${n + 1}">${n + 1}</button>`;
    });
    play.show(
      `<div class="offer is-song"><b>${title}</b>${said ? `<p>${said}</p>` : ''}<div class="score" aria-hidden="true">${notes.join('')}</div></div><div class="pipes">${row.join('')}${card({ buttons: [stop] })}</div>`,
    );
  }

  for (const [n, verse] of song.entries()) {
    const syllables = words[n];
    const all = verse.length;
    let title = n ? VERSES[n - 1] : 'Hör gut zu.';
    let said = n ? '' : lesson;
    let misses = 0;
    for (let right = false; !right; ) {
      const slow = Math.min(SLOWEST, SLOWER ** misses);
      const ahead = misses > 0;
      show(verse, syllables, { title, said, until: 0, ahead });
      if (await play.next(said ? 2.2 : 0.8, ['stop'])) return false;
      for (const [i, [key, beats]] of verse.entries()) {
        const long = lasts(beats, slow);
        sings(key, long, syllables[i]);
        show(verse, syllables, { title, said, until: i + 1, ahead, on: key, long });
        if (await play.next(long, ['stop'])) return false;
      }
      if (await play.next(0.45, ['stop'])) return false;

      let [struck, wrong, i] = [null, false, 0];
      while (i < all && !wrong) {
        show(verse, syllables, {
          title: 'Jetzt du.',
          until: i,
          ahead,
          on: struck,
          next: misses > 1 ? verse[i][0] : null,
        });
        const what = await play.next(PATIENCE, [...verbs, 'stop']);
        if (what === 'stop') return false;
        if (!what) break;
        struck = keys[verbs.indexOf(what)];
        whistles(struck, lasts(verse[i][1]), struck === verse[i][0] ? syllables[i] : '');
        if (struck === verse[i][0]) i += 1;
        else wrong = true;
      }
      right = i === all;
      if (right) break;
      if (wrong) {
        misses += 1;
        title = 'Der Kopf wird schief.';
        said = 'Ein Ton war von jemand anderem. Noch einmal, langsamer.';
        wonders();
      } else {
        title = 'Noch einmal.';
        said = 'Falls du gerade woanders warst.';
      }
      show(verse, syllables, { title, said, until: i, ahead: misses > 0, on: struck });
      if (await play.next(1.5, ['stop'])) return false;
    }
    show(verse, syllables, { title: 'Genau so.', until: all, on: verse.at(-1)[0] });
    likes();
    if (await play.next(0.9, ['stop'])) return n === song.length - 1;
  }
  play.letters({});
  return true;
}
