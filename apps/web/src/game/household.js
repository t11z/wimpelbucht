/*
 * Playing together: who is still up when one goes to bed, what the others do meanwhile, and what becomes of a page that
 * has lost its server. Whoever plays alone has none of this.
 */
import { keepPlace, leave, opened } from '../door/opened.js';
import { Others } from './others.js';
import { ME, store } from './store.js';
import { because, join, nameOf } from './words.js';

const $ = (id) => document.getElementById(id);
/** Whoever has not touched the page for so long is not there any more, nor is a page that nobody sees. Milliseconds. */
const [IDLE, HIDDEN] = [4 * 60_000, 60_000];
/** A line that is gone for a moment is nobody's business. Then it is said, and after a while the game waits for it. */
const [SAID, HALTED] = [2500, 12_000];
/** Long enough to read why the page loads itself again, and for the last deeds to get to the server. */
const RENEWED = 2200;
const night = ({ what }) => what === 'night';

export class Household {
  /** The game waits, because what is done now might come to nothing. */
  halted = false;
  /** The page is about to load itself again. */
  leaving = false;
  away = false;
  touched = performance.now();
  /** Lies in bed and waits for the others: { day, look, end }. */
  vigil = null;

  /** Whoever else plays, as far as one can see them. In the bay to look around in one is alone. */
  others = null;

  /** again: goes to wherever one is now, after the world has changed behind one's back. */
  constructor(game, { again, chapters }) {
    const { link } = opened;
    Object.assign(this, { game, link, again, chapters, lot: store.me.lot });
    this.sheet = document.createElement('section');
    Object.assign(this.sheet, { className: 'halt', hidden: true });
    this.sheet.setAttribute('role', 'alertdialog');
    document.body.append(this.sheet);
    link.on((change) => this[change.what]?.(change));
    // It may have happened while the game was still being put together.
    if (link.isLeft) this.old();
    else if (link.line.state === 'over') this.line(link.line);
    for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel'])
      addEventListener(type, () => this.touch(), { capture: true, passive: true });
    setInterval(() => this.watch(), 1000);
    // Nobody in the own bay has to wait for somebody who looks around in another one.
    if (store.probing) this.go(true);
    else this.others = new Others(game, { link, chapters });
  }

  /* ---------------------------------------------------------------- who is there */

  /** How the others are called, or whoever of them fits. */
  names(fits = () => true) {
    const others = Object.entries(store.world.players).filter(([id, player]) => id !== ME && fits(player));
    return others.map(([id]) => this.link.members[id]?.about?.name ?? 'jemand Neues');
  }
  touch() {
    this.touched = performance.now();
    if (this.away && !store.probing) this.go(false);
  }
  go(away) {
    this.away = away;
    this.link.away(away);
  }
  watch() {
    const idle = performance.now() - this.touched;
    if (!this.away && idle > (document.hidden ? HIDDEN : IDLE)) this.go(true);
    const { state, since } = this.link.line;
    if (state !== 'lost') return;
    const gone = performance.now() - since;
    if (gone < SAID) return;
    this.game.hint('Die Verbindung zur Bucht ist weg. Ich suche sie.', 4);
    if (gone > HALTED && !this.halted)
      this.halt('Keine Verbindung', 'Das Spiel wartet, bis die Bucht wieder zu erreichen ist.');
  }

  /* ---------------------------------------------------------------- the line */

  halt(title, text, button = null, act = null) {
    this.halted = true;
    this.sheet.innerHTML = `<div class="halt-sheet"><h2></h2><p></p>${button ? '<button type="button" class="main-button"></button>' : ''}</div>`;
    this.sheet.querySelector('h2').textContent = title;
    this.sheet.querySelector('p').textContent = text;
    this.sheet.hidden = false;
    if (!button) return;
    const one = this.sheet.querySelector('button');
    one.textContent = button;
    one.addEventListener('click', act);
    one.focus();
  }
  /** The server has got a new game, and this page still plays the old one. What was done last is on its way there. */
  old() {
    this.leaving = true;
    const { charts, packs } = store.world;
    // A chart has been paid for, and this is its island.
    const paid = Object.keys(charts).some((id) => !packs.includes(id));
    this.stands(paid);
    if (paid)
      this.halt(
        'Eine neue Insel',
        `Die Bucht zeichnet sie gerade auf ${this.names().length ? 'eure' : 'deine'} Seekarte. Gleich geht es weiter.`,
      );
    else this.halt('Es gibt etwas Neues', 'Die Bucht lädt es gerade. Gleich geht es weiter.');
    setTimeout(() => location.reload(), RENEWED);
  }
  /**
   * Keeps in mind where one stands, or where the own boat is, so that one is there again afterwards. Out of a house one
   * comes through its door.
   */
  stands(paid) {
    const { chapter, actors } = this.game;
    if (!chapter?.outside) return;
    if (!chapter.walk) {
      if (chapter.spot) keepPlace({ at: 'sail', ...chapter.spot, paid });
      return;
    }
    const { feet, angle } = chapter.walk;
    keepPlace({ at: store.me.at, x: feet.x, z: feet.z, turn: actors.you.turn, yaw: angle.yaw, paid });
  }
  line({ state }) {
    if (this.leaving) return;
    if (state === 'open') {
      this.halted = false;
      this.sheet.hidden = true;
      if (this.away) this.link.away(true);
    } else if (state === 'over') {
      if (this.link.line.why === 'elsewhere')
        this.halt('Du spielst woanders weiter', 'Hier ist deine Figur gerade nicht mehr.', 'Hier weiterspielen', () =>
          location.reload(),
        );
      else
        this.halt(
          'Hier geht es nicht weiter',
          'Diese Figur oder dieses Gerät gehört nicht mehr zur Bucht.',
          'Zum Eingang',
          leave,
        );
    }
  }
  /** Everything has come anew. Most of the time it looks as before. */
  whole({ before }) {
    if (store.probing) return;
    const { me } = store;
    // Whoever has gone back in time may live somewhere else now.
    if (me.lot !== this.lot) {
      location.reload();
      return;
    }
    const was = before.players[ME];
    const same = me.at === was.at && JSON.stringify(me.voyage) === JSON.stringify(was.voyage);
    if (this.vigil) this.vigil.look();
    else if (!same) this.again();
    else {
      this.game.chapter.changed?.({ do: 'come' }, []);
      this.game.hud.stars();
      this.game.hud.recount();
      if (store.world.day !== before.day) this.dawned();
    }
  }
  /** Somebody else was faster. What was shown already has not happened after all. */
  refused({ action, reason, goods }) {
    if (store.probing) return;
    this.game.hint(because({ reason, goods }, action), 5);
    if (action.do === 'sail' || action.do === 'land') this.again();
    else this.game.chapter.changed?.(action, []);
    this.game.hud.stars();
    this.game.hud.recount();
  }

