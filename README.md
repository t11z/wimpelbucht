# Wimpelbucht

A cosy 3D game about gathering, building and trading between islands, for one household on its own server. "Wimpelbucht" is German for "pennant bay".

You live in a crate at the beach. The lid of the crate is your boat. You gather what the tide leaves behind, turn the crate into a house of up to 27 rooms, lay out paths and gardens around it, grow flowers in colours that nobody has seen yet, sail to other islands and trade there. Wherever you have lived through something you may hoist your own pennant, build and let others move in. The stories are quests that nobody has to take on, and there is no end one could reach.

**It can be played, and it is far from finished.** There is a first bay, two other islands and the open sea between them, fields and a garden, a stove, a workshop, a house to build and to furnish, neighbours to visit, feasts, a gallery of everybody who lives in the wild, delivery lists and quests. Up to four players share one world, on a computer or a tablet, in the browser. Whoever is new is shown the first steps by small slips of paper, one at a time, and can put them away. The texts are in German.

The look and most of the characters come from [Plauderkiste](https://github.com/t11z/plauderkiste). The two projects share no code and run without each other.

## Documentation

- [The rules](docs/RULES.md): what the game does, and how the code is put together
- [The content](docs/CONTENT.md): how goods, islands, quests and talks are written
- [Content packs](docs/PACKS.md): how islands and stories that come later are put together, and what they look like
- [The server](docs/SERVER.md): how a household shares one world, what is kept, and who may come in
- [Running a Wimpelbucht at home](docs/OPERATIONS.md): setting it up, copies, updates, and what to do when something does not work

## Try it

With Docker, on a computer that is on whenever somebody wants to play:

```sh
git clone https://github.com/t11z/wimpelbucht.git && cd wimpelbucht
cp .env.example .env
docker compose up -d
docker compose logs wimpelbucht
```

This fetches the image of the latest [release](https://github.com/t11z/wimpelbucht/releases), for amd64 and arm64. The log shows an address and a code. Open the address in a browser and enter the code. If the others in your home are to play as well, `.env` needs the address of the computer first. [The manual](docs/OPERATIONS.md) says how, and everything else.

Without Docker, Node.js 22.18 or newer is all it takes:

```sh
npm ci
npm run build
npm start
```

The world is kept in the folder `data` then. Copy `.env.example` to `.env` here as well.

## Development

The repository is an npm workspace.

| Folder | What is in it |
| --- | --- |
| `packages/rules` | the rules of the game, which know no graphics, no clock and no network |
| `packages/packs` | reads and checks content packs, and puts them together with the game |
| `packages/protocol` | what a page and the server say to each other |
| `apps/server` | the server of a household: Fastify, SQLite and a WebSocket |
| `apps/web` | the page: three.js, no framework |
| `content` | goods, islands, characters and stories as data |
| `packs` | content packs that ship with the game, islands with everything on them. So far these are Norwegen and the Baumhausinsel |
| `deploy` | what goes with the container |

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run dev:server   # the server, started again after every change
npm run dev:web      # the page next to it, on port 5173
npm run days         # lets a few simple players play and prints how long everything takes
npm run upgrades     # goes on here with worlds from every version that is out, and says what they lose
npm run check-pack packages/packs/sample   # says what is wrong with a content pack
```

While the page runs on its own port, `PUBLIC_URL` has to be `http://localhost:5173`.

`docker compose build` makes an image of what lies in this folder, and `docker compose up -d` starts it from then on.

Titles of pull requests follow [Conventional Commits](https://www.conventionalcommits.org). From them release-please keeps a pull request with the next version and its changes. Once that is merged, the release is there, and its images are built and published.

## License

The code is free under the [MIT License](LICENSE). The figures, their dialogues and their stories are not: everything in `content` and in `packs`, and [what brings it to life in the page](apps/web/LICENSE.md), comes under [terms of its own](content/LICENSE.md). In short, you may play, run your own server, contribute and share free content packs, but nobody sells the figures or uses them elsewhere without asking.
