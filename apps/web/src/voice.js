/*
 * The voices of Plauderkiste: every syllable is a short tone, planned from the text and the
 * character's pitch. Shortened from packages/shared/src/sound.ts and apps/web/src/room/sound.ts.
 */
const WORD_MS = { 1: 520, 2: 400, 3: 300 };
const VOWELS = new Set('aàáâäeèéêiìíoòóôöuùúüy');
const MELODY = {
  warm: { low: 0.86, span: 0.34, glide: 0.9 },
  bright: { low: 0.9, span: 0.3, glide: 1.16 },
  gruff: { low: 0.84, span: 0.3, glide: 0.8 },
  soft: { low: 0.92, span: 0.24, glide: 1.06 },
  reedy: { low: 0.86, span: 0.38, glide: 1.1 },
  round: { low: 0.88, span: 0.32, glide: 0.84 },
  // New: every syllable rises like an air bubble and ends in the open.
  bubble: { low: 0.86, span: 0.3, glide: 1.5 },
};
const PARTS = {
  warm: [
    { type: 'triangle', times: 1, level: 0.13, lasts: 1, attack: 0.015, cut: 5.5 },
    { type: 'sine', times: 2, level: 0.03, lasts: 0.75, attack: 0.015 },
  ],
  bright: [
    { type: 'sine', times: 1, level: 0.11, lasts: 1, attack: 0.01 },
    { type: 'triangle', times: 2, level: 0.025, lasts: 0.78, attack: 0.01 },
  ],
  gruff: [
    { type: 'sawtooth', times: 1, level: 0.145, lasts: 1, attack: 0.008, cut: 3.5 },
    { type: 'triangle', times: 0.5, level: 0.06, lasts: 1, attack: 0.012 },
  ],
  soft: [
    { type: 'sine', times: 1, level: 0.11, lasts: 1, attack: 0.024 },
    { type: 'sine', times: 2, level: 0.012, lasts: 0.6, attack: 0.024 },
  ],
  reedy: [
    { type: 'square', times: 1, level: 0.09, lasts: 1, attack: 0.01, cut: 3 },
    { type: 'triangle', times: 3, level: 0.024, lasts: 0.7, attack: 0.01 },
  ],
  round: [
    { type: 'sine', times: 1, level: 0.11, lasts: 1, attack: 0.012 },
    { type: 'sine', times: 3, level: 0.045, lasts: 0.45, attack: 0.005 },
  ],
  bubble: [
    { type: 'sine', times: 1, level: 0.12, lasts: 0.82, attack: 0.008 },
    { type: 'sine', times: 2, level: 0.03, lasts: 0.5, attack: 0.004 },
  ],
};
const BEEPS = [0.75, 1, 1.25, 1.5, 2];

export const VOICES = {
  bolle: { pitch: 138, pace: 0.85, timbre: 'warm' },
  pixel: { pitch: 720, pace: 1.1, timbre: 'beep' },
  flora: { pitch: 350, pace: 1.15, timbre: 'bright' },
  fluffi: { pitch: 440, pace: 1.1, timbre: 'bubble' },
  hugo: { pitch: 220, pace: 1, timbre: 'warm' },
  bodo: { pitch: 175, pace: 0.9, timbre: 'warm' },
  funki: { pitch: 247, pace: 1.15, timbre: 'gruff' },
  gigi: { pitch: 300, pace: 0.85, timbre: 'soft' },
  okto: { pitch: 330, pace: 1.05, timbre: 'round' },
  mimi: { pitch: 520, pace: 0.8, timbre: 'soft' },
  theo: { pitch: 131, pace: 0.7, timbre: 'round' },
  // The two biggest have the deepest voices, but still high enough for small loudspeakers.
  tower: { pitch: 104, pace: 0.62, timbre: 'warm' },
  whale: { pitch: 122, pace: 0.55, timbre: 'warm' },
};

