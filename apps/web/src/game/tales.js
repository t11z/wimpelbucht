/* Plays the talks of the contents, bubble by bubble, and brings back which answers were given. */
import * as rules from '@wimpelbucht/rules/play';

/**
 * talk: the bubbles. lines: their texts. key: what the texts are filed under. known: what is noted already.
 * before(node), after(node): what a bubble sets in motion before it is said, and once it has been read.
 */
export async function tell(game, { talk, lines, key, who = null, known = [], before = null, after = null }) {
  const answers = [];
  const notes = [];
  let stopped = false;
  for (let at = 'begin'; at; ) {
    const node = talk[at];
    const said = (id) => game.fill(lines[`${key}.${id}`] ?? '');
    const options = node.ask?.map((_, n) => said(`${at}.${n + 1}`));
    await before?.(node, at);
    const pick = await game.talk.say(node.who ?? who, said(at), { mood: node.mood, ask: options });
    if (node.note) notes.push(node.note);
    if (node.stop) stopped = true;
    await after?.(node, at);
    if (options) {
      await game.answer(options[pick]);
      answers.push(pick);
      at = node.ask[pick];
    } else at = rules.after(node, [...known, ...notes]);
  }
  game.talk.hush();
  return { answers, notes, stopped };
}
