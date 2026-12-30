/*
 * The household in the settings: who lives here, letting somebody else play on this device, and for the host inviting
 * others and sending devices and players away. The title has it as well, and there nobody plays yet.
 */
import './hosting.css';
import { ask } from './ask.js';
import { opened, swap } from './opened.js';
import { canHave, makePasskey, showPasskey } from './passkey.js';
import { pennant } from './pennant.js';

/** An invitation is good for fifteen minutes. A little earlier there is a new one, in milliseconds. */
const RENEWED = 14 * 60_000;
/** So often one looks whether somebody has come in with it. */
const LOOKS = 3000;
const NEW = 'Neu hier';

const el = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const button = (className, text, act) => {
  const one = Object.assign(el('button', className, text), { type: 'button' });
  one.addEventListener('click', act);
  return one;
};
const WORDS = {
  offline: 'Die Bucht ist gerade nicht zu erreichen.',
  rate_limited: 'Das waren viele Versuche. In einer Minute geht es wieder.',
  passkey_kept: 'Der Browser hat keinen Passkey bekommen.',
  passkey_exists: 'Diesen Passkey gibt es hier schon. Nimm einen anderen Schlüssel oder ein anderes Gerät.',
  invalid_passkey: 'Dieser Passkey gehört nicht zu dieser Bucht.',
};
const because = ({ code }) => WORDS[code] ?? 'Das hat nicht geklappt. Versuch es noch einmal.';

/**
 * Does something that only the host may do. If the server wants to see the passkey, the browser asks for it, and
 * whoever has let that pass finds a button for it at the top of the sheet. tapped: somebody has just tapped something.
 * A browser asks for nothing by itself.
 */
async function asHost(sheet, act, tapped = true) {
  const gate = el('div', 'home-gate');
  const says = el('p', '', 'Das darf nur, wer den Passkey hat.');
  try {
    for (let ready = tapped; ; ready = false) {
      try {
        return await act();
      } catch (refused) {
        if (refused.code !== 'unconfirmed') throw refused;
      }
      if (!ready)
        await new Promise((go) => {
          gate.replaceChildren(says, button('main-button', 'Passkey zeigen', go));
          sheet.prepend(gate);
        });
      await showPasskey().catch((refused) => {
        says.textContent = `${because(refused)} Ohne ihn geht es hier nicht weiter.`;
      });
    }
  } finally {
    gate.remove();
  }
}

/** The text as a picture of dots, for the camera of a tablet. */
async function dots(text) {
  const { correction, generate } = await import('lean-qr');
  const code = generate(text, { minCorrectionLevel: correction.M });
  let path = '';
  for (let y = 0; y < code.size; y += 1)
    for (let x = 0; x < code.size; x += 1) if (code.get(x, y)) path += `M${x + 3} ${y + 3}h1v1h-1z`;
  const size = code.size + 6;
  return `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="Der Code als Bild" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#1E2452"/></svg>`;
}

/** "2027-01-05" in words, seen from today. */
function dayOf(seen) {
  const days = Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(seen)) / 86_400_000);
  if (days < 1) return 'heute';
  if (days === 1) return 'gestern';
  return `am ${new Date(seen).toLocaleDateString('de', { day: 'numeric', month: 'long' })}`;
}

export class Hosting {
  /** What stands in the settings. */
  section = el('section', 'home');
  #looks = 0;

  /** menu.page(title, element, gone) shows a page of its own, gone is called when it is left. */
  constructor(menu) {
    this.menu = menu;
    this.line = el('ul', 'home-line');
    this.ways = el('div', 'home-ways');
    this.section.append(el('h3', '', 'Haushalt'), this.line, this.ways);
  }

