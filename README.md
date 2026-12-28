# Wimpelbucht

A cosy 3D game about gathering, building and trading between islands, for one household on its own server. "Wimpelbucht" is German for "pennant bay".

You live in a crate at the beach. The lid of the crate is your boat. You gather what the tide leaves behind, turn the crate into a house of up to 27 rooms, sail to other islands and trade there. Wherever you have lived through something you may hoist your own pennant, build and let others move in. The stories are quests that nobody has to take on, and there is no end one could reach.

**There is nothing to play yet.** This is the scaffold. The rules come first, the picture follows.

The look and most of the characters come from [Plauderkiste](https://github.com/t11z/plauderkiste). The two projects share no code and run without each other.

## Development

Node.js 22.18 or newer. The repository is an npm workspace. `packages/rules` holds the rules of the game, which know no graphics, no clock and no network.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

## License

[MIT](LICENSE)