  /* ---------------------------------------------------------------- the night */

  /** A night has gone by, and one was not in bed. */
  dawned() {
    const { game } = this;
    game.weather.look({ now: true });
    game.hud.day();
    game.hint(`Tag ${store.world.day} hat begonnen.`, 5);
  }
  /** What the others do, as far as everybody has something from it. */
  deed({ by, action, news, before }) {
    if (store.probing || this.vigil) return;
    const { game } = this;
    this.others.all.get(by)?.got(news);
    if (by !== ME) this.follow(by, action, before);
    if (news.some(night)) {
      if (!before.players[ME].asleep) this.dawned();
    } else if (news.some(({ what }) => what === 'time')) {
      game.weather.hurry = 2.4;
      game.wait(9).then(() => (game.weather.hurry = 1));
    } else if (action.do === 'sleep' && by !== ME) {
      const [who] = this.names((player) => player === store.world.players[by]);
      const up = this.names(({ present, asleep }) => present && !asleep);
      game.hint(
        up.length
          ? `${who} ist schlafen gegangen.`
          : 'Die anderen schlafen schon. Der Tag endet, sobald auch du im Bett bist.',
        6,
      );
    } else if (action.do === 'rest' && by !== ME && !store.me.resting) {
      const [who] = this.names((player) => player === store.world.players[by]);
      const until = action.until === 'evening' ? 'bis zum Abend' : 'bis in die Nacht';
      const how = game.chapter.walk?.chair ? 'Bleib auch so lange sitzen' : 'Setz dich auch irgendwo hin';
      game.hint(`${who} möchte ${until} sitzen. ${how}, dann vergeht die Zeit.`, 8);
    }
  }
  /** Whoever travels with somebody else casts off when they do, and gets off where they do. */
  follow(by, action, before) {
    const { game, chapters } = this;
    const { me, world } = store;
    const was = before.players[ME];
    const sails = game.chapter === chapters.sail;
    if (me.voyage && !was.voyage && !sails) game.go('sail');
    else if (was.voyage && !me.voyage && sails) chapters.sail.landed();
    if (action.do === 'sail') this.others.gone(by);
    if (action.do !== 'board') return;
    const mine = (one) => one.players[ME].guests.includes(by);
    if (mine(world) && !mine(before)) game.hint(`${nameOf(by)} fährt bei dir mit.`, 5);
    else if (!mine(world) && mine(before))
      game.hint(me.voyage ? `${nameOf(by)} fährt jetzt im eigenen Boot.` : `${nameOf(by)} ist wieder ausgestiegen.`, 5);
  }
  /** One has gone to bed, and this has come of it. Returns the news of the night, or null for whoever gets up again. */
  async night(news) {
    if (news.some(night) || !store.link) return news;
    const box = $('night');
    box.innerHTML =
      '<div><p class="day">Gute Nacht!</p><p class="up" role="status"></p><button type="button" class="plain-button">Wieder aufstehen</button></div>';
    const { day } = store.world;
    return new Promise((done) => {
      const end = (result) => {
        off();
        this.vigil = null;
        done(result);
      };
      const look = () => {
        // The line was gone, and in the meantime it has become morning.
        if (store.world.day > day) end([]);
        // Or one was away for so long that the others did not count on one any more.
        else if (!store.me.asleep && store.me.present) store.act({ do: 'sleep' });
        else {
          const up = this.names(({ present, asleep }) => present && !asleep);
          box.querySelector('.up').textContent = up.length
            ? `Wach ${up.length > 1 ? 'sind' : 'ist'} noch ${join(up)}.`
            : 'Gleich wird es Morgen.';
        }
      };
      const off = store.on((_, heard) => (heard.some(night) ? end(heard) : look()));
      this.vigil = { look };
      box.querySelector('button').addEventListener('click', () => {
        // Whoever is not asleep is put to bed by look(), so that has to be over first.
        off();
        store.act({ do: 'wake' });
        end(null);
      });
      look();
    });
  }

  /* ---------------------------------------------------------------- every picture */

  things() {
    return this.others?.things() ?? [];
  }
  move(t, dt) {
    this.others?.move(t, dt);
    if (this.vigil || !store.link) return;
    const { asleep, resting } = store.me;
    // Whoever is up and about is not in bed any more, whatever has become of the last evening.
    if ((asleep && this.game.chapter.busy !== 'night') || (resting && !this.game.chapter.walk?.chair))
      store.act({ do: 'wake' });
  }
}
