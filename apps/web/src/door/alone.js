/* The title for whoever plays alone: one goes on in the own bay, or begins. */
import { aboutOf } from '../game/about.js';
import { Hosting } from '../game/moving.js';
import { ME, resumed, store } from '../game/store.js';
import { close, greet, lift, onward, room } from './front.js';
import { LAST } from './opened.js';

/** Whoever loads the page once more, or gets a new version of it, goes on at once. */
function isBack() {
  try {
    const back = resumed || sessionStorage.getItem(LAST) !== null;
    sessionStorage.setItem(LAST, ME);
    return back;
  } catch {
    // Without a memory there is only the title.
    return resumed;
  }
}

export async function enter() {
  if (isBack()) return;
  const { self, world, probing } = store;
  const about = self.ready ? aboutOf(self) : null;
  await lift({ now: world, people: [{ id: ME, about }], home: (sheet) => new Hosting(sheet) });
  await new Promise((act) =>
    room.replaceChildren(
      onward(
        about
          ? {
              flag: about.flag,
              name: 'Weiterspielen',
              note: `${about.name}, ${probing ? 'Probebucht' : `Tag ${world.day}`}`,
              act,
            }
          : { flag: null, name: 'Losspielen', note: 'Eine neue Bucht wartet', act },
      ),
    ),
  );
  greet(ME);
  close();
}
