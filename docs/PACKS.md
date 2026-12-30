# Content packs

A pack adds islands, goods, quests and stories to a world that is already there. It is a folder of data and can never run anything. `packages/packs` reads packs, checks them and puts them together with the game. `packages/packs/sample` is a complete pack with one small island: copy it to begin a new one. `packs/norway` is a large one: Norwegen is nothing but this folder.

```sh
npm run build:packages
npm run check-pack packages/packs/sample
npm run check-pack packs/norway
```

**The format is provisional.** It carries `"format": 0`. As long as it reads 0, it may change without notice. What will count from 1 on stands [below](#what-format-1-will-promise).

## Who does what

The game knows the verbs, a pack brings the nouns. Ringing, swapping, delivering, planting, hoisting a pennant and every other thing one can do are part of the game. A pack says where that happens, with whom, what it takes, what it gives and what it looks like. If a pack needs a new verb, the game has to learn it, in an update that arrives together with the pack. [Rooms](#a-room), [slides](#a-slide), [laws](#a-law-for-every-day) and [people who come to stay](#somebody-who-lives-there) began that way, for Norwegen. The game got to know each of them as such, and whatever makes it Norwegen stands in the pack. So the next island has all of them without a line of code.

## The folder

| Path | What it holds |
| --- | --- |
| `pack.json` | Format, id, version, the price of its sea chart, name and a sentence for the market |
| `LICENSE.md` | What may be done with it. A pack with figures of Wimpelbucht refers to [their terms](../content/LICENSE.md) |
| `goods.json`, `crops.json`, `crafts.json`, `shop.json`, `houses.json` | Lists in the shape of [`content/`](CONTENT.md) |
| `islands/`, `quests/`, `chats/`, `cast/`, `homes/` | A file for each, also in the shape of `content/` |
| `kitchen.json` | `ingredients` and `dishes` to add |
| `outdoors.json` | `pieces` to add |
| `sea.json` | `finds` to add |
| `art/tones.json` | The colours, by name |
| `art/things/` | Everything that just stands around, by name |
| `art/goods/`, `art/pieces/`, `art/crops/`, `art/crafts/`, `art/sources/`, `art/islands/`, `art/rooms/`, `art/slides/`, `art/cast/`, `art/quests/` | What each of these looks like, in a file with its name |
| `workshop/` | Scripts, sketches and notes. Never delivered |

A file that is not in this table is refused. Wild animals, garden flowers and paving are missing here because nothing in a pack can say yet what they look like. Models from files are planned (`"shape": "model"`) and cannot be read yet.

Somebody who lives on an island can be a thing that is alive, like the iceberg or the herring: a drawing whose joints are what they move. A figure with arms and legs is still something only the game can build. A pack that ships with it may use one by its name. Either way `art/cast/<name>.json` has a `sign`, the picture of them on the maps and in every note about them. [Where one meets them](#somebody-who-lives-there) stands with the island.

## Names

Whatever a pack brings along has the id of the pack in front of it: `treehouse.rope`. So two packs never argue about a name, and neither does a pack with anything the game thinks of later. Files leave it out: `art/goods/rope.json`. Names inside one file, such as those of bubbles, notes, orders, tones and joints, stay short.

A pack that [ships with the game](#two-ways-into-a-world) is a part of it, so its names are plain: `glass`, not `norway.glass`. Whoever opens a pack says where it comes from. The pack itself is never asked, so none can claim a plain name.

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

- **Shapes:** `ball`, `slab`, `turned`, `limb`, `sweep`, `band`, `ring`, `plate`, `crag`, `patch`, `lid` and `words`. A `group` puts several parts into their place together. A `joint` does the same and can move.
- **Tones:** a colour in the light and one in the shade, how much it shines, and whether it glows always or after dusk. A pack uses its own tones only, so it looks the same whatever happens to the rest of the game.
- **Moves:** `speak`, `look`, `swing`, `work`, `raise`, `sway`, `wag`, `hop` and `drip`. The game knows how each of them goes. A drawing says which joint does it and how far.
- **Solid:** what one bumps into, and how far it hides what lies behind it from the camera. `high` says up to where: whoever stands above that, on stairs or on a gallery, is not in its way.
- **Lamps** and **smoke:** where it shines after dusk, and where it smokes.
- **Wears:** where on something alive a hat goes, and a moustache. Somebody may [make a law of it](#a-law-for-every-day).

A good also says how it is held, what one can do with it in the hand, and what colour a pot gets from it. A field has a picture for every day, a workshop says how one works there and where one stands.

`packages/packs/src/art.ts` has a comment for every field that needs one.

## An island

`art/islands/<name>.json` says what an island looks like as a whole: its ground, what stands on it, and where one does what. Everything is counted from the middle of the island, x to the east and z to the south, heights from the ground.

- **`ground`** has a kind. So far there is one, a floe.
- **`places`** are where one stands to do something, by role: `quay` and `mate` always, `bell`, `mail`, `list`, `swap`, `mast` and `law` if the content needs them.
- **`plots`**, **`spots`** and **`haunts`** are the places that the content counts.
- **`people`** are those who [live there](#somebody-who-lives-there) out of doors.
- **`brought`** is what stands there once an order has been delivered, by the list and the order on it. Some of it belongs on something else that was ordered, like a bowl on a table. Then `on` names that order and says where the thing lies `until` the other one has arrived.
- **`front`**, on anything that stands there or was brought, is for what looks to the north. The camera looks from the south, so one would only ever see its back. Whoever steps into this circle gets to see it from the other side (`turn`), and once they have left, the camera goes back.
- **`sea`** is where a boat gets through and where it is made fast.
- **`paper`** is what the island looks like on the sea chart and on its own map: areas, ovals and lines, and what somebody has written beside them. The sheet of that map is as large as whatever is drawn on it.

What is said on the way there, on arrival, at the workshop and when the pennant goes up belongs to the content and stands in `islands/<name>.json`, next to the names of the places.

## A room

An island may have up to four rooms that one enters and that exist only there. `islands/<name>.json` says under `rooms` what there is to see and what is said about it, `art/rooms/<name>.json` what it looks like. A room has a frame of its own, x to the right for whoever stands outside in front of its door, z towards them. It may be much larger inside than what it is in.

- **`entry`** is the way in, from one of the places on the island. `mouth` names somebody whose mouth the door is.
- **`ground`** has a kind. So far there is one, a hall cut out of ice: its floor, how its walls lean, `decks` one can stand on and `ramps` or stairs that lead there.
- **`light`** has a tone for the day, the evening and the night, because one sees through the windows what time it is.
- **`places`**: the `door`, `windows` through which one looks out at the island, and a `museum` for all that somebody has ever been given.
- **`panes`** are round windows that nobody looks out of, such as a hatch.
- **`people`** are things that are alive in there, and **`curios`** whatever else has something to say when it is touched.

## Somebody who lives there

Whoever lives on an island can be talked to and brought something. Those out of doors stand under `people` in `art/islands/<name>.json`, those indoors under `people` of their room, and nobody can be in both. There it says

- where one stands to talk to them (`at`) and how near one has to be for it (`reach`),
- how much room they take (`body`), so that nobody walks through them,
- what one sees meanwhile (`view`),
- where they are themselves (`stand`), and
- where their presents go (`shelf`): up to six places and how large a present may be there.

**Somebody may come to stay.** Then `cast/<name>.json` says under `stays` which list has to be worked off before they do, and which quest somebody has to have finished on that island, if there is one. They arrive in the night after that, and nothing on the island may show them before. In the morning the note says so in the words of `came`, to everybody and wherever they wake up. What they say on their arrival is the talk `hello` in `homes/<name>.json`. Everybody sees it once, as soon as they are on the island and have a moment to look around, and hears the other talks from then on.

A bubble of `hello` may have a `cue` for the picture. With `arrive` they come, and before that nobody sees them. With `wave` the camera stays with them while somebody else speaks, and they wave.

Their arrival leaves a trace on the island under their id, as a quest does. So every talk can have another answer once they live there, and so can what one sees [through a window](#a-room).

The knot on the sample island is a small one who does all of that.

## A slide

A slide leads down across an island, and one rides on it: with the keys, with the mouse or with a finger. The game knows how that goes, how the slide leans in a bend and how the time is taken. The pack brings the way.

- `art/slides/<name>.json` has the `path`, place by place, how wide it is and how high its rims are, where posts carry it, where the ice is blank and where bells hang. `line` says how many metres before the end the time is taken, `open` where the rims stop so that others can walk across. `seat` is what one sits on, `start` where one asks for it, outdoors or in a room, `off` where one stands afterwards, and `board` where the best times are written.
- `islands/<name>.json` says under `slides` what counts: the stars, how fast nobody can be (`least`), the times of those who live there, and what is said at the top and at the bottom.

`packages/packs/src/ride.ts` counts out the ride, for the page as well as for the check. So before anybody else does, the check has been down there three times: with its hands off, for the bells and for the time. `npm run check-pack` prints how long that took, which helps with `least` and with the times on the board.

## A law for every day

An island may have laws, at least four of them, and one holds at a time. Whoever is there votes on the next one. The game counts the votes, has the host read out what holds now, and knows everything a law can do. The pack says which of it a law does. One that only stands on paper is a good law as well.

- `islands/<name>.json` names the `laws`: what they say, and what they do to the goods. `adds` puts something on top of every trade, `goes` lets everybody trade more often, `doubles` names a source that gives twice as much. A line after every sentence, `ends`, belongs here too.
- `art/islands/<name>.json` says under `laws` what one sees and hears of them: what `stands` around on that day, a `curio` among it that has something to say, what everybody `wears`, how everybody `walks`, their `size`, whether everybody `whispers`, whether the `snow` falls up, which `hour` it looks like all day, and which two colours it `swaps`.
- The place `law` has a sheet on which the game writes what holds today. `votes` is where one votes, outdoors or in a room, with a sheet for each of the two laws and a slot for the slip of paper.

What everybody wears is drawn for a head that is a metre wide, and the game fits it to every head there is. It counts from the top of the head, or from the upper edge of the mouth. Whoever is drawn by a pack says under `wears` where on them that is.

A law holds on its island and in its rooms, for guests as well, and never at sea.

## Two ways into a world

**A pack ships with the game** if it lies in `packs/` in this repository. So far that is Norwegen. Every world has it, and the two of them change together, in the same commit. So the game may rely on it. What `join(game, shipped)` makes of them is the game from then on, and every other pack is checked against that. Such a pack has no price.

**A pack comes later** if a world gets it by itself, together with its sea chart, and keeps it for good. A world remembers these packs in the order in which they came, and `join` takes them in that order. The game never needs anything out of one of them, because not every world has it. What a world does not have does not exist in it: no page in the cookbook, no name on the chart. How such a pack gets onto a server stands in [running a Wimpelbucht at home](OPERATIONS.md#7-islands-that-come-later).

Either way a pack only adds. A dish of a pack has to ask for something of its own, so every pot that worked before still gives the same dish. The chart grows by whole squares where an island needs room, and nothing on it moves.

## What is checked

A pack with a problem is not delivered. `open` looks at each file, `check` at how all of it fits together:

- Everything has a name with the pack in front, and refers to something that is there.
- Texts are nothing but text. Markup is refused, and so are straight quotation marks, which could end an attribute of a page. Who quotes somebody takes „those of print“.
- The game with the pack passes the check of the content: every good can be had, every quest can be finished, every line is said.
- Every good, crop, workshop, piece, island and quest has its picture, and there is no picture of anything else.
- Nothing is too heavy. Triangles are counted from the numbers, without building anything. One good may have 12,000, a field 75,000, a thing 60,000 and an island 250,000.
- On an island one gets to every place on foot, starting at the jetty, with everything standing there that ever will. The same goes for a room, from its door.
- Whoever lives there and has something to tell has one place where one can talk to them, and a picture for the map. Whoever comes to stay is on no picture of the island before that.
- An island with laws has a bell where they are read out, a sheet that says which one holds, and one place to vote. One gets everywhere whichever law holds, and even with everybody wearing something at once it is not too heavy.
- A slide has no bend that is too sharp, nobody gets stuck on it, all of its bells can be rung on one ride, and every time on its board can be beaten. It leads across no plot, and no boat runs into it.
- A newer version has everything the older one had (`lost`), its islands lie where they were, and its slides lead where they did, because the times on their boards stay.

Whoever is still drawing can ask about one drawing alone with `checkDrawing`.

## What format 1 will promise

Format 1 begins with the first pack that comes to a world by itself. As long as every pack ships with the game, the format changes together with them. From format 1 on every game has to read it, for good. So:

- A name in the format never changes its meaning and never goes away. A number that may be left out keeps its default.
- What a drawing means is fixed: outline, tones and place. How many triangles the game spends on it is not.
- New shapes, moves, roles and fields make the number one higher. A game that does not know a number says that it needs an update and leaves the pack alone.
- A pack that is there never loses anything. Its island stays where it is.
