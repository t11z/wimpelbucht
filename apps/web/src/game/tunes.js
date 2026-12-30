/*
 * A small band for the feasts. Each of them has a tune of its own, eight or sixteen bars long, and it goes round
 * and round as long as the feast does. The notes are laid out a little ahead of the clock of the sound itself, so
 * that a slow picture does not make the band stumble.
 */
const STEPS = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** 'f#5' in hertz. */
function pitch(name) {
  const [, letter, sharp, octave] = name.match(/^([a-g])(#?)(\d)$/);
  return 440 * 2 ** ((STEPS[letter] + (sharp ? 1 : 0) + 12 * (Number(octave) + 1) - 69) / 12);
}
/** 'Em' as its three notes, low. */
function triad(name) {
  const [, letter, sharp, minor] = name.match(/^([A-G])(#?)(m?)$/);
  const root = pitch(`${letter.toLowerCase()}${sharp}3`);
  return [root, root * 2 ** ((minor ? 3 : 4) / 12), root * 2 ** (7 / 12)];
}
/** beat: in seconds. bar: how many beats. lead: note:beats, note alone is one beat. steps: when which note of the chord is heard. */
export const TUNES = {
  blossom: {
    beat: 0.42,
    bar: 3,
    voice: 'pipe',
    steps: [
      [0, 0],
      [1, 1],
      [1, 2],
      [2, 1],
      [2, 2],
    ],
    lead: 'd5 g5 b5 a5:2 f#5 g5 e5 g5 d5:3 c5 e5 a5 g5:2 e5 f#5 a5 f#5 g5:3 b5 a5 g5 e5:2 g5 d5 g5 b5 a5:3 c6 b5 a5 b5:2 g5 a5 f#5 d5 g5:3',
    chords: 'G D Em G Am C D G Em C G D Am G D G',
  },
  lanterns: {
    beat: 0.74,
    bar: 4,
    voice: 'bell',
    steps: [
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 1],
    ],
    lead: 'a4:2 d5 e5 f#5:3 e5 d5:2 b4 d5 a4:4 b4 d5 f#5:2 a5:2 f#5 e5 d5 e5 b4:2 d5:4',
    chords: 'D A Bm F#m G D A D',
  },
  kites: {
    beat: 0.185,
    bar: 6,
    voice: 'pipe',
    steps: [
      [0, 0],
      [2, 2],
      [3, 1],
      [5, 2],
    ],
    lead: 'e5:2 a5 a5:2 b5 c#6:2 b5 a5:3 g5:2 a5 b5:2 g5 e5:6 e5:2 a5 a5:2 b5 c#6 d6 c#6 b5:2 a5 g5:2 b5 a5:2 g5 a5:6',
    chords: 'A A G Em A A G A',
  },
  stars: {
    beat: 0.48,
    bar: 4,
    voice: 'box',
    steps: [
      [0, 0],
      [1, 2],
      [2, 1],
      [3, 2],
    ],
    lead: 'g5 e5 c6:2 b5 a5 g5:2 f5 a5 c6 a5 g5:4 e5 g5 b5:2 a5 g5 f5 e5 d5 f5 e5 d5 c5:4',
    chords: 'C G F C Em Dm G C',
  },
  // Through a telescope one hears nothing. So somebody has to play the piano to it.
  waltz: {
    beat: 0.36,
    bar: 3,
    voice: 'piano',
    steps: [
      [0, 0],
      [1, 1],
      [1, 2],
      [2, 1],
      [2, 2],
    ],
    lead: 'b4 d5 g5 b5:2 a5 f#5 a5 d5 c6:2 a5 g5 e5 b4 g5:2 f#5 e5 g5 e5 d5:3 b4 d5 g5 b5:2 a5 c6 b5 a5 e5:2 g5 f#5 e5 d5 c5 a4 f#5 g5:3 g5:2 d5',
    chords: 'G G D D Em Em C D G G Am Am D D G G',
  },
  gallop: {
    beat: 0.2,
    bar: 4,
    voice: 'piano',
    steps: [
      [0, 0],
      [1, 1],
      [1, 2],
      [2, 0],
      [3, 1],
      [3, 2],
    ],
    lead: 'g5 e5 g5 e5 c6:2 g5:2 a5 f5 a5 c6 g5:4 d5 g5 b5 g5 e5 g5 c6:2 f#5 a5 d6 a5 b5:2 g5:2 g5 e5 g5 e5 c6:2 g5:2 a5 c6 f5 a5 d5:2 f5:2 e5 g5 c6 e5 d5 b4 d5 g5 c5:2 e5:2 c5:4',
    chords: 'C C F C G C D G C C F Dm C G C C',
  },
  sneak: {
    beat: 0.33,
    bar: 4,
    voice: 'piano',
    steps: [
      [0, 0],
      [2, 2],
    ],
    lead: 'a4 r c5 r e5:2 d#5 e5 r e5 c5 a4 b4:2 r:2 b4 r d5 r f5:2 e5 f5 r d5 b4 g#4 a4:2 r:2',
    chords: 'Am Am Am Em Dm Dm E Am',
  },
  cradle: {
    beat: 0.62,
    bar: 3,
    voice: 'box',
    steps: [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
    lead: 'c5:2 f5 a5:2 g5 f5 d5 f5 c5:3 d5:2 f5 a#5:2 a5 g5 e5 g5 f5:3',
    chords: 'F F A# F Dm Gm C F',
  },
  parade: {
    beat: 0.36,
    bar: 4,
    voice: 'piano',
    steps: [
      [0, 0],
      [1, 1],
      [1, 2],
      [2, 2],
      [3, 1],
      [3, 2],
    ],
    lead: 'd5 d5 f#5 a5 d6:2 a5:2 b5 g5 b5 d6 a5:4 f#5 f#5 a5 f#5 d5:2 b4:2 c#5 e5 a4 c#5 d5:4',
    chords: 'D D G A D Bm A D',
  },
  stroll: {
    beat: 0.29,
    bar: 4,
    voice: 'piano',
    steps: [
      [0, 0],
      [1, 1],
      [1, 2],
      [2, 2],
      [3, 1],
    ],
    lead: 'c5 f5 a5 f5 g5 a5 f5:2 e5 g5 a#5 g5 a5 g5 e5:2 c5 f5 a5 c6 d6 c6 a5:2 a#5 g5 e5 g5 f5:4',
    chords: 'F F C C F Dm C F',
  },
};
/** Everything one hears in one round, in order: { at, hz, long, lead }, times in seconds. */
export function score({ beat, bar, lead, chords, steps }) {
  const out = [];
  let at = 0;
  for (const note of lead.split(' ')) {
    const [name, beats = 1] = note.split(':');
    // An r is a rest.
    if (name !== 'r') out.push({ at: at * beat, hz: pitch(name), long: Number(beats) * beat, lead: true });
    at += Number(beats);
  }
  chords.split(' ').forEach((name, n) => {
    const notes = triad(name);
    for (const [when, which] of steps)
      out.push({ at: (n * bar + when) * beat, hz: notes[which], long: beat * 0.9, lead: false });
  });
  return { notes: out.sort((a, b) => a.at - b.at), long: at * beat };
}
const VOICES = {
  pipe(sound, { hz, long }, at, level) {
    sound.tone(hz, { at, seconds: Math.max(0.16, long * 1.05), level: level * 0.034, type: 'triangle' });
    sound.tone(hz * 2, { at, seconds: Math.max(0.1, long * 0.5), level: level * 0.007 });
  },
  bell: (sound, { hz }, at, level) => sound.bell(hz, at, level * 0.03),
  piano(sound, { hz, long }, at, level) {
    sound.tone(hz, { at, seconds: Math.max(0.24, long * 1.25), level: level * 0.032, type: 'triangle' });
    sound.tone(hz * 2, { at, seconds: Math.max(0.14, long * 0.6), level: level * 0.01 });
  },
  box(sound, { hz }, at, level) {
    sound.tone(hz * 2, { at, seconds: 0.6, level: level * 0.022 });
    sound.tone(hz * 4, { at, seconds: 0.25, level: level * 0.007 });
  },
};

export class Band {
  /** Which tune is on, and when its present round has begun, by the clock of the sound. */
  tune = null;
  constructor(sound) {
    this.sound = sound;
  }
  /** id: of the feast, or null. level: from 0 to 1. To be called in every picture. */
  play(id, level) {
    const { sound } = this;
    const name = TUNES[id] ? id : null;
    if (!name || level < 0.03 || !sound.ready) {
      this.tune = null;
      return;
    }
    const now = sound.ctx.currentTime;
    if (this.tune?.name !== name || now > this.tune.until + 0.6)
      this.tune = { name, ...score(TUNES[name]), from: now + 0.12, n: 0, until: now };
    const { tune } = this;
    tune.until = now + 0.3;
    for (;;) {
      const note = tune.notes[tune.n];
      const at = tune.from + note.at - now;
      if (at > 0.3) return;
      if (at > -0.05) {
        if (note.lead) VOICES[TUNES[name].voice](sound, note, Math.max(0, at), level);
        else sound.tone(note.hz, { at: Math.max(0, at), seconds: note.long, level: level * 0.013 });
      }
      tune.n += 1;
      if (tune.n < tune.notes.length) continue;
      tune.n = 0;
      tune.from += tune.long;
    }
  }
}
