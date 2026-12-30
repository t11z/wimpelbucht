/*
 * What everybody sets for themselves: how the camera follows, and how loud it is. It belongs to the device and not to
 * the world, so a new world keeps it, and nobody else notices anything of it.
 */
const KEY = 'wimpelbucht.einstellungen';
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
};

/** camera: 'free', as one has turned it, or 'behind', always at the back of the child. loud: from 0 to 10. mute: not a sound. */
export const settings = { camera: 'free', loud: 10, mute: false, ...read() };

export function set(name, value) {
  settings[name] = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Then it lasts as long as the page is open.
  }
}
