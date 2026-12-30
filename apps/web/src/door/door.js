/*
 * The entrance to a household. A device that has never been here needs a code, and only once. Then one goes on as whoever
 * has played on it last, or everybody finds their own pennant on the line, or hangs up a new one. Nobody needs a
 * password: whoever is let in belongs here.
 */
import { ask } from './ask.js';
import { kindOf } from './device.js';
import { close, greet, lift, onward, renew, room, say, show, wait } from './front.js';
import { Hosting } from './hosting.js';
import { Link } from './link.js';
import { isOld, LAST, opened, USUAL } from './opened.js';
import { canHave, showPasskey } from './passkey.js';
import { pennant } from './pennant.js';

const WORDS = {
  invalid_code: 'Dieser Code gilt nicht. Jeder funktioniert nur einmal, und nur eine Viertelstunde lang.',
  rate_limited: 'Das waren viele Versuche. In einer Minute geht es wieder.',
  full: 'Alle Grundstücke der Bucht sind vergeben.',
  broken_box: 'Das ist kein Umzugskarton, oder ein Stück davon fehlt.',
  strange_box: 'Dieser Karton stammt aus einer neueren Wimpelbucht. Der Server braucht erst ein Update.',
  missing_pack: 'In deiner Bucht gibt es eine Insel, die dieser Server noch nicht hat. Erst muss ihr Content Pack her.',
  unreadable_pack:
    'In dieser Bucht liegt ein Content Pack, das der Server nicht lesen kann. Sein Protokoll sagt, was fehlt.',
  lived_in: 'Hier wohnt schon jemand.',
  invalid_passkey: 'Dieser Passkey gehört nicht zu dieser Bucht.',
  passkey_kept: 'Der Browser hat keinen Passkey bekommen. Versuch es noch einmal, oder nimm einen Code.',
  offline: 'Die Bucht ist gerade nicht zu erreichen. Ich versuche es weiter.',
};
const because = ({ code }) => WORDS[code] ?? 'Das hat nicht geklappt. Versuch es bitte noch einmal.';
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** The server only listens to pages under its own address. Whoever has come by another one is sent there. */
function elsewhere(origin, code) {
  show();
  room.innerHTML = `<div class="door-sheet">
    <h2>Diese Bucht hat eine andere Adresse</h2>
    <p>Nur dort kommst du an Land:</p>
    <div class="door-ways"><a class="main-button"></a></div>
    <p class="door-small">Führt der Knopf ins Leere, kennt der Server seine eigene Adresse nicht. Sie steht in seinen Einstellungen, als PUBLIC_URL.</p>
  </div>`;
  const way = room.querySelector('a');
  way.href = `${origin}/${code ? `#${encodeURIComponent(code)}` : ''}`;
  way.textContent = origin.replace(/^https?:\/\//, '');
}

/** Is there somebody who comes in with a passkey? */
let hasPasskeys = false;
/** The household this device belongs to, or null. Without an answer the question is asked again. */
async function household(code) {
  for (;;) {
    try {
      const { household: ours, origin, passkeys } = await ask('state');
      hasPasskeys = Boolean(passkeys) && canHave(passkeys);
      say();
      if (origin === location.origin) return ours;
      elsewhere(origin, code);
      await new Promise(() => {});
    } catch (refused) {
      show();
      say(because(refused));
      await pause(2500);
    }
  }
}

/** A code in the address, as a picture of dots or a link brings it. It is gone from the address at once. */
function codeInAddress() {
  const code = decodeURIComponent(location.hash.slice(1));
  if (code) history.replaceState(null, '', location.pathname + location.search);
  return code;
}

/** Asks for a code until one of them opens the door. */
async function pair(code) {
  const enter = (given) => ask('pair', { method: 'POST', body: { code: given, label: kindOf() } });
  if (code) {
    try {
      await enter(code);
      return;
    } catch (refused) {
      say(because(refused));
    }
  }
  show();
  room.innerHTML = `<form class="door-sheet">
    <h2>Dieses Gerät war noch nie hier</h2>
    <p>Mit einem Code kommt es an Land. Den zeigt dir, wer die Bucht eingerichtet hat, in den Einstellungen unter „Einladen“.</p>
    <div class="door-code"><input name="code" aria-label="Code" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" maxlength="40" required><button type="submit" class="main-button">An Land</button></div>
    <p class="door-small">Wohnt hier noch niemand, steht der erste Code im Protokoll des Servers.</p>
  </form>`;
  const form = room.querySelector('form');
  const [field, button] = [form.querySelector('input'), form.querySelector('button')];
  if (matchMedia('(pointer: fine)').matches) field.focus();
  await new Promise((done) => {
    /** Tries to get in. again(): what to do if that has not worked. */
    const attempt = async (way, one, again = () => {}) => {
      one.disabled = true;
      say();
      try {
        await way();
        done();
      } catch (refused) {
        say(because(refused));
        again();
      }
      one.disabled = false;
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      attempt(
        () => enter(field.value),
        button,
        () => field.select(),
      );
    });
    if (!hasPasskeys) return;
    const ways = Object.assign(document.createElement('div'), { className: 'door-ways' });
    const host = plain('Ich bin Gastgeber und habe einen Passkey', () => attempt(showPasskey, host));
    ways.append(host);
    room.append(ways);
  });
}

