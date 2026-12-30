/*
 * What there is to know about the portraits that Okto paints: whose has been done, who is still missing, and where one looks
 * for them. The lines on the beach (curating.js) and the place on an island where those hang who live there (ancestors.js)
 * show the same sheets on the bench.
 */
import * as rules from '@wimpelbucht/rules/play';
import * as THREE from 'three';
import { art } from '../packs/art.js';
import { head } from './panels.js';
import { animal } from './pictures.js';
import { content, store } from './store.js';
import { join, SEASONS, stars, text } from './words.js';

const creatureOf = (id) => rules.creatureOf(content, id);
export const nameOf = (id) => text(creatureOf(id)).name;
export const worth = (id) => creatureOf(id).stars;
/** Whose portrait has been done. The gallery belongs to everybody in the household. */
export const hung = () => [...new Set(Object.values(store.world.players).flatMap(({ portraits }) => portraits ?? []))];

/** The islands where portraits hang, and whose. They are all of somebody who has come with a pack. */
export const HALLS = new Map(
  Object.entries(art.islands)
    .map(([id, { portraits = {} }]) => [id, Object.keys(portraits)])
    .filter(([id, all]) => all.length && content.islands[id]),
);
/** The island where the portrait of somebody hangs, or undefined if it is on Okto's lines. */
export const hallOf = (id) => [...HALLS].find(([, all]) => all.includes(id))?.[0];

/** Where one looks for whoever turns up there. Every island says that about its own places. */
const whereIs = (haunt) => Object.values(content.islands).flatMap((island) => text(island).haunts[haunt] ?? []);
const PHASES = { day: 'am Tag', evening: 'am Abend', night: 'in der Nacht' };
const SKIES = {
  sun: 'bei Sonne',
  cloud: 'bei Wolken',
  rain: 'bei Regen',
  wind: 'bei Wind',
  fog: 'bei Nebel',
  snow: 'bei Schnee',
};
/** Where and when one may meet somebody. */
function trail({ at, seasons, phases, weather }) {
  const times = [
    seasons ? `im ${join(seasons.map((season) => SEASONS[season]))}` : 'das ganze Jahr',
    phases && phases.length < 3 ? join(phases.map((phase) => PHASES[phase])) : '',
    weather ? join(weather.map((sky) => SKIES[sky])) : '',
  ]
    .filter(Boolean)
    .join(', ');
  return `${join(at.flatMap(whereIs)).replace(/^./, (c) => c.toUpperCase())}. ${times.replace(/^./, (c) => c.toUpperCase())}.`;
}
/** Could one meet them right now? */
function isAbout({ at, seasons, phases, weather }) {
  const phase = rules.phaseOf(content, store.world);
  return Object.entries(content.islands).some(([island, { haunts = {} }]) => {
    if (!at.some((haunt) => haunts[haunt])) return false;
    const sky = rules.skyOver(content, store.world, island);
    return (
      (!seasons || seasons.includes(sky.season)) &&
      (!phases || phases.includes(phase)) &&
      (!weather || weather.includes(sky.weather))
    );
  });
}

/**
 * The portraits on the bench. title and lead: what stands above them. walls: where they hang, as { id, name, ids, about }, and
 * wall: the one of them that one looks at. about: what there is to say about it as long as nobody has been chosen.
 */
export function album({ title, lead, walls, wall, chosen }) {
  const has = hung();
  const { sitters } = store.me;
  const { ids, about = '' } = walls.find(({ id }) => id === wall);
  const sheet = (id) => {
    const done = has.includes(id);
    const waits = sitters.includes(id);
    const near = !done && !waits && isAbout(creatureOf(id));
    const label = done || waits ? nameOf(id) : 'Noch niemand';
    return `<button type="button" class="leaf is-sheet${done ? ' is-in' : waits ? ' is-new' : ''}${near ? ' is-near' : ''}${chosen === id ? ' is-asked' : ''}" data-do="sheet:${id}" aria-label="${label}" title="${label}">${animal(id, { sketch: !done && !waits })}</button>`;
  };
  const said = () => {
    if (!chosen) {
      const missing = ids.some((id) => !has.includes(id) && !sitters.includes(id));
      return `${about}${missing ? 'Tippe auf ein leeres Blatt, dann erfährst du, wo jemand wohnt. Mit einem Punkt: Dort ist vielleicht gerade jemand.' : 'Hier fehlt niemand mehr. Tippe auf ein Blatt, dann steht da, wer es ist.'}`;
    }
    const creature = creatureOf(chosen);
    const { name, note } = text(creature);
    if (has.includes(chosen)) return `<b>${name}</b> ${note}`;
    if (sitters.includes(chosen)) return `<b>${name}</b> ${note} Wartet auf ein Porträt.`;
    return `<b>Noch ohne Namen</b> ${trail(creature)} Das Porträt ist ${stars(creature.stars)} wert.`;
  };
  const tabs = walls.map(
    ({ id, name, ids: all }) =>
      `<button type="button" data-do="wing:${id}" aria-pressed="${id === wall}">${name} <small>${all.filter((one) => has.includes(one)).length}/${all.length}</small></button>`,
  );
  return {
    view: `gallery ${wall}`,
    body: `${head(title, lead)}${tabs.length > 1 ? `<div class="scope is-wings" role="group" aria-label="Teil der Galerie">${tabs.join('')}</div>` : ''}<div class="leaves is-wide">${ids.map(sheet).join('')}</div>`,
    foot: `<p class="gigi">${said()}</p>`,
  };
}

/** Holds the camera in front of some sheets: { at, south }, the middle of each and the side it is seen from. */
export function before({ eye, stage }, places, { nearest = 3, low = 30, pace = 3.2 } = {}) {
  const middle = places.reduce((sum, { at }) => sum.add(at), new THREE.Vector3()).divideScalar(places.length);
  const [{ south }] = places;
  const [, h] = stage.size;
  const corners = [-0.36, 0.36].flatMap((u) => [-0.42, 0.42].map((v) => [u, v]));
  eye.show(
    places.flatMap(({ at }) => corners.map(([u, v]) => [at.x + south.z * u, at.y + v, at.z - south.x * u])),
    middle,
    { yaw: Math.atan2(south.x, south.z), pitch: 0.07, margins: [h < 520 ? 14 : 46, 22, low], nearest, pace },
  );
}
