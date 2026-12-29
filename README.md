# Wimpelbucht

A cosy 3D game about gathering, building and trading between islands, for one household on its own server. "Wimpelbucht" is German for "pennant bay".

You live in a crate at the beach. The lid of the crate is your boat. You gather what the tide leaves behind, turn the crate into a house of up to 27 rooms, lay out paths and gardens around it, grow flowers in colours that nobody has seen yet, sail to other islands and trade there. Wherever you have lived through something you may hoist your own pennant, build and let others move in. The stories are quests that nobody has to take on, and there is no end one could reach.

**There is nothing to play yet.** The rules of a first slice are done: a bay, one other island and the open sea between them, a field, a garden, a stove, a workshop, a house to build, neighbours to visit, a gallery of everybody who lives in the wild, a delivery list and a quest. The picture follows.

The look and most of the characters come from [Plauderkiste](https://github.com/t11z/plauderkiste). The two projects share no code and run without each other.

## Documentation

- [The rules](docs/RULES.md): what the game does, and how the code is put together
- [The content](docs/CONTENT.md): how goods, islands, quests and talks are written
- [Content packs](docs/PACKS.md): how islands and stories that come later are put together, and what they look like

## Development

Node.js 22.18 or newer. The repository is an npm workspace. `packages/rules` holds the rules of the game, which know no graphics, no clock and no network. `content` holds goods, islands, characters and stories as data. `packages/packs` reads and checks content packs, which add to them.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run days   # lets a few simple players play and prints how long everything takes
npm run check-pack packages/packs/sample   # says what is wrong with a content pack
```

## License

The code is free under the [MIT License](LICENSE). The figures, their dialogues and their stories are not: everything in `content` comes under [terms of its own](content/LICENSE.md). In short, you may play, run your own server, contribute and share free content packs, but nobody sells the figures or uses them elsewhere without asking.