/** Takes in a bay that somebody has played alone. moved: called once it is there. */
function takeIn(moved) {
  const sheet = document.createElement('form');
  sheet.className = 'door-sheet is-asking';
  sheet.innerHTML =
    '<p>In der Wimpelbucht für einen allein steht in den Einstellungen „Umzug“. Dort wird aus deiner Bucht ein langer Text. Füge ihn hier ein.</p><textarea name="box" aria-label="Der Text aus dem Umzugskarton" rows="4" spellcheck="false" autocomplete="off" required></textarea><div class="door-ways"><button type="button" class="plain-button">Doch nicht</button><button type="submit" class="main-button">Einziehen</button></div>';
  const [text, no, yes] = sheet.querySelectorAll('textarea, button');
  no.addEventListener('click', () => {
    sheet.remove();
    say();
  });
  sheet.addEventListener('submit', async (e) => {
    e.preventDefault();
    yes.disabled = true;
    say();
    try {
      await ask('world', { method: 'POST', body: { box: text.value } });
      moved();
    } catch (refused) {
      say(because(refused));
    }
    yes.disabled = false;
  });
  text.addEventListener('input', () => say());
  room.querySelector('.is-asking')?.remove();
  room.append(sheet);
  text.focus();
}

const plain = (text, act) => {
  const one = Object.assign(document.createElement('button'), {
    type: 'button',
    className: 'plain-button',
    textContent: text,
  });
  one.addEventListener('click', act);
  return one;
};
/** A pennant that nobody has chosen yet. */
const BLANK = { sign: 'stern', a: '#C9CFF2', b: '#FFFFFF' };

/**
 * What there is to choose, in front of the bay. Returns who somebody is, null for somebody new, and nothing if one has
 * to look again.
 */