/** When each word appears: longer words and full stops take longer. */
export function wordStarts(text, level) {
  const base = WORD_MS[level];
  let at = 0;
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      let ms = base * (0.55 + Math.min(word.length, 12) * 0.075);
      if (/[.!?…]$/.test(word)) ms += base * 0.7;
      else if (/[,:;]$/.test(word)) ms += base * 0.35;
      const start = at;
      at += ms;
      return { word, start, ms };
    });
}

function syllables(word) {
  let count = 0;
  let inRun = false;
  for (const letter of word.toLowerCase()) {
    const vowel = VOWELS.has(letter);
    if (vowel && !inRun) count += 1;
    inRun = vowel;
  }
  return count || 1;
}

export function babble(words, voice) {
  const notes = [];
  for (const { word, start, ms } of words) {
    const beep = voice.timbre === 'beep';
    const count = Math.min(syllables(word), 4, Math.max(1, Math.floor(ms / (beep ? 80 : 60))));
    const share = ms / count;
    const step = Math.min(share * 0.62, 150) + share * 0.38;
    const asks = /\?["”“»)]*$/.test(word);
    const ends = /[.!…]["”“»)]*$/.test(word);
    for (let i = 0; i < count; i += 1) {
      const last = i === count - 1;
      let seed = i * 7;
      for (const letter of word) seed = (seed * 31 + letter.codePointAt(0)) % 997;
      const at = start + i * step;
      if (beep) {
        let ratio = BEEPS[seed % 5];
        if (last && asks) ratio = 1.5;
        else if (last && ends) ratio = seed % 3 ? 1 : 0.75;
        notes.push({
          at,
          ms: Math.min(90, Math.max(45, step - 35)),
          hz: voice.pitch * ratio,
          to: voice.pitch * (last && asks ? 2 : ratio),
        });
      } else {
        const { low, span, glide } = MELODY[voice.timbre];
        const hz = voice.pitch * (low + ((seed % 100) / 100) * span) * (last && asks ? 1.22 : 1);
        notes.push({ at, ms: Math.min(102 / voice.pace, step), hz, to: hz * glide });
      }
    }
  }
  return notes;
}

/** How high a wheel on a rope sings when it hardly turns, and at its fastest. */
const WHEEL = [95, 390];

export class Sound {
  on = true;
  /** How loud everything is, from 0 to 1. */
  much = 1;
  ctx = null;
  buffers = new Map();

  /** A browser stays silent until the page has been touched. */
  unlock() {
    if (!this.on) return;
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -9;
      limiter.ratio.value = 8;
      this.tap = this.ctx.createGain();
      this.tap.gain.value = this.much ** 2;
      limiter.connect(this.tap).connect(this.ctx.destination);
      this.out = limiter;
      this.shore();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }
  toggle() {
    this.on = !this.on;
    if (this.on) this.unlock();
    else this.ctx?.suspend().catch(() => {});
    return this.on;
  }
  /** much: from 0, where nothing is played at all, to 1. */
  set(much) {
    this.much = much || this.much;
    this.tap?.gain.setTargetAtTime(this.much ** 2, this.ctx.currentTime, 0.03);
    if (much > 0 !== this.on) this.toggle();
  }
  /** Silence while the page is in the background. */
  pause(away) {
    if (this.on) this.ctx?.[away ? 'suspend' : 'resume']().catch(() => {});
  }
  get ready() {
    return this.on && this.ctx?.state === 'running';
  }

  /** The surf: soft noise that swells and ebbs. */
  shore() {
    const { ctx } = this;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let v = 0;
    for (let i = 0; i < data.length; i += 1) {
      v = v * 0.985 + (Math.random() * 2 - 1) * 0.06;
      data[i] = v;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const amp = ctx.createGain();
    amp.gain.value = 0.05;
    const swell = ctx.createOscillator();
    swell.frequency.value = 0.13;
    const depth = ctx.createGain();
    depth.gain.value = 0.035;
    swell.connect(depth).connect(amp.gain);
    source.connect(amp).connect(this.out);
    source.start();
    swell.start();
    this.surf = amp;
    // Rain is the bright part of a noise, wind a dark one that rises and falls. Both are silent until the weather turns.
    const air = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const noise = air.getChannelData(0);
    for (let i = 0; i < noise.length; i += 1) noise[i] = Math.random() * 2 - 1;
    const voice = (type, hz, q) => {
      const from = ctx.createBufferSource();
      from.buffer = air;
      from.loop = true;
      const filter = ctx.createBiquadFilter();
      Object.assign(filter, { type });
      filter.frequency.value = hz;
      filter.Q.value = q;
      const level = ctx.createGain();
      level.gain.value = 0;
      from.connect(filter).connect(level).connect(this.out);
      from.start();
      return { filter, level };
    };
    this.rain = voice('highpass', 2600, 0.3);
    this.gale = voice('bandpass', 420, 1.1);
    this.glide = voice('bandpass', 420, 0.8);
    // A wheel on a rope sings, and the faster it turns the higher.
    const wheel = ctx.createOscillator();
    Object.assign(wheel, { type: 'triangle' });
    wheel.frequency.value = WHEEL[0];
    const hum = ctx.createGain();
    hum.gain.value = 0;
    wheel.connect(hum).connect(this.out);
    wheel.start();
    this.wheel = { tone: wheel.frequency, level: hum };
    const howl = ctx.createOscillator();
    howl.frequency.value = 0.21;
    const by = ctx.createGain();
    by.gain.value = 170;
    howl.connect(by).connect(this.gale.filter.frequency);
    howl.start();
  }
  /** How loud rain and wind are, 0 to 1. */
  weather(rain, wind) {
    if (!this.rain) return;
    for (const [one, much, full] of [
      [this.rain, rain, 0.028],
      [this.gale, wind, 0.055],
    ]) {
      if (Math.abs((one.much ?? 0) - much) < 0.01) continue;
      one.much = much;
      one.level.gain.setTargetAtTime(much * full, this.ctx.currentTime, 0.6);
    }
  }
  /** Something slides over ice: 0 is standing still and 1 as fast as it gets. rough: how deep it is in the snow beside it. */
  slides(speed, rough = 0) {
    if (!this.glide) return;
    const { level, filter } = this.glide;
    const now = this.ctx.currentTime;
    level.gain.setTargetAtTime(speed * (0.05 + 0.05 * rough), now, 0.07);
    filter.frequency.setTargetAtTime(420 + 1500 * speed - 700 * rough * speed, now, 0.09);
    // Whoever slides says so in every picture. While the menu is open nobody does, and it gets quiet by itself.
    clearTimeout(this.fading);
    if (speed) this.fading = setTimeout(() => this.slides(0), 300);
  }
  /** Something rolls along a rope: 0 is standing still and 1 as fast as it gets. blows: the wind helps. */
  whirrs(speed, blows = false) {
    if (!this.glide) return;
    const { glide, wheel, ctx } = this;
    const now = ctx.currentTime;
    const [low, high] = WHEEL;
    wheel.level.gain.setTargetAtTime(speed * 0.03, now, 0.06);
    wheel.tone.setTargetAtTime(low + (high - low) * speed, now, 0.12);
    glide.level.gain.setTargetAtTime(speed * (blows ? 0.075 : 0.035), now, 0.1);
    glide.filter.frequency.setTargetAtTime(700 + 1500 * speed, now, 0.12);
    clearTimeout(this.fading);
    if (speed) this.fading = setTimeout(() => this.whirrs(0), 300);
  }

  /** loud: 1 is as ever. */
  speak(words, voice, loud = 1) {
    this.hush();
    if (!this.ready) return;
    const { ctx } = this;
    const out = ctx.createGain();
    out.gain.value = loud;
    out.connect(this.out);
    const startAt = ctx.currentTime + 0.03;
    const notes = babble(words, voice);
    const last = notes.at(-1);
    if (!last) return;
    const endAt = startAt + (last.at + last.ms) / 1000 + 0.06;
    this.sources = [];
    const line = (type) => {
      const source = ctx.createOscillator();
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0, startAt);
      if (type) source.type = type;
      source.start(startAt);
      source.stop(endAt);
      this.sources.push(source);
      return { source, amp };
    };
    if (voice.timbre === 'beep') {
      const { source, amp } = line();
      source.setPeriodicWave(
        ctx.createPeriodicWave(new Float32Array(8), Float32Array.from([0, 1, 0, 0.28, 0, 0.12, 0, 0.05])),
      );
      source.connect(amp).connect(out);
      for (const { at, ms, hz, to } of notes) {
        const t = startAt + at / 1000;
        source.frequency.setValueAtTime(hz, t);
        if (to !== hz) source.frequency.exponentialRampToValueAtTime(to, t + ms / 1000);
        amp.gain.setValueAtTime(0, t);
        amp.gain.linearRampToValueAtTime(0.05, t + 0.006);
        amp.gain.setValueAtTime(0.05, t + ms / 1000 - 0.03);
        amp.gain.linearRampToValueAtTime(0, t + ms / 1000);
      }
      return;
    }
    for (const part of PARTS[voice.timbre]) {
      const { source, amp } = line(part.type);
      if (part.cut) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = voice.pitch * part.cut;
        source.connect(filter).connect(amp).connect(out);
      } else source.connect(amp).connect(out);
      for (const { at, ms, hz, to } of notes) {
        const t = startAt + at / 1000;
        const length = (ms / 1000) * part.lasts;
        source.frequency.setValueAtTime(hz * part.times, t);
        source.frequency.exponentialRampToValueAtTime(to * part.times, t + length);
        amp.gain.setValueAtTime(0.0001, t);
        amp.gain.exponentialRampToValueAtTime(part.level, t + Math.min(part.attack, length * 0.4));
        amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
        amp.gain.setValueAtTime(0, t + length);
      }
    }
  }
  hush() {
    for (const source of this.sources ?? []) {
      try {
        source.stop();
      } catch {
        // It had already ended.
      }
    }
    this.sources = [];
  }

  /** hold: the share of its time in which it is as loud as at the beginning. Without it a tone dies away at once, as if struck. */
  tone(from, { to = from, at = 0, seconds = 0.12, level = 0.06, type = 'sine', hold = 0 } = {}) {
    if (!this.ready) return;
    const { ctx } = this;
    const start = ctx.currentTime + at;
    const source = ctx.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(from, start);
    if (to !== from) source.frequency.exponentialRampToValueAtTime(to, start + seconds);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(level, start + 0.006);
    if (hold) amp.gain.setValueAtTime(level, start + Math.max(0.006, seconds * hold));
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(amp).connect(this.out);
    source.start(start);
    source.stop(start + seconds + 0.02);
  }
  bell(hz, at = 0, level = 0.07) {
    this.tone(hz, { at, seconds: 0.8, level });
    this.tone(hz * 2, { at, seconds: 0.5, level: level * 0.32 });
    this.tone(hz * 3.01, { at, seconds: 0.28, level: level * 0.14 });
  }
  fanfare() {
    [523.25, 659.25, 783.99].forEach((hz, i) =>
      this.tone(hz, { type: 'triangle', at: i * 0.11, seconds: i === 2 ? 0.24 : 0.15, level: 0.07 }),
    );
    [1046.5, 1318.5, 1568].forEach((hz, i) => this.bell(hz, 0.42 + i * 0.2));
  }
  /** One of the recorded sounds of a character, such as a laugh. */
  async emote(id, name) {
    if (!this.ready) return;
    const url = `sounds/${id}/${name}.mp3`;
    if (!this.buffers.has(url))
      this.buffers.set(
        url,
        fetch(url)
          .then((r) => r.arrayBuffer())
          .then((b) => this.ctx.decodeAudioData(b))
          .catch(() => null),
      );
    const buffer = await this.buffers.get(url);
    if (!buffer || !this.ready) return;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const amp = this.ctx.createGain();
    amp.gain.value = 0.7;
    source.connect(amp).connect(this.out);
    source.start();
  }
}