  /** The settings have been opened. */
  async show() {
    const { link } = opened;
    if (link) this.#line(Object.entries(link.members).map(([id, { about, on }]) => ({ id, about, on })));
    const other = link ? [button('plain-button', 'Jemand anders ist dran', swap)] : [];
    this.ways.replaceChildren(...other);
    try {
      const { household } = await ask('state');
      if (!household) return;
      this.#line(household.players);
      if (!household.host) return;
      this.ways.replaceChildren(
        ...other,
        button('plain-button', 'Einladen', () => this.invite()),
        button('plain-button', 'Verwalten', () => this.manage()),
      );
    } catch {
      // Without a server the game says so itself.
    }
  }
  #line(players) {
    this.players = players;
    this.line.replaceChildren(
      ...players.map(({ id, about, on }) => {
        const one = el('li', '');
        one.innerHTML = pennant(about?.flag ?? { sign: 'stern', a: '#C9CFF2', b: '#FFFFFF' });
        const own = id === opened.link?.player;
        one.append(el('b', '', about?.name ?? NEW), el('span', '', own ? 'das bist du' : on ? 'spielt gerade' : ''));
        return one;
      }),
    );
  }

  /* ---------------------------------------------------------------- inviting */

  async invite() {
    const sheet = el('div', 'home-invite');
    const [picture, text, code, says] = [
      el('div', 'home-dots'),
      el('div', 'home-text'),
      el('p', 'home-code'),
      el('p', 'home-says'),
    ];
    says.setAttribute('role', 'status');
    text.append(
      el(
        'p',
        '',
        'Schau dir das Bild mit der Kamera des neuen Geräts an. Oder öffne dort diese Adresse und gib den Code ein.',
      ),
      el('p', 'home-address', location.origin),
      code,
      el('p', 'home-small', 'Er gilt eine Viertelstunde und für ein einziges Gerät.'),
      says,
    );
    sheet.append(picture, text);
    // Nobody else can find a computer under the name it has for itself.
    if (/^(localhost|127\.|\[::1\])/.test(location.hostname))
      text.append(
        el(
          'p',
          'home-small',
          'Diese Adresse kennt nur dieser Rechner. Für andere Geräte braucht der Server seine Adresse im Heimnetz (PUBLIC_URL).',
        ),
      );
    let left = false;
    this.menu.page('Einladen', sheet, () => {
      left = true;
      clearInterval(this.#looks);
    });
    let known = null;
    let since = 0;
    let waits = false;
    const renew = async (tapped = false) => {
      const { code: fresh } = await asHost(sheet, () => ask('invitations', { method: 'POST' }), tapped);
      since = performance.now();
      code.textContent = fresh;
      picture.innerHTML = await dots(new URL(`#${fresh}`, new URL('.', document.baseURI)).href);
    };
    const look = async (tapped = false) => {
      if (waits || left) return;
      waits = true;
      try {
        const devices = await ask('devices');
        const fresh = known && devices.find(({ id }) => !known.has(id));
        known = new Set(devices.map(({ id }) => id));
        if (fresh) says.textContent = `${fresh.label} ist an Land. Hier ist schon der nächste Code.`;
        if (fresh || !since || performance.now() - since > RENEWED) await renew(tapped);
      } catch (refused) {
        says.textContent = because(refused);
      }
      waits = false;
    };
    clearInterval(this.#looks);
    this.#looks = setInterval(look, LOOKS);
    await look(true);
  }

  /* ---------------------------------------------------------------- who belongs here */

  async manage() {
    const sheet = el('div', 'home-manage');
    this.menu.page('Verwalten', sheet);
    try {
      const [devices, { household, passkeys }] = await Promise.all([ask('devices'), ask('state')]);
      const [people, things] = [el('ul', 'home-list'), el('ul', 'home-list')];
      const row = (name, note, word, act) => {
        const one = el('li', '');
        const words = el('div', '');
        words.append(el('b', '', name), el('span', '', note));
        one.append(words);
        if (act) one.append(button('plain-button', word, act));
        return one;
      };
      for (const { id, about, on } of household.players) {
        const own = id === opened.link?.player;
        const name = about?.name ?? NEW;
        const note = own ? 'das bist du' : on ? 'spielt gerade' : 'gerade nicht da';
        people.append(row(name, note, 'Zieht aus', own ? null : () => this.#farewell(id, name)));
      }
      for (const { id, label, host, own, seen } of devices) {
        const note = [own ? 'dieses Gerät' : `zuletzt ${dayOf(seen)}`, host ? 'darf einladen' : ''];
        const away = () => this.#do(sheet, () => ask(`devices/${id}`, { method: 'DELETE' }));
        things.append(row(label, note.filter(Boolean).join(', '), 'Abmelden', own ? null : away));
      }
      if (household.players.length) sheet.append(el('h3', '', 'Wer hier wohnt'), people);
      sheet.append(
        el('h3', '', 'Geräte'),
        things,
        el('p', 'home-small', 'Ein abgemeldetes Gerät braucht einen neuen Code. Die Figuren bleiben, wie sie sind.'),
      );
      if (passkeys !== null) sheet.append(...(await this.#passkeys(sheet, row, canHave(passkeys))));
    } catch (refused) {
      sheet.append(el('p', '', because(refused)));
    }
  }
  /** Does something and shows how things are after it. Whatever goes wrong is said at the top. */
  async #do(sheet, act) {
    try {
      await asHost(sheet, act);
      if (sheet.isConnected) await this.manage();
    } catch (refused) {
      sheet.querySelector('.home-trouble')?.remove();
      const says = el('p', 'home-trouble', because(refused));
      says.setAttribute('role', 'alert');
      sheet.prepend(says);
      says.scrollIntoView({ block: 'nearest' });
    }
  }
  /** can: this browser knows how to make one. */
  async #passkeys(sheet, row, can) {
    const all = await ask('passkeys');
    const list = el('ul', 'home-list');
    for (const { id, label, made, used } of all) {
      const note = used ? `zuletzt benutzt ${dayOf(used)}` : `angelegt ${dayOf(made)}`;
      list.append(row(label, note, 'Entfernen', () => this.#forget(id, label, all.length === 1)));
    }
    const text = all.length
      ? 'Einladen und abmelden darf nur, wer einen davon hat. Mit ihm kommst du auch auf einem neuen Gerät herein, ohne Code. Zwei sind besser als einer, falls einer verloren geht.'
      : 'Mit einem Passkey darf nur noch einladen und abmelden, wer ihn hat, und du kommst damit auch auf einem neuen Gerät herein, ohne Code. Das kann ein Sicherheitsschlüssel sein, dein Handy oder dieses Gerät. Zum Spielen braucht ihn niemand.';
    const make = button('plain-button', all.length ? 'Noch einen anlegen' : 'Passkey anlegen', () =>
      this.#do(sheet, makePasskey),
    );
    const ways = el('div', 'home-ways');
    ways.append(can ? make : el('p', 'home-small', 'Dieser Browser kann keinen Passkey anlegen.'));
    return [el('h3', '', 'Passkey für Gastgeber'), list, el('p', 'home-small', text), ways];
  }
  #forget(id, label, last) {
    const sheet = el('div', 'home-manage');
    const ways = el('div', 'home-ways');
    ways.append(
      button('plain-button', 'Doch nicht', () => this.manage()),
      button('main-button', 'Entfernen', () => this.#do(sheet, () => ask(`passkeys/${id}`, { method: 'DELETE' }))),
    );
    const after = last
      ? 'Es ist der letzte. Danach laden alle Geräte, die einladen dürfen, wieder ohne Passkey ein, und auf einem neuen Gerät brauchst du einen Code.'
      : 'Danach lässt er dich hier nicht mehr herein. Die anderen gelten weiter.';
    sheet.append(el('p', '', `${label}: ${after}`), ways);
    this.menu.page('Passkey entfernen', sheet);
  }
  /** Nobody moves out by mistake. */
  #farewell(id, name) {
    const sheet = el('div', 'home-manage');
    const ways = el('div', 'home-ways');
    const go = () => this.#do(sheet, () => ask(`players/${id}`, { method: 'DELETE' }));
    ways.append(
      button('plain-button', 'Doch nicht', () => this.manage()),
      button('main-button', `${name} zieht aus`, go),
    );
    sheet.append(
      el(
        'p',
        '',
        `Haus, Garten, Boot und Sterne von ${name} gibt es danach nicht mehr. Vorräte und Baumaterial kommen ins Lager der Bucht.`,
      ),
      ways,
    );
    this.menu.page('Auszug', sheet);
  }
}