async function choose(ours) {
  const menu = await lift({
    now: ours.now,
    people: ours.players,
    home: (sheet) => (opened.home = new Hosting(sheet)),
  });
  let { players } = ours;
  let shown = '';
  let done;
  const chosen = new Promise((resolve) => (done = resolve));
  /** Whoever has played on this device last goes on with one tap. Everybody else hangs on the line. */
  let usual = localStorage.getItem(USUAL);

  /** Whoever plays somewhere else is asked twice, so that nobody throws out their sister by mistake. */
  function sure({ id, about }) {
    const sheet = document.createElement('div');
    sheet.className = 'door-sheet is-asking';
    sheet.innerHTML =
      '<p></p><div class="door-ways"><button type="button" class="plain-button">Doch nicht</button><button type="button" class="main-button">Hier weiterspielen</button></div>';
    sheet.querySelector('p').textContent =
      `${about?.name ?? 'Jemand'} spielt gerade auf einem anderen Gerät. Dort hört das Spiel auf, wenn du es hier fortsetzt.`;
    const [no, yes] = sheet.querySelectorAll('button');
    no.addEventListener('click', () => sheet.remove());
    yes.addEventListener('click', () => done(id));
    room.querySelector('.is-asking')?.remove();
    room.append(sheet);
    yes.focus();
  }
  const pick = (player) => (player.on ? sure(player) : done(player.id));

  /** Goes on where this device has stopped. */
  function goOn(player) {
    const { id, about } = player;
    const day = ours.now ? `Tag ${ours.now.day}` : '';
    const note = player.on ? `${about.name} spielt gerade` : [about.name, day].filter(Boolean).join(', ');
    const ways = Object.assign(document.createElement('div'), { className: 'door-ways' });
    room.replaceChildren(onward({ flag: about.flag, name: 'Weiterspielen', note, act: () => pick(player) }), ways);
    ways.append(
      plain('Jemand anders', () => {
        usual = null;
        draw();
      }),
    );
    if (ours.host) ways.append(plain('Einladen', invite));
    greet(id);
  }
  function invite() {
    menu.show();
    opened.home.invite();
  }
  /** The first one of all. Whoever has set up the household may bring a bay along. */
  function begin() {
    const ways = Object.assign(document.createElement('div'), { className: 'door-ways' });
    const act = () => done(null);
    room.replaceChildren(onward({ flag: null, name: 'Losspielen', note: 'Hier wohnt noch niemand', act }), ways);
    if (ours.host)
      ways.append(
        plain('Ich bringe meine Bucht mit', () => takeIn(() => done())),
        plain('Einladen', invite),
      );
  }
  /** Everybody's pennant. */
  function line() {
    room.innerHTML = '<h2>Wer bist du?</h2><div class="door-line"></div><div class="door-ways"></div>';
    const [, all, ways] = room.children;
    const hang = (flag, name, note, click, near = () => {}) => {
      const one = document.createElement('button');
      one.type = 'button';
      one.innerHTML = `${pennant(flag)}<b></b><span></span>`;
      one.querySelector('b').textContent = name;
      one.querySelector('span').textContent = note;
      one.addEventListener('click', click);
      for (const type of ['pointerenter', 'focus']) one.addEventListener(type, near);
      all.append(one);
    };
    for (const player of players) {
      const { id, about, on } = player;
      hang(
        about?.flag ?? BLANK,
        about?.name ?? 'Noch namenlos',
        on ? 'spielt gerade' : '',
        () => pick(player),
        () => greet(id),
      );
    }
    if (players.length < ours.room) hang(null, 'Ich bin neu', '', () => done(null));
    if (ours.host) ways.append(plain('Einladen', invite));
  }
  function draw() {
    const mine = players.find(({ id, about }) => about && id === usual);
    const text = JSON.stringify([players, Boolean(mine)]);
    if (text === shown) return;
    shown = text;
    if (mine) goOn(mine);
    else if (players.length) line();
    else begin();
  }
  draw();
  // Whoever begins or stops playing meanwhile is to be seen, and the hour that they are in.
  const looks = setInterval(async () => {
    if (document.hidden) return;
    const { household: now } = await ask('state').catch(() => ({}));
    if (!now || room.querySelector('.is-asking')) return;
    if (now.content !== ours.content) location.reload();
    ours = now;
    ({ players } = now);
    renew({ now: now.now, people: players });
    draw();
  }, 4000);
  const id = await chosen;
  clearInterval(looks);
  return id;
}

/** Gets what this household plays with. It comes once: with anything else the page has to begin anew. */
async function load({ content, looks }) {
  if (opened.content) return;
  wait();
  [opened.content, ...opened.looks] = await Promise.all([
    ask(`content/${content}`),
    ...looks.map(({ id, sum }) => ask(`looks/${id}/${sum}`)),
  ]);
}

/** Joins the others. True if somebody plays now. */
async function join(player, { content }) {
  room.innerHTML = '';
  wait();
  const link = new Link({ player, content: opened.content, version: content });
  const late = setTimeout(() => {
    show();
    say(WORDS.offline);
  }, 6000);
  const over = new Promise((done) => link.on(({ what, state }) => what === 'line' && state === 'over' && done('over')));
  const how = await Promise.race([link.ready, over]);
  clearTimeout(late);
  say();
  if (how === 'over') return false;
  // The server may have got another page than the one that lies in this browser.
  if (isOld(link.latest, content)) {
    location.reload();
    await new Promise(() => {});
  }
  opened.link = link;
  return true;
}

export async function enter() {
  const code = codeInAddress();
  let last = sessionStorage.getItem(LAST);
  for (let ours = await household(code); ; ours = await household(code)) {
    if (!ours) {
      await pair(code);
      continue;
    }
    try {
      await load(ours);
      let player = ours.players.some(({ id }) => id === last) ? last : await choose(ours);
      last = null;
      if (player === undefined) continue;
      player ??= (await ask('players', { method: 'POST' })).id;
      sessionStorage.setItem(LAST, player);
      if (!(await join(player, ours))) continue;
      localStorage.setItem(USUAL, player);
      break;
    } catch (refused) {
      show();
      say(because(refused));
      await pause(1800);
    }
  }
  close();
}
