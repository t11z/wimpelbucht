/*
 * The line to the server of the household. It carries messages in both directions and mends itself: whoever walks out of
 * reach with a tablet goes on as soon as there is a net again. What the messages mean is up to whoever listens.
 */
import { BEAT } from '@wimpelbucht/protocol';
import { ask } from './ask.js';

/** Somebody at the other end says at least that nothing has happened. After so much silence there is nobody any more. */
const SILENCE = BEAT * 2.2;
/** So long one waits before the next try, in milliseconds. The last one counts for all that follow. */
const PAUSES = [200, 700, 1500, 3000, 5000];

/** Drawn anew for every page, so that the server knows whose numbers it hears. */
const drawn = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(12)))).replace(/[+/]/g, (s) =>
    s === '+' ? '-' : '_',
  );

export class Line {
  /** 'open', 'lost', or 'over' if it is never going to come back. */
  state = 'lost';
  /** Since when there has been no line, by the clock of performance.now(). */
  since = performance.now();
  /** Why it is over: 'elsewhere' or 'removed'. */
  why = null;
  #socket = null;
  #heard = 0;
  #tries = 0;
  #next = 0;
  #run = drawn();

  /** hear(message): something has arrived. turn(state): it is there again, or it is not. */
  constructor({ player, hear, turn }) {
    Object.assign(this, { player, hear, turn });
    this.#dial();
    setInterval(() => this.#check(), 5000);
    addEventListener('online', () => this.#hurry());
    document.addEventListener('visibilitychange', () => document.hidden || this.#check(true));
  }

  say(message) {
    if (this.#socket?.readyState === WebSocket.OPEN) this.#socket.send(JSON.stringify(message));
  }

  #dial() {
    clearTimeout(this.#next);
    const url = new URL('api/play', document.baseURI);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    url.search = new URLSearchParams({ player: this.player, run: this.#run });
    const socket = new WebSocket(url);
    this.#socket = socket;
    this.#heard = performance.now();
    socket.addEventListener('message', ({ data }) => {
      if (socket !== this.#socket) return;
      this.#heard = performance.now();
      const message = JSON.parse(data);
      if (message.t === 'stop') {
        this.#end(message.why);
        return;
      }
      // The first message holds everything. Before it there is nothing to go on with.
      this.hear(message);
      if (this.state !== 'open') this.#turn('open');
      this.#tries = 0;
    });
    socket.addEventListener('close', () => {
      if (socket === this.#socket) this.#lose();
    });
  }
  #lose() {
    this.#socket = null;
    if (this.state === 'over') return;
    if (this.state === 'open') {
      this.since = performance.now();
      this.#turn('lost');
    }
    const pause = PAUSES[Math.min(this.#tries, PAUSES.length - 1)];
    this.#tries += 1;
    // Nobody can tell from a line that does not come about whether there is no server, or whether it does not want to.
    if (this.#tries % 3 === 0) this.#inquire();
    this.#next = setTimeout(() => this.#dial(), pause * (0.8 + 0.4 * Math.random()));
  }
  async #inquire() {
    try {
      const { household } = await ask('state');
      if (!household?.players.some(({ id }) => id === this.player)) this.#end('removed');
    } catch {
      // Then there is no server, and it may come back.
    }
  }
  #end(why) {
    clearTimeout(this.#next);
    const socket = this.#socket;
    this.#socket = null;
    socket?.close();
    this.why = why;
    this.#turn('over');
  }
  /** Is there still somebody? A page that was asleep for an hour does not know that it has no line any more. */
  #check(now = false) {
    if (this.#socket && performance.now() - this.#heard > SILENCE) {
      const socket = this.#socket;
      this.#lose();
      socket.close();
      now = true;
    }
    if (now) this.#hurry();
  }
  #hurry() {
    if (this.#socket || this.state === 'over') return;
    this.#tries = 0;
    this.#dial();
  }
  #turn(state) {
    this.state = state;
    this.turn(state);
  }
}
