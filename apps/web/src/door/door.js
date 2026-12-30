/*
 * The entrance to a household. A device that has never been here needs a code, and only once. Then everybody finds their
 * own pennant on the line, or hangs up a new one. Nobody needs a password: whoever is let in belongs here.
 */
import './door.css';
import { ask } from './ask.js';
import { Link } from './link.js';
import { isOld, LAST, opened } from './opened.js';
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
  offline: 'Die Bucht ist gerade nicht zu erreichen. Ich versuche es weiter.',
};
const because = ({ code }) => WORDS[code] ?? 'Das hat nicht geklappt. Versuch es bitte noch einmal.';
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

const box = document.createElement('section');
box.className = 'door';
box.innerHTML = '<div><h1>Wimpelbucht</h1><div class="door-room"></div><p class="door-says" role="status"></p></div>';
const room = box.querySelector('.door-room');
const says = box.querySelector('.door-says');
const say = (text = '') => {
  says.textContent = text;
};

/** What this device is, for the list of the host. */
function kindOf() {
  const { userAgent: about, maxTouchPoints } = navigator;
  const device = [
    [/iPhone/, 'iPhone'],
    [/iPad/, 'iPad'],
    // An iPad says that it is a Mac, but nobody can touch a Mac.
    [/Macintosh/, maxTouchPoints > 1 ? 'iPad' : 'Mac'],
    [/Android.*Mobile/, 'Android-Handy'],
    [/Android/, 'Android-Tablet'],
    [/Windows/, 'Windows-Rechner'],
    [/CrOS/, 'Chromebook'],
    [/Linux/, 'Linux-Rechner'],
    [/./, 'Gerät'],
  ].find(([sign]) => sign.test(about))?.[1];
  const browser = [
    [/Edg/, 'Edge'],
    [/Firefox|FxiOS/, 'Firefox'],
    [/Chrome|CriOS/, 'Chrome'],
    [/Safari/, 'Safari'],
  ].find(([sign]) => sign.test(about))?.[1];
  return [device, browser].filter(Boolean).join(', ');
}

/** The server only listens to pages under its own address. Whoever has come by another one is sent there. */
function elsewhere(origin, code) {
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

/** The household this device belongs to, or null. Without an answer the question is asked again. */
async function household(code) {
  for (;;) {
    try {
      const { household: ours, origin } = await ask('state');
      say();
      if (origin === location.origin) return ours;
      elsewhere(origin, code);
      await new Promise(() => {});
    } catch (refused) {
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
  room.innerHTML = `<form class="door-sheet">
    <h2>Dieses Gerät war noch nie hier</h2>
    <p>Mit einem Code kommt es an Land. Den zeigt dir, wer die Bucht eingerichtet hat, in den Einstellungen unter „Einladen“.</p>
    <div class="door-code"><input name="code" aria-label="Code" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" maxlength="40" required><button type="submit" class="main-button">An Land</button></div>
    <p class="door-small">Wohnt hier noch niemand, steht der erste Code im Protokoll des Servers.</p>
  </form>`;
  const form = room.querySelector('form');
  const [field, button] = [form.querySelector('input'), form.querySelector('button')];
  if (matchMedia('(pointer: fine)').matches) field.focus();
  await new Promise((done) =>
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      button.disabled = true;
      say();
      try {
        await enter(field.value);
        done();
      } catch (refused) {
        say(because(refused));
        field.select();
      }
      button.disabled = false;
    }),
  );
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

/** Everybody's pennant on the line. Returns who somebody is, null for somebody new, and nothing if one has to look again. */
async function choose({ host, players, room: lots }) {
  let shown = '';
  let done;
  const chosen = new Promise((resolve) => (done = resolve));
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
  function draw(all) {
    const text = JSON.stringify(all);
    if (text === shown) return;
    shown = text;
    room.innerHTML = '<h2></h2><div class="door-line"></div>';
    room.querySelector('h2').textContent = all.length ? 'Wer bist du?' : 'Hier wohnt noch niemand.';
    const line = room.querySelector('.door-line');
    const hang = (flag, name, note, click) => {
      const one = document.createElement('button');
      one.type = 'button';
      one.innerHTML = `${pennant(flag)}<b></b><span></span>`;
      one.querySelector('b').textContent = name;
      one.querySelector('span').textContent = note;
      one.addEventListener('click', click);
      line.append(one);
    };
    for (const player of all) {
      const { id, about, on } = player;
      const flag = about?.flag ?? { sign: 'stern', a: '#C9CFF2', b: '#FFFFFF' };
      hang(flag, about?.name ?? 'Noch namenlos', on ? 'spielt gerade' : '', () => (on ? sure(player) : done(id)));
    }
    if (all.length < lots) hang(null, all.length ? 'Ich bin neu' : 'Ich ziehe ein', '', () => done(null));
    if (all.length || !host) return;
    const other = Object.assign(document.createElement('button'), {
      type: 'button',
      className: 'plain-button door-other',
      textContent: 'Ich bringe meine Bucht mit',
    });
    other.addEventListener('click', () => takeIn(() => done()));
    room.append(other);
  }
  draw(players);
  // Whoever begins or stops playing meanwhile is to be seen.
  const looks = setInterval(async () => {
    if (document.hidden) return;
    const { household: ours } = await ask('state').catch(() => ({}));
    if (ours && !room.querySelector('.is-asking')) draw(ours.players);
  }, 4000);
  const id = await chosen;
  clearInterval(looks);
  return id;
}

/** Joins the others. True if somebody plays now. */
async function join(player, { content, looks }) {
  room.innerHTML = '';
  say('Die Flut bringt etwas Neues');
  [opened.content, ...opened.looks] = await Promise.all([
    ask(`content/${content}`),
    ...looks.map(({ id, sum }) => ask(`looks/${id}/${sum}`)),
  ]);
  const link = new Link({ player, content: opened.content, version: content });
  const late = setTimeout(() => say(WORDS.offline), 6000);
  const over = new Promise((done) => link.on(({ what, state }) => what === 'line' && state === 'over' && done('over')));
  const how = await Promise.race([link.ready, over]);
  clearTimeout(late);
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
  document.body.append(box);
  const code = codeInAddress();
  let last = sessionStorage.getItem(LAST);
  for (let ours = await household(code); ; ours = await household(code)) {
    if (!ours) {
      await pair(code);
      continue;
    }
    let player = ours.players.some(({ id }) => id === last) ? last : await choose(ours);
    last = null;
    if (player === undefined) continue;
    try {
      player ??= (await ask('players', { method: 'POST' })).id;
      sessionStorage.setItem(LAST, player);
      if (await join(player, ours)) break;
    } catch (refused) {
      say(because(refused));
      await pause(1800);
    }
  }
  box.classList.add('is-done');
  setTimeout(() => box.remove(), 700);
}
