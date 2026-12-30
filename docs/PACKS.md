# Content packs

A pack adds islands, goods, quests and stories to a world that is already there. It is a folder of data and can never run anything. `packages/packs` reads packs, checks them and puts them together with the game. `packages/packs/sample` is a complete pack with one small island: copy it to begin a new one.

```sh
npm run build -w @wimpelbucht/rules
npm run check-pack packages/packs/sample
```

**The format is provisional.** It carries `"format": 0`. As long as it reads 0, it may change without notice. What will count from 1 on stands [below](#what-format-1-will-promise).

## Who does what

The game knows the verbs, a pack brings the nouns. Ringing, swapping, delivering, planting, hoisting a pennant and every other thing one can do are part of the game. A pack says where that happens, with whom, what it takes, what it gives and what it looks like. If a pack needs a new verb, the game learns it first, in an update of its own.

## The folder

| Path | What it holds |
| --- | --- |
| `pack.json` | Format, id, version, the price of its sea chart, name and a sentence for the market |
| `LICENSE.md` | What may be done with it. A pack with figures of Wimpelbucht refers to [their terms](../content/LICENSE.md) |
| `goods.json`, `crops.json`, `crafts.json`, `shop.json`, `houses.json` | Lists in the shape of [`content/`](CONTENT.md) |
| `islands/`, `quests/`, `chats/` | A file for each, also in the shape of `content/` |
| `kitchen.json` | `ingredients` and `dishes` to add |
| `outdoors.json` | `pieces` to add |
| `sea.json` | `finds` to add |
| `art/tones.json` | The colours, by name |
| `art/things/` | Everything that just stands around, by name |
| `art/goods/`, `art/pieces/`, `art/crops/`, `art/crafts/`, `art/sources/`, `art/islands/`, `art/quests/` | What each of these looks like, in a file with its name |
| `workshop/` | Scripts, sketches and notes. Never delivered |

A file that is not in this table is refused. Characters, wild animals, garden flowers and paving are missing here because nothing in a pack can say yet what they look like. Models from files are planned (`"shape": "model"`) and cannot be read yet.

## Names

Whatever a pack brings along has the id of the pack in front of it: `treehouse.rope`. So two packs never argue about a name, and neither does a pack with anything the game thinks of later. Files leave it out: `art/goods/rope.json`. Names inside one file, such as those of bubbles, notes, orders, tones and joints, stay short.

A pack may refer to everything the game has, packs that ship with it included, and never to one that comes later. This works the other way round as well: once there are packs, the ids of the game are a promise too.

## What things look like

A drawing is a list of parts. Each part is a shape that the game knows how to build, with its measures, a tone and a place. Metres and degrees; x to the right, y up, z towards whoever looks at it.

```json
{
  "parts": [
    { "shape": "turned", "profile": [[0.1, 0], [0.09, 1.57], [0.06, 1.6]], "fine": 12, "tone": "dark" },
    {
      "shape": "joint",
      "id": "bell",
      "at": [0, 1.5, 0.2],
      "parts": [{ "shape": "turned", "profile": [[0.11, 0], [0.08, 0.08], [0.03, 0.15]], "fine": 16, "tone": "lamp" }]
    }
  ],
  "moves": [{ "joint": "bell", "does": "swing", "turn": [0, 0, 25] }],
  "solid": { "round": [{ "x": 0, "z": 0, "r": 0.15 }] }
}
```

- **Shapes:** `ball`, `slab`, `turned`, `limb`, `sweep`, `band`, `ring`, `plate`, `crag`, `patch` and `words`. A `group` puts several parts into their place together. A `joint` does the same and can move.
- **Tones:** a colour in the light and one in the shade, how much it shines, and whether it glows always or after dusk. A pack uses its own tones only, so it looks the same whatever happens to the rest of the game.
- **Moves:** `speak`, `look`, `swing`, `work` and `raise`. The game knows how each of them goes. A drawing says which joint does it and how far.
- **Solid:** what one bumps into.

`packages/packs/src/art.ts` has a comment for every field that needs one.

## An island

`art/islands/<name>.json` says what an island looks like as a whole: its ground, what stands on it, and where one does what. Everything is counted from the middle of the island, x to the east and z to the south, heights from the ground.

- **`ground`** has a kind. So far there is one, a floe.
- **`places`** are where one stands to do something, by role: `quay` and `mate` always, `bell`, `mail`, `list`, `swap` and `mast` if the content needs them.
- **`plots`**, **`spots`** and **`haunts`** are the places that the content counts.
- **`brought`** is what stands there once an order has been delivered.
- **`sea`** is where a boat gets through and where it is made fast.

## Two ways into a world

**A pack ships with the game** if it lies in `packs/` in this repository. There is none yet. Every world has it, and the two of them change together, in the same commit. So the game may rely on it. What `join(game, shipped)` makes of them is the game from then on, and every other pack is checked against that. Such a pack has no price.

**A pack comes later** if a world gets it by itself, together with its sea chart, and keeps it for good. A world remembers these packs in the order in which they came, and `join` takes them in that order. The game never needs anything out of one of them, because not every world has it. What a world does not have does not exist in it: no page in the cookbook, no name on the chart.

Either way a pack only adds. A dish of a pack has to ask for something of its own, so every pot that worked before still gives the same dish. The chart grows by whole squares where an island needs room, and nothing on it moves.

## What is checked

A pack with a problem is not delivered. `open` looks at each file, `check` at how all of it fits together:

- Everything has a name with the pack in front, and refers to something that is there.
- Texts are nothing but text. Markup is refused, and so are straight quotation marks, which could end an attribute of a page. Who quotes somebody takes „those of print“.
- The game with the pack passes the check of the content: every good can be had, every quest can be finished, every line is said.
- Every good, crop, workshop, piece, island and quest has its picture, and there is no picture of anything else.
- Nothing is too heavy. Triangles are counted from the numbers, without building anything. One good may have 12,000, a field 75,000, a thing 60,000 and an island 250,000.
- On an island one gets to every place on foot, starting at the jetty, with everything standing there that ever will.
- A newer version has everything the older one had (`lost`), and its islands lie where they were.

Whoever is still drawing can ask about one drawing alone with `checkDrawing`.

## What format 1 will promise

Format 1 begins with the first pack that comes to a world by itself. As long as every pack ships with the game, the format changes together with them. From format 1 on every game has to read it, for good. So:

- A name in the format never changes its meaning and never goes away. A number that may be left out keeps its default.
- What a drawing means is fixed: outline, tones and place. How many triangles the game spends on it is not.
- New shapes, moves, roles and fields make the number one higher. A game that does not know a number says that it needs an update and leaves the pack alone.
- A pack that is there never loses anything. Its island stays where it is.
