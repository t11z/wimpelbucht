/* What the hands do can be heard: short tones, one for each kind of work. */
const tri = 'triangle';

export function noises(sound) {
  const run = (list, step, more) =>
    list.forEach((hz, n) => sound.tone(hz, { at: n * step, seconds: 0.15, level: 0.06, type: tri, ...more }));
  const thud = (hz, at = 0) => sound.tone(hz, { to: hz * 0.58, at, seconds: 0.09, level: 0.1, type: tri });
  /** Each thing one picks up right after the last sounds a little higher. */
  let [height, since] = [0, 0];
  return {
    /** Somebody has pushed against a lot of icicles. */
    icicles() {
      for (const [n, hz] of [2093, 2637, 1760, 3136, 2349].entries()) sound.bell(hz, n * 0.11, 0.022);
    },
    /** A bell that hangs over a slide. near: 1 for whoever hits it, and less from afar. */
    slideBell(tone, near = 1) {
      const hz = 440 * 2 ** ((tone - 69) / 12);
      sound.bell(hz, 0, 0.1 * near);
      sound.bell(hz * 1.5, 0.09, 0.03 * near);
    },
    tick: () => sound.tone(520, { to: 640, seconds: 0.07, level: 0.05, type: tri }),
    pick() {
      const now = performance.now();
      height = now - since < 2600 ? Math.min(7, height + 1) : 0;
      since = now;
      const hz = 440 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][height] / 12);
      sound.tone(hz, { to: hz * 1.12, seconds: 0.12, level: 0.07, type: tri });
      sound.tone(hz * 2, { at: 0.05, seconds: 0.1, level: 0.03 });
    },
    /** Something is pulled out of the ground. */
    pluck: () => sound.tone(230 + 90 * Math.random(), { to: 560, seconds: 0.06, level: 0.045, type: tri }),
    stairs: (up) => [0, 0.21, 0.42, 0.63, 0.84, 1.05].forEach((at, n) => thud(190 + (up ? n : 5 - n) * 14, at)),
    crate: () => [0, 0.09].forEach((at, n) => thud(n ? 165 : 240, at)),
    knock: () => [0, 0.16, 0.32].forEach((at) => thud(230, at)),
    /** Hello over there. */
    hail: () => run([523, 784], 0.1, { seconds: 0.12, level: 0.05 }),
    build() {
      [0, 0.12, 0.24].forEach((at) => thud(210, at));
      run([392, 523, 659], 0.07, { at: 0.36 });
    },
    dig: () => [0, 0.17].forEach((at) => sound.tone(140, { to: 70, at, seconds: 0.13, level: 0.12, type: tri })),
    saw: () =>
      [0, 0.14, 0.28, 0.42].forEach((at, n) =>
        sound.tone(n % 2 ? 190 : 240, { to: n % 2 ? 240 : 180, at, seconds: 0.12, level: 0.035, type: 'sawtooth' }),
      ),
    loom: () => [0, 0.13, 0.3, 0.43].forEach((at, n) => thud(n % 2 ? 330 : 270, at)),
    icesaw: () => [0, 0.12, 0.24].forEach((at, n) => sound.bell(1400 + n * 260, at, 0.035)),
    water: () =>
      [0, 0.06, 0.11, 0.19, 0.24].forEach((at, n) =>
        sound.tone(700 + ((n * 370) % 500), { to: 1300, at, seconds: 0.06, level: 0.03 }),
      ),
    sow: () => run([330, 392, 330, 440], 0.07, { seconds: 0.06, level: 0.05 }),
    reap: () => run([392, 494, 587, 784], 0.06),
    /** A border that is shut now, has got a door, or is open. */
    border: [
      () =>
        [0, 0.08, 0.16].forEach((at, n) =>
          sound.tone(190 + n * 24, { to: 110, at, seconds: 0.08, level: 0.11, type: tri }),
        ),
      () => {
        sound.tone(300, { to: 180, seconds: 0.1, level: 0.09, type: tri });
        sound.bell(1318, 0.12, 0.045);
      },
      () => run([392, 523, 659], 0.055),
    ],
    grow() {
      run([262, 330, 392, 523], 0.06, { level: 0.07 });
      thud(150, 0.26);
    },
    paint: () => sound.tone(700, { to: 1100, seconds: 0.13, level: 0.035 }),
    put: () => sound.tone(330, { to: 200, seconds: 0.1, level: 0.09, type: tri }),
    yes: () => [784, 988, 1319].forEach((hz, n) => sound.bell(hz, n * 0.1, 0.05)),
    door: () => sound.tone(300, { to: 190, seconds: 0.16, level: 0.07, type: tri }),
    /** The door falls shut behind one, a moment after one has let go of it. */
    latch: () => sound.tone(150, { to: 96, at: 0.36, seconds: 0.09, level: 0.08, type: tri }),
    star: () => [1046.5, 1318.5, 1568].forEach((hz, n) => sound.bell(hz, n * 0.09, 0.05)),
    /** Another pennant hangs on the line of what one has learned. */
    learned: () => [784, 1046.5].forEach((hz, n) => sound.bell(hz, n * 0.11, 0.05)),
    gone: () => run([392, 330, 247], 0.07),
    no: () => sound.tone(220, { to: 160, seconds: 0.16, level: 0.06, type: tri }),
    night: () => [523, 440, 392, 330].forEach((hz, n) => sound.bell(hz, n * 0.24, 0.035)),
    morning: () => [392, 523, 659, 784].forEach((hz, n) => sound.bell(hz, n * 0.14, 0.04)),
    /** Something goes up into the wind. */
    swish: () =>
      [
        [260, 760],
        [390, 1140],
      ].forEach(([hz, to], n) => sound.tone(hz, { to, at: n * 0.04, seconds: 0.4, level: 0.026 })),
    /** The air, on the way through the middle of a swing. fast: from 0 to 1. front: that is where one is going. */
    whoosh: (fast, front) =>
      sound.tone(front ? 210 : 170, { to: front ? 430 : 300, seconds: 0.55, level: 0.055 * fast ** 2 }),
    /** The ropes, where a swing turns around. high: from 0 to 1. */
    ropes: (high) => sound.tone(150, { to: 112, seconds: 0.2, level: 0.016 * high, type: 'sawtooth' }),
    /** Somebody gives a swing a push. good: from 0 to 1. */
    push: (good) => {
      sound.tone(260, { to: 260 + 420 * good, seconds: 0.2, level: 0.03 + 0.03 * good, type: tri });
      if (good > 0.9) sound.tone(780, { to: 1040, at: 0.09, seconds: 0.12, level: 0.022 });
    },
    page: () => sound.tone(900, { to: 500, seconds: 0.09, level: 0.03 }),
    /** At the string, under the sand and on the hand. */
    nibble: () => [0, 0.07].forEach((at) => sound.tone(620, { to: 760, at, seconds: 0.05, level: 0.05, type: tri })),
    bite() {
      sound.tone(300, { to: 90, seconds: 0.2, level: 0.13, type: tri });
      [0.05, 0.1, 0.16].forEach((at, n) =>
        sound.tone(500 + n * 180, { to: 900 + n * 160, at, seconds: 0.07, level: 0.04 }),
      );
    },
    jump: () => sound.tone(260, { to: 780, seconds: 0.26, level: 0.08, type: tri }),
    under: (far = 0) => sound.tone(150, { to: 84, seconds: 0.11, level: 0.14 * (1 - 0.8 * far), type: tri }),
    back: () => sound.tone(205, { to: 120, seconds: 0.1, level: 0.12, type: tri }),
    /** A stroke of the brush, a peg on the line, and the big moment. */
    stroke: () => sound.tone(1500 + Math.random() * 300, { to: 900, seconds: 0.16, level: 0.012, type: tri }),
    pin: () =>
      [0, 0.09].forEach((at, n) =>
        sound.tone(n ? 620 : 480, { to: n ? 500 : 400, at, seconds: 0.05, level: 0.08, type: tri }),
      ),
    fanfare: () => sound.fanfare(),
    /** Many hands, or as many leaves. much: from 0 to 1. */
    applause(much = 1) {
      const many = Math.round(12 + 26 * much);
      for (let n = 0; n < many; n += 1)
        sound.tone(1300 + Math.random() * 1500, {
          to: 700,
          at: (n / many) * (0.8 + much) + Math.random() * 0.07,
          seconds: 0.022,
          level: 0.018 * Math.sin(((n + 0.5) / many) * Math.PI),
          type: 'square',
        });
    },
    land: () => [784, 1175].forEach((hz, n) => sound.bell(hz, n * 0.09, 0.035)),
    /** Something falls into the pot, the pot bubbles, and a lid is lifted. */
    plop(n = 0) {
      sound.tone(210 + n * 45, { to: 620 + n * 90, seconds: 0.1, level: 0.1, type: tri });
      sound.tone(900, { to: 1500, at: 0.07, seconds: 0.05, level: 0.03 });
    },
    bubble: () =>
      sound.tone(260 + Math.random() * 240, { to: 520 + Math.random() * 300, seconds: 0.06, level: 0.035, type: tri }),
    lid: () => [1175, 1480].forEach((hz, n) => sound.bell(hz, n * 0.05, 0.03)),
    /** One more plant is marked, and each of them sounds higher than the last one. */
    mark(n) {
      const step = Math.min(n, 14);
      const hz = 523 * 2 ** ([0, 2, 4, 7, 9][step % 5] / 12 + Math.floor(step / 5));
      sound.tone(hz, { seconds: 0.09, level: 0.045, type: tri });
    },
    /** Wicker creaks a little when one takes it on one's arm. */
    basket: () =>
      [330, 410, 370].forEach((hz, n) =>
        sound.tone(hz, { to: hz * 1.12, at: n * 0.045, seconds: 0.05, level: 0.02, type: tri }),
      ),
    /** The fire on the beach. near: from 0 to 1. */
    crackle: (near = 1) =>
      sound.tone(800 + Math.random() * 1700, {
        to: 230,
        seconds: 0.016 + Math.random() * 0.02,
        level: 0.045 * near,
        type: 'square',
      }),
    step: () => sound.tone(150, { to: 100, seconds: 0.04, level: 0.012, type: tri }),
    /** Hinges, going up or coming down. */
    creak(up) {
      sound.tone(up ? 170 : 260, { to: up ? 290 : 150, seconds: 0.26, level: 0.022, type: 'sawtooth' });
      if (up) sound.tone(290, { to: 240, at: 0.24, seconds: 0.12, level: 0.016, type: 'sawtooth' });
      else thud(150, 0.3);
    },
    click: () =>
      [0, 0.03].forEach((at, n) =>
        sound.tone(n ? 900 : 1500, { to: n ? 500 : 900, at, seconds: 0.025, level: 0.05, type: 'square' }),
      ),
    quack: () =>
      [0, 0.17].forEach((at, n) =>
        sound.tone(n ? 520 : 600, { to: n ? 330 : 400, at, seconds: 0.12, level: 0.04, type: 'sawtooth' }),
      ),
    /** A key of the piano. long: in seconds. */
    key(hz, { at = 0, long = 0.8, level = 0.075 } = {}) {
      sound.tone(hz, { at, seconds: Math.max(0.3, long), level, type: tri });
      sound.tone(hz * 2, { at, seconds: Math.max(0.16, long * 0.5), level: level * 0.3 });
    },
    strike: (n = 0) => sound.bell(330, n * 0.62, 0.07),
    /** Many small feet on wood. */
    steps: () =>
      [0, 0.08, 0.17, 0.25, 0.34, 0.42].forEach((at) =>
        sound.tone(1000 + Math.random() * 500, { to: 560, at, seconds: 0.022, level: 0.014, type: 'square' }),
      ),
    stamp: () => [0, 0.13].forEach((at) => thud(120, at)),
    buzz: () => sound.tone(118, { to: 122, seconds: 0.5, level: 0.018, type: 'sawtooth' }),
    /** In, and out again with a whistle at the end. */
    snore() {
      sound.tone(76, { to: 104, seconds: 0.85, level: 0.024, type: 'sawtooth' });
      sound.tone(920, { to: 640, at: 1.15, seconds: 0.75, level: 0.012 });
    },
    /** Drawing breath for so many seconds, and then it bursts out. */
    sneeze(at = 0) {
      [0, 0.24, 0.5].forEach((k, n) =>
        sound.tone(300 + n * 90, { to: 380 + n * 110, at: at * k, seconds: 0.16, level: 0.03 + n * 0.008 }),
      );
      sound.tone(1900, { to: 260, at, seconds: 0.1, level: 0.05, type: 'square' });
      sound.tone(420, { to: 170, at: at + 0.06, seconds: 0.24, level: 0.09, type: tri });
    },
    /** Somebody as large as a house is stroked: it hums in the ground, in and out. */
    purr(seconds) {
      for (let at = 0; at < seconds; at += 0.052) {
        const k = Math.sin(((at % 1.6) / 1.6) * Math.PI);
        sound.tone(46 + 9 * k, { to: 40, at, seconds: 0.046, level: 0.05 * (0.35 + 0.65 * k), type: tri });
      }
    },
    /** And has to sneeze, after so many seconds of drawing breath. */
    greatSneeze(after) {
      [0, 0.34, 0.68].forEach((k, n) =>
        sound.tone(120 + n * 36, {
          to: 168 + n * 52,
          at: after * k,
          seconds: 0.42,
          level: 0.05 + n * 0.012,
          type: tri,
        }),
      );
      sound.tone(760, { to: 90, at: after, seconds: 0.22, level: 0.09, type: 'square' });
      sound.tone(190, { to: 48, at: after + 0.05, seconds: 0.7, level: 0.16, type: tri });
      [2093, 2637, 3136, 2349, 2794, 3520].forEach((hz, n) => sound.bell(hz, after + 0.3 + n * 0.13, 0.016));
    },
    /** A yawn that goes on for a while. */
    yawn() {
      sound.tone(150, { to: 262, seconds: 0.9, level: 0.05, type: tri, hold: 0.7 });
      sound.tone(262, { to: 98, at: 0.8, seconds: 1.3, level: 0.06, type: tri, hold: 0.6 });
    },
    /** Somebody turns to air: one star after the other is where it belongs. */
    skyward: () =>
      [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24].forEach((step, n) =>
        sound.bell(392 * 2 ** (step / 12), 0.5 + n * 0.62, 0.03),
      ),
    /** A rooster who is made of screws. He has the tune, and something in his neck is loose. near: 1 for whoever is below him. */
    crow(near = 1) {
      for (const [from, to, at, seconds] of [
        [587, 660, 0, 0.11],
        [784, 880, 0.15, 0.11],
        [698, 740, 0.31, 0.13],
        [988, 720, 0.49, 0.66],
      ]) {
        sound.tone(from, { to, at, seconds, level: 0.034 * near, type: 'sawtooth', hold: 0.6 });
        sound.tone(from * 2.01, { to: to * 2.01, at, seconds, level: 0.011 * near, type: 'square', hold: 0.5 });
      }
      for (const at of [0.12, 0.28, 0.46, 1.2, 1.29])
        sound.tone(2100, { to: 1400, at, seconds: 0.02, level: 0.022 * near, type: 'square' });
    },
    /** It gets light where that has never happened before. */
    daybreak: (near = 1) =>
      [196, 294, 392, 494, 587, 784].forEach((hz, n) =>
        sound.tone(hz, { at: 1.1 + n * 0.17, seconds: 2.6 - n * 0.17, level: 0.026 * near, type: tri, hold: 0.3 }),
      ),
    sniff: () =>
      [0, 0.3].forEach((at, n) => sound.tone(1500 + n * 200, { to: 2500 + n * 300, at, seconds: 0.2, level: 0.012 })),
    /** The same as under the sand, behind the bark of a tree. */
    wood: (far = 0) => sound.tone(330, { to: 205, seconds: 0.08, level: 0.13 * (1 - 0.8 * far), type: tri }),
    /**
     * A bird. key: as on a piano. near: 1 for whoever stands beside it. hollow: it sounds like somebody who blows over a
     * bottle, and like a flute if not.
     */
    bird(key, { seconds, near = 1, hollow = false }) {
      const hz = 440 * 2 ** ((key - 69) / 12);
      if (hollow) {
        sound.tone(hz * 0.97, { to: hz, seconds, level: 0.085 * near, type: tri, hold: 0.55 });
        sound.tone(hz * 2, { seconds: seconds * 0.7, level: 0.009 * near, hold: 0.4 });
        return;
      }
      sound.tone(hz * 1.09, { to: hz, seconds: 0.05, level: 0.035 * near });
      sound.tone(hz, { to: hz * 0.985, at: 0.02, seconds, level: 0.055 * near, hold: 0.55 });
      sound.tone(hz * 2, { at: 0.02, seconds: seconds * 0.6, level: 0.007 * near });
    },
    /** The child, through its lips. What is too low for that comes out an octave higher. */
    whistle(key, { seconds, hollow = false }) {
      const hz = 440 * 2 ** ((key - 69) / 12 + (hollow ? 1 : 0));
      sound.tone(hz * 0.94, { to: hz, seconds: 0.07, level: 0.03 });
      sound.tone(hz, { to: hz * 1.004, at: 0.05, seconds, level: 0.05, hold: 0.6 });
    },
    /** Whoever lives in the old lime tree. */
    hoot: () =>
      [0, 0.3].forEach((at, n) =>
        sound.tone(n ? 330 : 370, { to: n ? 270 : 350, at, seconds: n ? 0.5 : 0.16, level: 0.07, type: tri }),
      ),
    /** Leaves, or whatever else lets go of a branch. */
    rustle: () =>
      [0, 0.05, 0.12, 0.17, 0.26].forEach((at) =>
        sound.tone(2200 + Math.random() * 1500, { to: 1200, at, seconds: 0.05, level: 0.014, type: 'square' }),
      ),
    /** A stone touches the water for the n-th time. */
    skip(n) {
      sound.tone(520 + n * 74, { to: 980 + n * 110, seconds: 0.07, level: 0.075, type: tri });
      sound.tone(1300 + n * 60, { at: 0.04, seconds: 0.05, level: 0.02 });
    },
    chirp: () =>
      [0, 0.09, 0.2].forEach((at, n) =>
        sound.tone(2500 + n * 260, { to: 3300 - n * 200, at, seconds: 0.06, level: 0.03 }),
      ),
    /** A cloth on glass. */
    squeak: (up) => sound.tone(up ? 900 : 1350, { to: up ? 1400 : 860, seconds: 0.15, level: 0.03 }),
    beep: () =>
      [0, 0.13].forEach((at, n) => sound.tone(n ? 1320 : 990, { at, seconds: 0.09, level: 0.035, type: 'square' })),
    puff: () => sound.tone(620, { to: 120, seconds: 0.28, level: 0.05 }),
    /** Glass on glass, one after the other. */
    chime: (n = 0) => sound.bell(1046.5 * 2 ** ([0, 4, 7, 12, 9, 7, 4][n % 7] / 12), 0, 0.04),
    /** What one eats and drinks. */
    crunch: () =>
      [0, 0.05, 0.11].forEach((at) =>
        sound.tone(900 + Math.random() * 800, { to: 280, at, seconds: 0.035, level: 0.035, type: 'square' }),
      ),
    slurp() {
      sound.tone(340, { to: 1080, seconds: 0.27, level: 0.024, type: 'sawtooth' });
      sound.tone(1500, { to: 2300, at: 0.05, seconds: 0.2, level: 0.012 });
    },
    lick: (n = 0) => sound.tone(540 + n * 60, { to: 860 + n * 60, seconds: 0.11, level: 0.045, type: tri }),
    /** An umbrella that springs open, or is folded. Drops on it, and a gust that gets under it. */
    flap(open) {
      sound.tone(open ? 230 : 640, { to: open ? 760 : 210, seconds: 0.13, level: 0.04, type: tri });
      thud(open ? 210 : 160, open ? 0.09 : 0.12);
    },
    patter: () => sound.tone(1500 + Math.random() * 1700, { to: 800, seconds: 0.02, level: 0.012, type: 'square' }),
    /** Somebody presses a button far away and begins to speak. */
    radio: () =>
      [
        [1180, 0, 0.05],
        [2300, 0.06, 0.03],
        [1700, 0.1, 0.025],
        [2600, 0.14, 0.03],
        [1480, 0.2, 0.07],
      ].forEach(([hz, at, seconds]) => sound.tone(hz, { to: hz * 0.93, at, seconds, level: 0.016, type: 'square' })),
    gust() {
      sound.tone(170, { to: 470, seconds: 0.55, level: 0.02, type: 'sawtooth' });
      sound.tone(470, { to: 200, at: 0.5, seconds: 0.6, level: 0.016, type: 'sawtooth' });
    },
    /** Seeds in a bag. */
    rattle: () =>
      [0, 0.04].forEach((at) =>
        sound.tone(1500 + Math.random() * 1100, { to: 700, at, seconds: 0.028, level: 0.026, type: 'square' }),
      ),
    /** A flute made of reed, and a bottle one blows across. far: from 0 to 1. */
    pipe(hz = 660, long = 0.25) {
      sound.tone(hz * 0.97, { to: hz, seconds: long + 0.08, level: 0.055, type: tri });
      sound.tone(hz * 2, { seconds: long, level: 0.012 });
    },
    horn(far = 0) {
      const much = 1 - 0.65 * far;
      const hz = far ? 98 : 147;
      sound.tone(hz * 0.96, { to: hz, seconds: 1.15, level: 0.11 * much, type: tri });
      sound.tone(hz * 1.5, { at: 0.04, seconds: 0.95, level: 0.035 * much, type: tri });
      sound.tone(hz * 3, { at: 0.02, seconds: 0.5, level: 0.012 * much });
    },
    /** Something spins, and slower and slower. */
    whirr: (k = 1) => sound.tone(260 + 480 * k, { to: 220 + 420 * k, seconds: 0.045, level: 0.016, type: 'square' }),
    drum: (deep) =>
      sound.tone(deep ? 128 : 205, { to: deep ? 62 : 118, seconds: 0.15, level: deep ? 0.17 : 0.12, type: tri }),
    /** Something is thrown. */
    /** One stroke each of what one does with one's hands. n: which one it is. */
    hoe(n) {
      sound.tone(150 + n * 8, { to: 68, seconds: 0.12, level: 0.12, type: tri });
      sound.tone(1100, { to: 420, seconds: 0.035, level: 0.018 });
    },
    nail(n) {
      thud(225 + n * 24, 0);
      sound.bell(1720 + n * 120, 0, 0.012);
    },
    pat: (n) => thud(n ? 170 : 130, 0),
    scatter: (n) =>
      [0, 0.05, 0.1].forEach((at, k) =>
        sound.tone([330, 392, 440][n] * [1, 1.19, 1.5][k], { at, seconds: 0.05, level: 0.04, type: tri }),
      ),
    splash: () =>
      [0, 0.04, 0.08, 0.13, 0.19, 0.26, 0.34].forEach((at, k) =>
        sound.tone(620 + ((k * 370) % 560), { to: 1300 - k * 70, at, seconds: 0.07, level: 0.034 }),
      ),
    shove(n) {
      thud(120 + n * 16, 0);
      sound.tone(150 + n * 40, { to: 230 + n * 50, seconds: 0.2, level: 0.02, type: 'sawtooth' });
    },
    sawing: (n) =>
      sound.tone(n % 2 ? 190 : 240, { to: n % 2 ? 250 : 175, seconds: 0.17, level: 0.036, type: 'sawtooth' }),
    shuttle: (n) => thud(n % 2 ? 330 : 270, 0),
    chisel: (n) => sound.bell(1400 + n * 190, 0, 0.034),
    /** Something flies over to somebody. */
    over: () => sound.tone(360, { to: 720, seconds: 0.14, level: 0.035, type: tri }),
    toss: () => sound.tone(420, { to: 900, seconds: 0.16, level: 0.04, type: tri }),
    whirl: () =>
      [0, 0.1, 0.22, 0.38, 0.6, 0.9].forEach((at, n) =>
        sound.tone(420 - n * 26, { to: 380 - n * 26, at, seconds: 0.05, level: 0.035 - n * 0.004, type: tri }),
      ),
    tumble() {
      sound.tone(240, { to: 620, seconds: 0.4, level: 0.05, type: tri });
      sound.tone(620, { to: 260, at: 0.4, seconds: 0.34, level: 0.05, type: tri });
      thud(170, 0.8);
    },
  };
}
