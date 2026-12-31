# Content packs

A pack adds islands, goods, quests and stories to a world that is already there. It is a folder of data and can never run anything. `packages/packs` reads packs, checks them and puts them together with the game. `packages/packs/sample` is a complete pack with one small island: copy it to begin a new one. `packages/packs/story` has no island at all, only [a story that happens in Norwegen](#a-story-on-another-island). `packs/norway`, `packs/treehouse` and `packs/nightisle` are large ones: Norwegen, the Baumhausinsel and the Nachtinsel are nothing but these folders.

```sh
npm run build:packages
npm run check-pack packages/packs/sample
npm run check-pack packages/packs/story
npm run check-pack packs/norway
npm run check-pack packs/treehouse
npm run check-pack packs/nightisle
```

**The format is provisional.** It carries `"format": 0`. As long as it reads 0, it may change without notice. What will count from 1 on stands [below](#what-format-1-will-promise).

## Who does what

The game knows the verbs, a pack brings the nouns. Ringing, swapping, delivering, planting, hoisting a pennant and every other thing one can do are part of the game. A pack says where that happens, with whom, what it takes, what it gives and what it looks like. If a pack needs a new verb, the game has to learn it, in an update that arrives together with the pack. [Rooms](#a-room), [slides](#a-slide), [laws](#a-law-for-every-day) and [people who come to stay](#somebody-who-lives-there) began that way, for Norwegen, and [trees](#a-tree), [swings](#something-to-sit-on), [holes to look into](#a-hole-to-look-into) and [birds that want their song back](#somebody-wild) for the Baumhausinsel. For the Nachtinsel it learned what [open land](#open-land) is, that it can be [dark at noon](#a-night-of-its-own), how one [pulls up a morning](#a-morning-to-pull-up) there, what else than a sail [hangs on a boat](#something-for-the-bow), and that [somebody may have to leave in the evening](#somebody-who-is-not-always-there). The game got to know each of them as such, and whatever makes it Norwegen stands in the pack. So the next island has all of them without a line of code.

## The folder

| Path | What it holds |
| --- | --- |
| `pack.json` | Format, id, version, the price of its sea chart, name and a sentence for the market |
| `LICENSE.md` | What may be done with it. A pack with figures of Wimpelbucht refers to [their terms](../content/LICENSE.md) |
| `goods.json`, `crops.json`, `crafts.json`, `shop.json`, `houses.json` | Lists in the shape of [`content/`](CONTENT.md) |
| `islands/`, `quests/`, `chats/`, `cast/`, `homes/`, `moved/` | A file for each, also in the shape of `content/` |
| `kitchen.json` | `ingredients` and `dishes` to add |
| `outdoors.json` | [`pieces`](#something-for-out-of-doors) to add |
| `sea.json` | `finds` to add |
| `gallery.json` | `haunts` and `creatures` to add: [who lives there in the wild](#somebody-wild) |
| `art/tones.json` | The colours, by name |
| `art/things/` | Everything that just stands around, by name |
| `art/goods/`, `art/pieces/`, `art/gear/`, `art/crops/`, `art/crafts/`, `art/sources/`, `art/islands/`, `art/rooms/`, `art/slides/`, `art/scenes/`, `art/cast/`, `art/quests/`, `art/haunts/`, `art/creatures/` | What each of these looks like, in a file with its name |
| `workshop/` | Scripts, sketches and notes. Never delivered |

A file that is not in this table is refused. That goes for recordings as well, because [the page makes every voice itself](CONTENT.md#voices). Garden flowers and paving are missing here because nothing in a pack can say yet what they look like. Models from files are planned (`"shape": "model"`) and cannot be read yet.

Somebody who lives on an island is a thing that is alive, like the iceberg or the herring: a drawing whose joints are what they move. Or they have [arms and legs](#somebody-with-arms-and-legs) and go about like everybody else. A pack that ships with the game may also use one of its own figures by name. Either way `art/cast/<name>.json` has a `sign`, the picture of them on the maps and in every note about them. [Where one meets them](#somebody-who-lives-there) stands with the island. Whoever does nothing but write, from far away, has only a `pen`: the colour of their name and of what they say.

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

- **Shapes:** `ball`, `slab`, `turned`, `limb`, `sweep`, `band`, `ring`, `plate`, `crag`, `patch`, `lid` and `words`. A `group` puts several parts into their place together. A `joint` does the same and can move. The outline of something `turned` goes up on its outside. One that only goes down shows its inside, and through the front of it one sees what is behind, so the check does not let it through. Neither does it let through what has no surface at all: a `limb` or a `path` that ends where it begins, a `sweep` with `to` before `from`, something `closed` with less than three points, a `band` that runs the way it is wide, a `crag` whose lower edge reaches its upper one, and a `patch` with waves as deep as it is wide.
- **Outlines:** a `plate` is cut out along the path of an SVG, in which y grows downwards. That is one line without holes, which comes back to where it began and never runs into itself. Numbers are written out, so `0.001` and not `1e-3`. An arc that ends where it begins draws nothing, so a circle takes two of them. `edge` is taken off all around in front and behind, and the outline needs room for it.
- **Tones:** a colour in the light and one in the shade, how much it shines, and whether it glows always or after dusk. A pack uses its own tones only, so it looks the same whatever happens to the rest of the game.
- **Several tones on one part:** `{ "along": "y", "tones": ["red", "paper"], "at": [0.2] }` is red up to 0.2 and paper above that. `{ "checks": ["red", "paper"], "size": 0.05 }` has checks on every side. Each tone ends exactly there, whatever the shape is. That costs triangles, the more of them the smaller the checks are, and the check counts them.
- **Matter:** what the wind and the year do to a part. A `leaf` sways a little, turns in autumn and has snow on it in winter. A `needle` hardly sways, stays green and carries snow. `grass` waves and turns with the year. Everything else stays as it is drawn, and snow lies on it in winter. On an island with a `climate` it is that season all year round, also for whatever somebody puts up there. The pack draws the snow on everything plain itself there, because it knows where it lies.
- **Moves:** `speak`, `look`, `swing`, `work`, `raise`, `sway`, `wag`, `hop`, `drip`, `flick`, `breathe`, `sneeze`, `step`, `part`, `leave` and `rise`. The game knows how each of them goes. A drawing says which joint does it and how far at most: by so many degrees (`turn`), so many metres (`slide`), or so much of its own size (`swell`, where 0.1 makes it a tenth longer along that axis). What goes with every `step` needs legs, and what comes `part` is one half of [a ribbon](#something-to-leap-over-and-to-run-through). Whoever has to `sneeze` takes a long breath and then bursts forward. What does `leave` is there [at some times of the day only](#somebody-who-is-not-always-there), and what does `rise` hangs on [a rope that somebody pulls](#a-morning-to-pull-up).
- **Solid:** what one bumps into, and how far it hides what lies behind it from the camera. `high` says up to where: whoever stands above that, on stairs or on a gallery, is not in its way.
- **Lamps** and **smoke:** where it shines after dusk, and where it smokes.
- **Wears:** where on something alive a hat goes, and a moustache. Somebody may [make a law of it](#a-law-for-every-day).

A good also says how one holds it (`hold`), what one can do with it in the hand (`use`), and what colour a pot gets from it (`stain`). What one eats or sows needs no `use`, because that is what one does with it. Everything else without one can only be shaken. The game takes a thing to wherever it needs it, so most uses go with every way to hold it. These do not:

| What one does with it | How one holds it |
| --- | --- |
| `drum` | In both arms (`hug`) |
| `breathe` | On the open hand (`palm`) or in the fist (`fist`). In the middle of its front it has a pane, 26 cm wide in the hand. It may lean |
| `tickle`, and what one sips or licks | On the open hand or in the fist |
| What one eats with a spoon | In both arms. That is how it is held if nothing is said about it |

A field has a picture for every day, and its plants stand on the ridge of their row, where the earth is 22 cm high. A workshop says how one works there and where one stands.

What the game makes of a drawing depends on what it is a picture of. Whatever it would pass over is refused, so nobody has to find out why a leaf does not move:

| A picture of | What it can have besides shapes |
| --- | --- |
| a good, a plant, a find, [what has gone](#something-has-gone) | Nothing. It becomes a part of something larger. Only a good that one can light (`shine`) has one lamp, its flame |
| a workshop | Letters, leaves, `solid`, and joints that `work` |
| something that stands on an island | Everything except joints that `work` or go with a `step`. Only somebody has joints that `speak`, `hop` and `sneeze`. A joint that does `raise` waits for a letter, so there has to be a mailbox |
| something that stands in a room | The same without leaves and without `raise`, `leave` and `rise`: no wind blows in there, no snow falls, no letter comes, and one does not see the sky. It swings only for whoever touches it, or gets that high on a swing. Nobody runs in there, so there are no hurdles and no ribbons |
| something for out of doors | Everything but `raise`, `leave`, `rise`, `smoke`, `wears`, and joints that `work` or go with a `step` |
| [something for the bow](#something-for-the-bow) | One lamp, and joints that `sway` |
| what one slides on, and what a rope runs over | Letters and leaves. Nothing of it moves by itself |
| what is around [a hole to look into](#a-hole-to-look-into) | The same |
| [a trace, and the sign beside it](#something-has-gone) | The same |
| whoever has a part in what is to be seen in there | Letters, lamps, eyelids, and joints that `speak`, `look`, `sway`, `wag`, `hop`, `drip`, `flick`, `breathe` or `sneeze` |
| what everybody wears because of a law | Nothing |

Nobody draws a second, small picture of anything. The game takes one of every good, workshop, house and piece of a pack by itself, for the store, the bills and the maps.

Every measure, with its limits and with what it is when it is left out, stands in the schemas, which have a comment for each that needs one. A drawing is in `packages/packs/src/art.ts`, the rest in `island.ts`, `room.ts`, `slide.ts`, `peep.ts` and `cast.ts` beside it.

## Something for out of doors

Everybody can put things up around their house, and a pack may bring more of them. `outdoors.json` says under `pieces` how many metres one of them takes (`size`), what it costs, and on what ground and in which seasons it can stand. If the `shop.json` sells a plan for it, one has to buy that first. `art/pieces/<name>.json` is the drawing. Its middle is the middle of those metres, and its front looks towards z.

Every piece does something:

- One sits down on its `seats`, swings if they hang from a joint, and is cheered if they are a [podium](#a-podium).
- One leaps over it if it is a [hurdle](#something-to-leap-over-and-to-run-through).
- It shines after dusk where it has `lamps`. Whoever is there can put it out and light it again, which is what `lights` in the rules stands for.
- It can be painted in the colours of the furniture if the rules say `tones`. `paint` names the tone that makes room for them. The way it has come stays one of the choices.
- Whatever has no seats can be nudged. Then it gives a little, moves as its `moves` say, and says the next line of its `curio`, if it has any. With such a line, or with something that waits for a touch, a bench can be nudged as well.

Nobody knows what is going to stand beside it. So a piece keeps to its metres: up to a height of 2 metres it sticks out by 15 cm at most, above that by a metre, and whoever swings there gets no farther than 15 cm either. What one bumps into stays inside, and there is a way from the meadow to each of its seats. A garden may be full of them, so the game draws them with fewer corners than anything else.

## Something for the bow

Most of what the shop has for a boat is there to be looked at. A ware with `"gear": "bow"` is of use: [an island may ask for it](#a-night-of-its-own), and without it nobody gets there. Its `note` says what it is good for, because one cannot see that. One buys it once, at the own jetty, where it can be hung on before that to see what it looks like. From then on it stays there, whatever else becomes of the boat.

`art/gear/<name>.json` is the drawing. Its middle is where it is made fast, and its front looks away from the boat. Nobody knows which hull it is going to hang on. So the game puts a post below it that is as long as it has to be, and the drawing keeps to what is free at the bow of all of them: 40 cm to both sides, 1.4 m up, 15 cm down, 1.2 m ahead and 30 cm back. If it has a lamp, that one shines instead of the small one at the mast, which gets five and a half metres far. Its joints `sway` with the waves.

## An island

`art/islands/<name>.json` says what an island looks like as a whole: its ground, what stands on it, and where one does what. Everything is counted from the middle of the island, x to the east and z to the south, heights from the ground.

- **`ground`** has a kind: a `floe`, [open `land`](#open-land), or a [`tree`](#a-tree).
- **`stands`** are all things that are there from the start, up to 300 of them. Whatever is not there all the time says `when` it is.
- **`places`** are where one stands to do something, by role: `quay` and `mate` always, `bell`, `mail`, `list`, `swap`, `mast` and `law` if the content needs them.
- **Room for what players put up** is not in the drawing but in the rules, as the [map of the island](CONTENT.md#the-map-of-an-island), metre by metre. It has to fit the drawing, so the check counts both out against each other.
- **`plots`**, **`spots`** and **`haunts`** are the places that the content counts. Whoever is [wild](#somebody-wild) may turn up at any height, and has a place for a portrait under `portraits`.
- **`stops`** are where [somebody who has come along](CONTENT.md#whoever-comes-along) goes to see something, each by the name it has in the content: `at` and `turn`, how long they `stay` there, and what they do meanwhile (`act`). They have to get there on foot. With `when` they only go there at those times of the day, because nobody marvels at an empty hollow.
- **`people`** are those who [live there](#somebody-who-lives-there) out of doors.
- **`night`** and **`dawn`** are for an island where it is [always dark](#a-night-of-its-own).
- **`peeps`** are [holes one can look into](#a-hole-to-look-into).
- **`cases`** are the traces of [something that has gone](#something-has-gone).
- **`brought`** is what stands there once an order has been delivered, by the list and the order on it. Some of it belongs on something else that was ordered, like a bowl on a table. Then `on` names that order and says where the thing lies `until` the other one has arrived.
- **`front`**, on anything that stands there or was brought, is for what looks to the north. The camera looks from the south, so one would only ever see its back. Whoever steps into this circle gets to see it from the other side (`turn`), and once they have left, the camera goes back.
- **`sea`** is where a boat gets through and where it is made fast.
- **`paper`** is what the island looks like on the sea chart and on its own map: areas, ovals and lines, and what somebody has written beside them. The sheet of that map is as large as whatever is drawn on it. What stands on it can be the picture of a place (`of` and its role) or of somebody whom one always meets in the same spot (`who`). Then the name stands beside it, one can tap on it to be led there, and somebody who is gone is gone from the map as well. With `brought` it only appears once that has been delivered. The notes on the sea chart can be read before anybody has been there, so that is where a hint belongs.

An island may have forty lamps, everything counted that will ever stand there. The five that are nearest to somebody shine for them, and none of them goes on or out all of a sudden.

What is said on the way there, on arrival, at the workshop and when the pennant goes up belongs to the content and stands in `islands/<name>.json`, next to the names of the places.

## Open land

A floe is flat and made of ice. `land` is a meadow with hills and hollows. On the Nachtinsel somebody lives on a hill, because the stars are three metres closer there, and somebody very large sleeps in a hollow.

- **`rim`** has the corners of the meadow, and `high` says how high it lies above the water: at its rim, and nine metres and more away from it. Within a `beach` it ends in sand. `paths` are where so many have walked that no grass grows any more, and nothing should stand there.
- **`hills`** are round: so `high` in the middle, level there as far as `flat` reaches, and gone at `r`. Below zero it is a hollow. Where two of them meet they add up. None is so steep that nobody would want to walk there, and no hollow is so deep that the sea would come in.
- **`decks`** have straight sides, and `r` reaches from their middle to the middle of a side. **`bridges`** may lead up or down, and `sags` is how far they hang through. One without `rails` is a jetty. Railings come by themselves wherever one could fall, and now and then there is a lantern on a post, on top of the lamps an island may have. Whatever leaves a deck through the air, like a [slide](#a-slide), needs a circle under `open`, where there is no railing.
- **`tones`** are those of the earth below the grass and of the wood. The meadow looks like the season. An island may bring `grass` of its own instead, in two tones, with a `hem`, a `path` and `sand` that go with it, and with `glimmer`: little dots in the grass that shine in the dark.

```json
"hills": [{ "at": [-20, -7], "r": 13.6, "flat": 7.6, "high": 2.9 }, { "at": [0, -14.5], "r": 10.4, "flat": 6, "high": -1.2 }]
```

**Every place has one height, as on a map.** Where a deck lies above something else, one walks on the deck, and nobody gets below it. Whatever stands on it is put there like anywhere else, with x and z, and its height is counted from the planks.

## A tree

A `tree` has a meadow at its foot, with `decks` and `bridges` like any [open land](#open-land), and no hills. Its trunk stands in the middle of the island. Since nobody gets below a deck, all of them belong beside the meadow, out over the water, and only the top one lies on the trunk itself. The branches that carry them come by themselves.

- **`trunk`** is as thick as a list of radii says, evenly spread from the water to its top. It has `roots` as well, and one bumps into them.
- **`stairs`** lead from place to place: degrees around the trunk (0 is south of it, 90 is east) and metres above the water. Between two places that are as high as each other one walks on the level. That is where a bridge begins.

The camera walks around the trunk with whoever climbs it.

## A night of its own

On the Nachtinsel it is dark at noon as well. `night` in the art of an island says how many metres around its middle (`r`), and that has to be twelve more than what it takes up on the chart. From the sea it is a dome with stars in it. Whoever sails in goes through an evening on the way, and outside it goes on being day.

- **`moon`** names a thing on the island that is the moon. It is there [at some times of the day only](#somebody-who-is-not-always-there), and as long as it is, there is none in the sky. When its time is over it goes up, and is the one that everybody sees.
- **When the evening comes everywhere else** there are other things to talk about. So each talk with the host can have a second one from then on: `hello-dark`, `still-dark`, `lived-dark`, `hoisted-dark`, `again-dark`.
- **The weather** may leave the island in peace. `spared` in `islands/<name>.json` has every kind that never comes there, and the days are dealt out among those that do. Nobody is spared the sun. `skies` in the texts says what a kind is called there and what it is like, because a sunny day may be a starry one.
- **Whoever rings** may do something else instead, such as blinking with a lamp. `signs` in the texts have a word for what is there (`bell`), for what one does with it (`ring`), and for its place on the map (`called`).
- **Its maps** are dark, with stars among the waves. What is drawn on them has to be light enough for that.

**Nobody finds it without a light.** With `needs` in `islands/<name>.json` one comes out on the other side of the dark again, without having seen anything:

```json
"needs": { "gear": "bowlantern", "says": "sputnik" }
```

`gear` is [what has to hang at the bow](#something-for-the-bow). It is enough if one of the boats that travel together has it, and nobody needs it to get away, or to turn round again right after that. Whoever `says` something about it does so over the radio: `lost` has what they say the first time, one after the other, `again` what they say from then on, and `found` what they say to whoever gets there at last. `aboard` is for the case that they are sitting in the boat themselves. `goal` stands on the note at home afterwards, so nobody has to remember what was missing.

## Something to sit on

A thing that stands on an island or in a room may have `seats`, up to eight of them. `at` is the middle of what one sits on, and `turn` is where one looks from there. The rest is up to the game: one walks there, sits down and looks around, and out of doors one can stay until the evening or the night.

A seat with `swings` hangs from a `joint`, and in there is everything that moves along, such as the board and the ropes. `far` says how many degrees it gets to the front, and as many to the back. One gets there by pushing whenever it goes the other way, and the longer the ropes are, the longer that takes. If the thing has a joint for a `bell` as well, one can ring it with the feet by getting all the way up to the front. Then `cheers.swing` in `islands/<name>.json` is what the host says to that.

```json
"seats": [{ "at": [0, 0.55, 0], "swings": { "joint": "seat", "far": 40, "bell": "bell" } }]
```

A joint for a seat hangs straight, and its ropes are at least 80 cm long. The check sits down on every seat and swings on every swing, as far as that goes, with everything standing around it that ever will.

### A podium

On a seat with `"podium": true` nobody sits down. One leaps up there, stands, and is celebrated with a fanfare for it, and may cheer along for as long as one likes. Whether somebody has won anything is nobody's business. `at` is where the feet are, and there has to be room for them both, and for raised arms above the head.

```json
"seats": [{ "at": [-0.88, 0.46, 0], "podium": true }, { "at": [0, 0.68, 0], "podium": true }]
```

## Something to leap over and to run through

**A hurdle** stands across the way: `"hurdle": { "wide": 1.4, "high": 0.34 }` says how far it is from one post to the other, and how high the bar is at its upper edge. It stands crosswise in its drawing, so one leaps over it along z. Whoever runs across it leaps by themselves, without a key and without stopping, and the game counts the leaps in a row. Nobody has to: one can walk around it, and whoever points at a place right in front of it stops there. Residents who run leap as well, and those who stroll go around it.

**A ribbon** waits for the first one who comes along: `"tape": { "wide": 1.9, "high": 0.88 }`. It has two halves, each of them a joint with a move that says `part`, and that turns as far as the half falls down. It tears when somebody goes through it, in either direction, and whoever is around hears that. A moment after the last one has left it hangs there again, because everybody wants to be first.

```json
"moves": [{ "joint": "left", "does": "part", "turn": [0, -24, -78] }, { "joint": "right", "does": "part", "turn": [0, 24, 78] }]
```

The host of an island who has legs and lives there comes to look, unless they are asleep: whenever somebody climbs the podium, has leapt three times in a row, or tears a ribbon. What they say to that is up to the content, see [what the host cheers about](CONTENT.md#what-the-host-cheers-about).

The posts of both stand at the ends of `wide`. They may be `solid`, but no thicker than 18 cm, and what is between them is not. The check runs through every ribbon and leaps over every hurdle in both directions, at every place, with everything standing around that ever will. The ground has to be even where one comes down, and nobody has to stand there for something else.

## A hole to look into

Whoever looks into a hole sees a short play that nobody else gets to see. On the Baumhausinsel there are eight of them, up along the stairs, with a name above each. The stump on the sample island has one, and there is moss in it.

**The thing** has a `hole`: where it is and how large, and where the game writes who lives there (`name`). **The island** says under `peeps` where that thing is and what there is to be seen in it. A hole may be in a wall or in a trunk, so its place is x, metres above the water, and z. One stands 62 cm in front of it, and its middle is between 0.7 and 1.3 metres above the ground there. `eyes` look out of the dark until somebody comes close.

`scenes` are tried one after the other, and the first one whose `when` is the case is on: a time of day, certain days of every round of so many (`days`), or that one has looked into all other holes there (`seen`). The last one has no `when`, so there is always something to be seen. With `own` the name at the hole is that of whoever looks at it.

It is dark in there. One hears something, and the game tells what (`dark`). To see anything, somebody has to hold a light up to the hole, and that is any good that one can light (`"use": "shine"`), one's own or that of a friend who stands there as well. So a pack with a hole should have a light to offer, too.

**The play** is `art/scenes/<name>.json`. The middle of the hole is the middle of everything, and its radius is 1, however small the hole is. One sees 2.4 to both sides, 2 up, 1.7 down and 5 to the back, and all of that has a z below zero, because one looks in from the front. Somebody may lean out of the hole, by 1 at the most.

- **`set`** is what stands there. Its `walls` are all around it, and the light falls right through them.
- **`cast`** has everybody who has a part, with a drawing, a place, a `size`, and a `voice` if they speak. `"you": true` is whoever looks in, much smaller. Everybody finds themselves in there.
- **`beats`** are what happens. In each of them somebody may say a `line`, or the game tells it if nobody does (`by`). Then the play waits until one wants to go on, so nobody can miss anything, however slowly they read.
- **`does`** says what becomes of somebody in a beat, or of one `joint` of theirs. `keys` move them, turn them or change their size between two seconds, always counted from how they were drawn. `how` they get there is gently (`soft`), evenly (`even`), faster and faster (`fall`) or a little too far and back again (`pop`), and `over` makes a bow of the way. With `every` it goes on again and again, until somebody has read what is said meanwhile. Somebody can also feel something, look somewhere, fall asleep or light their lamps.
- **`sounds`** come from a list that the game knows. If somebody sings, `tune` has the notes.

```json
{
  "line": "grows",
  "by": "moss",
  "does": [{ "who": "moss", "keys": [{ "when": [0.6, 2.6], "size": 1.05 }], "t": 2.6, "feels": "happy" }],
  "sounds": [{ "t": 0.6, "make": "creak" }]
}
```

Somebody can have a round of `days` as well, with a place for each of them. So a snail may take 25 days to move in. What is said in there stands [with the island](CONTENT.md#the-holes-of-an-island).

## Somebody wild

The animals of [the gallery](RULES.md#the-gallery) turn up on islands of packs as well, and a pack may bring its own. On the Baumhausinsel there are fourteen of them. The sample island has a chiffchaff, which knows two notes.

**Who turns up when, where and why** stands in `gallery.json`, in the shape that [the content](CONTENT.md#the-gallery) has for it. An island says in its `haunts` how many of them may be in one kind of place at a time. The bay's own kinds are open to a pack too: whoever writes `"meadow": 2` gets bumblebees without drawing any.

**`art/haunts/<name>.json`** is for a kind of place that a pack adds. `thing` is what stands there, such as a twig or a flap in the bark, and `at` is the point on it where somebody sits, comes out or has their hole. `wash` are the two colours behind the portraits of everybody who lives there. If one gets to know somebody there by knocking, the thing has a lid: a joint with the move `part`, which opens when it is their turn.

**The places** stand with the island, under `haunts`: `at` in metres, with the height above the water in the middle, `turn`, and where one has to `stand` to meet somebody there. It may be on a trunk, on a roof or under a deck. For the kinds of the bay a place on the ground is enough.

```json
"haunts": { "sample.perch": [{ "at": [9.4, 0.46, -1.9], "turn": -30, "stand": [8.9, -1] }] }
```

**`art/creatures/<name>.json`** is what somebody looks like, standing on the ground and looking to the front. All of them are between 12 and 65 cm long, because sooner or later they sit on somebody's hand. `goes` says how they come and go: whoever can `fly` has wings with the move `flap`, and all others `hop` or `walk`. Whoever sings opens their mouth for it (`speak`).

**The portrait** is painted by the game, from the drawing. `pose` is the side it shows: how many degrees from the front, from above, and tilted. Finished portraits of whoever belongs to the island hang there and not in the bay, so `portraits` has a place for each. It is a sheet of 56 by 67 cm with its frame, and `lean` tips it back by some degrees where a trunk is not upright. A portrait needs something behind it, and one has to be able to stand in front of it.

```json
"portraits": { "sample.chiffchaff": { "at": [7.691, 1.64, -4.165], "turn": -15 } }
```

## Something has gone

On the Baumhausinsel something small goes missing every day, and somebody in one of the holes has it. Whoever wants to know who it was reads three traces, compares them with four pictures on a board, and asks at the hole of the one they all fit. [The rules](CONTENT.md#the-cases-of-an-island) make up the case, and `cases` in the art of the island says what one sees of it:

- **`signs`** are three things with the numbers 1, 2 and 3. One of them stands beside each trace.
- **`traces`** has a thing for everything that a suspect may be like: a footprint, a hole in a scarf, a bucket on top of a lamp. It lies around its middle and may reach half a metre in every direction.
- **`spots`** are where one may lie (`at`, `turn`). Whoever reads it kneels in front of it or beside it, and its sign is on the left.
- **`gone`** has a picture of everything that may go. It hangs on the board, somebody in a hole brings it out, and in the end one holds it up. So it is drawn like a good, and is no larger than one.
- **`board`** is where one stands to read it, with a `sheet` for what has gone and four `pictures` for those who may have it. The game draws all five of them, crosses out whoever one has ruled out, and puts a stamp on it in the end.

**In the hole** the play of the day waits, and another one is on: `asked`, in the same scene. `yes` are the beats if they have it, `no` if they have not. `gone` is the place where it comes to light. Nobody sees it before a beat of `yes` makes it as large as it was drawn, and `on` is for somebody who has it with them, wherever they are that day.

```json
"asked": {
  "gone": { "at": [1.1, -0.9, -1.6], "size": 0.6 },
  "yes": [
    { "line": "asks" },
    { "line": "yes", "by": "moss", "does": [{ "who": "gone", "keys": [{ "when": [0, 1], "size": 1, "how": "pop" }] }] },
    { "line": "why", "by": "moss" },
    { "line": "sorry", "by": "moss" }
  ],
  "no": [{ "line": "asks" }, { "line": "no", "by": "moss" }, { "line": "heard", "by": "moss" }]
}
```

These lines are always the same ones, because the rules pick what is said: how one asks (`asks`), that they had it (`yes`), what they needed that very thing for (`why`), what one gets for it (`sorry`), that they had not (`no`), and what else they have noticed (`heard`). Every scene that a suspect's hole may show needs an `asked`. Whoever is out at that time of the day comes home for a moment.

## A room

An island may have up to four rooms that one enters and that exist only there. `islands/<name>.json` says under `rooms` what there is to see and what is said about it, `art/rooms/<name>.json` what it looks like. A room has a frame of its own, x to the right for whoever stands outside in front of its door, z towards them. It may be much larger inside than what it is in.

- **`entry`** is the way in. One is asked at the bell whether one wants to, and led along the `way`: up to the door, over the threshold, into the dark. Whoever walks against the threshold goes in as well. `mouth` names somebody on the island whose mouth the door is.
- **`ground`** has a kind. So far there is one, a hall cut out of ice: its floor, how its walls lean, `decks` one can stand on and `ramps` or stairs that lead there.
- **`light`** has a tone for the day, the evening and the night, because one sees through the windows what time it is. `around` is the colour of the emptiness past the walls. The camera stays inside as far as it can, but whoever stands at the side still sees some of it, so a dark colour suits it best.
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

A bubble may have a `cue` for the picture. On the island and in its quests those are `letter`, `bell`, `drip` and `gift`, in a room `dark`, `drip` and `gift`, and in a `hello` of somebody who comes to stay `arrive` and `wave`. With `arrive` they come, and before that nobody sees them. With `wave` the camera stays with them while somebody else speaks, and they wave.

Their arrival leaves a trace on the island under their id, as a quest does. So every talk can have another answer once they live there, and so can what one sees [through a window](#a-room).

The knot on the sample island is a small one who does all of that.

## Somebody who is not always there

Not everybody has a house. The Night sleeps in a hollow on the Nachtinsel by day, and in the evening she is needed everywhere else. In the morning she lies there again.

**The content** says in `homes/<name>.json` when they are `there`: at one or two times of the day. They have no house, and nobody asks what they do otherwise. `parting` is a talk for whoever is there for the first time when they leave. It has two cues of its own: with `yawn` they open their eyes, and with `leave` they go. After that `goes` has a word for every other evening, and they say it in passing.

**Things** can come and go as well. Whatever stands on the island may have `when` it is there, and `dozes` if it keeps its eyes shut for as long, which takes eyelids. Joints that do `leave` go as far as their move says, more and more quickly, and turn to air on the way. What glows is seen longest, so of a night with stars in her fur the stars are left over. Something without such a joint is simply gone.

**The art of the island** has under `people` what one can do with them:

- `dozes`: they keep their eyes shut, and open one of them for whoever talks to them.
- `hush`: within so many metres everybody whispers, whoever lives there and whoever has only come along.
- `touches`: what one can do besides talking and giving, by its name in the content, which has the word for it and up to six `lines`. The game knows what comes of it: whoever is stroked does `purr`, and whoever is tickled has to `sneeze`, which takes a joint that does it and blows whoever has asked for it a few steps back. If one has to stand somewhere else for it than for talking, `place` says where.
- `parting`: what one sees while they say goodbye (`view`), what one looks after when they are gone (`sky`, which may look up), and where everybody else stands who has something to say to that (`comes`).

```json
"touches": { "tickle": { "does": "sneeze", "place": { "at": [-1.5, -8.9], "reach": 1.3, "body": { "at": [-1.4, -9.5], "r": 0.4, "tall": 0.6, "above": 1.4 } } } }
```

## A morning to pull up

Where it is [always dark](#a-night-of-its-own) nobody has ever had breakfast. So one may pull up a morning there: a sun, a rooster, or whatever else the pack thinks of. The game knows how one pulls at a rope, with the mouse, with a finger or with the keys, and how it gets light with every bit of it. When it is up, everybody comes to the table. After a while it goes down again by itself.

- **`dawn`** in `islands/<name>.json` says after which list it can be done (`after`) and which trace the first one leaves (`leaves`), so that all talks can know about it. `pulls`, `up` and `down` name who counts along, who has something to say once it is up, and who does once it is over.
- **What they say** stands in the texts under `dawn`: four times something while one pulls, and up to eight sentences each for `up` and `down`, by turns. The first `down` belongs to the first morning. `name` is what one does there, and `wait` is why it cannot be done in the evening, when it would only be in the way of the real one.
- **The first morning** has a talk of its own, `dawn`. There somebody can fall asleep (`"cue": "nod"`) and open one eye again (`peek`).
- **`dawn`** in the art of the island says where one stands for it, where one gets hold of the rope (`grip`), what one sees while one pulls (`view`), of the first morning as a whole (`up`) and of whoever speaks (`close`), and who sits down where (`comes`). `sits` is where one has breakfast oneself, on the free seat nearest to it.
- **What goes up** has come with that list, and has a joint that does `rise`. It goes as far as somebody pulls, and comes down when they let go.

It costs nothing, takes no time and gives nothing, so nobody has to do it on any day. Whoever plays together sees it together.

## Somebody with arms and legs

Whoever has arms and legs is drawn once: as they stand there, with their arms down. Everything else is up to the game. They walk, wave, blink, talk, sit down, sleep in their bed, hop when a law says so, and wear whatever it wants on their head. So a pack never says how somebody moves, and everybody does it alike. Everything is counted from the ground between their feet, and "right" is the right side of the picture.

```json
{
  "body": {
    "legs": {
      "hinge": [0.1, 0.37, 0],
      "parts": [
        { "shape": "ball", "r": [0.08, 0.06, 0.12], "tone": "maple", "at": [0.1, 0.06, 0.04] },
        { "shape": "limb", "a": [0.1, 0.1, 0], "b": [0.1, 0.37, 0], "r": 0.06, "tone": "maple" }
      ]
    },
    "trunk": {
      "hinge": [0, 0.37, 0],
      "parts": [{ "shape": "ball", "r": [0.17, 0.24, 0.13], "tone": "maple", "at": [0, 0.58, 0] }]
    },
    "arms": {
      "hinge": [0.16, 0.72, 0],
      "parts": [{ "shape": "limb", "a": [0.17, 0.72, 0], "b": [0.25, 0.4, 0], "r": 0.04, "tone": "maple" }]
    },
    "head": {
      "hinge": [0, 0.82, 0],
      "skull": [{ "shape": "ball", "r": [0.25, 0.27, 0.23], "tone": "maple", "at": [0, 1.08, 0] }],
      "face": {
        "ink": "#5A3420",
        "eyes": { "at": [0.09, 1.09], "size": [0.047, 0.06], "iris": "#3F7FB5" },
        "mouth": { "at": 0.97, "wide": 0.05 }
      }
    }
  },
  "sign": [{ "oval": [0, 0, 0.2, 0.22], "fill": "#E2B27A" }]
}
```

- **`hinge`** is where something turns: at the hips, at the shoulders, at the neck.
- **`legs`** and **`arms`** are drawn on the right side only, and the other ones are their mirror image. What just one of them has goes into `left` or `right`: a glove, a tag, letters.
- **`skull`** is what the face lies on. It is one round thing, or several that look like one. Hair, ears, a nose and a hat go into the `parts` of the head.
- **`face`** is painted by the game, because that is where one reads whether somebody is happy, amazed, thoughtful, caring or asleep. The pack says where the eyes are, their shape (`round`, `cat`, `almond`, `button`, `sleepy`) and their colour, and whether there are brows, a mouth, teeth, cheeks, and `marks` that never move, such as a stripe. Whoever has a beak leaves out the mouth and has a joint that does `speak`.
- **`moves`** is for what else they have: a tail that does `wag`, ears that `flick` now and then, something that swings along with every `step`.

They live in a house of their own. `homes/<name>.json` has the house and [says when they do what](CONTENT.md), and `homes` in `art/islands/<name>.json` where it stands, the tone of the pennant beside its door, and where they go for each of their `habits`. If a place has a `seat`, they sit down there: `at` is the middle of what they sit on, `seat` how high that is, and `turn` where they look. They stop in front of it, turn around and sit down, so there has to be room in front of it. At a table there is none. Then `from` says where they stop instead, at the end of the bench, no farther than 1.2 m away.

With `sails` in their `cast/` file they can be asked along in a boat and [look around](CONTENT.md#whoever-comes-along) wherever it lands, on the islands of the game as well. `visits` beside the body says how fast they walk there (`pace`, in metres per second) and what they do again and again (`acts`). Whoever has no legs stays at home.

A house may also wait for somebody who has lived elsewhere so far and [comes home](CONTENT.md#whoever-comes-home) in a quest. Then `homes` has a place for it as well, because it stands there from the start. This way Flora gets from her tent in the bay to the Baumhausinsel. A pack that comes later can only do that with its own people.

Frau Muster on the sample island does all of that. She was made to be drawn from.

## A story on another island

A quest may happen on an island that ships with the game or that another pack has brought. Then a pack needs neither an island nor a sea chart. In `packages/packs/story` the wind office writes to Norwegen, needs three stones and leaves a cairn there.

- **What it leaves** stands in `art/quests/<name>.json`, under `leaves`, and what lies there before that under `until`. It is a thing out of the same pack, in its own tones. Nobody has kept a place free for it. So the check puts it on the finished island, next to everything that was ever delivered there and to whatever other packs have left. It has to stand on level ground, touch nothing, keep off the plots and off every metre where somebody may have put something up, and be in nobody's way. So whoever draws an island keeps a few metres free for this: `#` in its map, and nothing there. It may have 5,000 triangles, and all stories together may leave 20,000 on one island. They come on top of what the island has itself, because whoever drew it did not know about them.
- **Who speaks:** whoever is on that island, and everybody else from far away. Those are heard out of the mailbox, as if they had written.
- **Where one hears it:** the first talk is the letter. It is read at the mailbox if one sees that one from the front (it has a `view`), and at the bell otherwise. After that the story goes on at the bell, or at the mailbox if it says `"at": "mail"`. At the bell there is the host of the island and nobody else who has legs. They can only come to the mailbox, and only if the island says where they stop there (`comes`).

Several stories can go on side by side on one island. The one that can go on right now has its turn first.

So far a story goes on where it has begun, and nobody of a pack is at home on an island that is not in it. `check-pack` knows the packs that ship with the game. A server knows all the others it has as well, so there a story may stay outside because its place is taken.

## A slide

A slide leads down across an island, and one rides on it: with the keys, with the mouse or with a finger. The game knows how that goes, how one is thrown about in a bend and how the time is taken. The pack brings the way. There are two kinds of it:

- A `gutter` is something one sits in. `path` is the middle of its floor, place by place. The rest is how wide it is, how high its rims are, where posts carry it, where it is blank (`gloss`), and where the rims stop so that others can walk across (`open`).
- On a `rope` one hangs and swings. `path` has the places where something holds it. One begins at the first of them and gets off at the last, and at each of those in between stands a `gate`. The rope turns there, and that throws one to the outside for a moment. `ties` is where the rope is tied, `hang` how far below it one sits, and in the `gusts` the wind blows the way one goes.

What both of them have:

- `art/slides/<name>.json` says how many metres before the end the time is taken (`line`), what one sits on (`seat`), where one asks for it, outdoors or in a room (`start`), where one stands afterwards (`off`), and where the best times are written (`board`). A host with legs `comes` along: to the start, and to the end, where they are before anybody else.
- `bells` hang at so many metres along the way and on one `side`, from -1 on the left to 1 on the right. In a gutter one has to ride against them. On a rope one reaches out for them, so they count from 80 cm before them to as far out as one gets. A bell belongs well behind a gate, where one hangs quietly again, and never where the wind blows on the other side.
- `islands/<name>.json` says under `slides` what counts: the stars, how fast nobody can be (`least`), the times of those who live there, and what is said at the top and at the bottom.

`packages/packs/src/ride.ts` counts out the ride, for the page as well as for the check. So before anybody else does, the check has been down there four times: with its hands off, for the bells, for the bells again as somebody who does not know the way and sees each of them only 0.7 seconds before it, and for the time. `npm run check-pack` prints how long that took, which helps with `least` and with the times on the board.

## A law for every day

An island may have laws, at least four of them, and one holds at a time. Whoever is there votes on the next one. The game counts the votes, has the host read out what holds now, and knows everything a law can do. The pack says which of it a law does. One that only stands on paper is a good law as well.

- `islands/<name>.json` names the `laws`: what they say, and what they do to the goods. `adds` puts something on top of every trade, `goes` lets everybody trade more often, `doubles` names a source that gives twice as much. A line after every sentence, `ends`, belongs here too.
- `art/islands/<name>.json` says under `laws` what one sees and hears of them: what `stands` around on that day, a `curio` among it that has something to say, what everybody `wears`, how everybody `walks`, their `size`, whether everybody `whispers`, whether the `snow` falls up, which `hour` it looks like all day, and which two colours it `swaps`.
- The place `law` has a sheet on which the game writes what holds today. `votes` is where one votes, outdoors or in a room, with a sheet for each of the two laws and a slot for the slip of paper.

What everybody wears is drawn for a head that is a metre wide, and the game fits it to every head there is. It counts from the top of the head, or from the upper edge of the mouth. Whoever is drawn by a pack says under `wears` where on them that is.

A law holds on its island and in its rooms, for guests as well, and never at sea.

## Two ways into a world

**A pack ships with the game** if it lies in `packs/` in this repository. So far those are Norwegen, the Baumhausinsel and the Nachtinsel. Every world has them, and they and the game change together, in the same commit. So the game may rely on them. What `join(game, shipped)` makes of them is the game from then on, and every other pack is checked against that. Such a pack has no price.

**A pack comes later** if a world gets it by itself, together with its sea chart, and keeps it for good. A world remembers these packs in the order in which they came, and `join` takes them in that order. The game never needs anything out of one of them, because not every world has it. What a world does not have does not exist in it: no page in the cookbook, no name on the chart. A pack without a chart, such as one that has only a story, is a present: every world on the server gets it. How a pack gets there stands in [running a Wimpelbucht at home](OPERATIONS.md#7-islands-that-come-later).

Either way a pack only adds. A dish of a pack has to ask for something of its own, so every pot that worked before still gives the same dish. The chart grows by whole squares where an island needs room, and nothing on it moves.

## What is checked

A pack with a problem is not delivered. `open` looks at each file, `check` at how all of it fits together:

- Everything has a name with the pack in front, and refers to something that is there.
- Texts are nothing but text. Markup is refused, and so are straight quotation marks, which could end an attribute of a page. Who quotes somebody takes „those of print“.
- The game with the pack passes the check of the content: every good can be had, every quest can be finished, every line is said.
- Every good, crop, workshop, piece, island and quest has its picture, and there is no picture of anything else.
- Nothing in a drawing is there for nothing, see [what things look like](#what-things-look-like).
- Nothing is too heavy. Triangles are counted from the numbers, without building anything. One good may have 12,000, something for out of doors as many, a field 75,000, a thing 60,000 and an island 250,000. What lies around because of [a case](#something-has-gone) comes on top of that, with 8,000 for the three signs and the three heaviest traces.
- Something for out of doors [keeps to its metres](#something-for-out-of-doors), and its rules and its drawing agree on what it can do.
- Something for the bow [has room there](#something-for-the-bow) on every boat, and the shop says what it is good for. What an island asks for can be bought, and whoever misses it is told so. It may have 6,000 triangles.
- Nothing hangs in the air, not even by a hand's breadth. A thing stands on the ground, or it touches another thing, a wall, a trunk or a house, and each of its parts touches the rest of it. A gap of 3 cm is all right. Every shape is measured where the game puts its corners. What seems to lie on a rock from the front has to lie there from the side as well. Whatever comes later may rest on what is there for certain by then: on all that has always been there, on what earlier lists have brought, and on the order that it waits for with `on`. What one takes into one's hand, puts on or rides hangs together as a whole. A plant stands in the earth of its row and looks out of it. The message says where the loose part is, in the numbers of the drawing.
- On an island one gets to every place on foot, starting at the jetty, with everything standing there that ever will. The same goes for a room, from its door.
- No ground lies below the water, and no hill is too steep to walk on.
- An island that is always dark is so far beyond its shore as well. The moon in it leaves in the evening.
- The map of an island has room only where there is some: not beyond the rim, on a slope or a plot, where something stands or will stand one day, or where something is found. With something on every metre of it one still gets everywhere. If that is not so, the check prints the rows with which it would be.
- One can do with a good in the hand what it says, the way it is held.
- Every `cue` is one that the game knows there.
- Whoever is not always there says goodbye, has something that leaves, and there is a picture of it. What keeps its eyes shut has lids, and opens them one day. What one can do with somebody has a name, words, and a joint that does it.
- A morning can be pulled up: something goes up that has come with the list it waits for, there is a night around it, and whoever speaks is there. Whoever falls asleep over it sits, and whoever opens one eye has been asleep.
- No source, no habit and no word waits for a kind of weather that never comes to that island.
- Whoever lives there and has something to tell has one place where one can talk to them, and a picture for the map. Whoever comes to stay is on no picture of the island before that. What the map shows of somebody, or of something that has been brought, is there.
- Somebody with arms and legs has a house on one of the islands. They stand on the ground, are between 0.7 and 1.9 metres tall and no wider than 1.6, their limbs hang where they turn, and their face lies on their head. One gets to every place where they do something, and nobody sits down where there is nothing to sit on. One of them may have 60,000 triangles, and all of them on an island 150,000.
- Whoever comes along in a boat has legs, and there is a place for every stop of an island. One gets to all of them on foot.
- What a story leaves on an island of another pack stands on level ground there, neither in the air nor in the water. It touches nothing, not even what has yet to be delivered, and one gets everywhere all the same.
- An island with laws has a bell where they are read out, a sheet that says which one holds, and one place to vote. One gets everywhere whichever law holds, and even with everybody wearing something at once it is not too heavy.
- One gets to every seat, there is something to sit or to stand on, and nothing is in the way of whoever sits, swings or cheers there.
- One gets over every hurdle and through every ribbon in both directions, and comes down on even ground. A hurdle has a bar and a ribbon has two halves that fall apart, right where they say.
- One can stand in front of every hole and look into it. Whoever speaks in a scene has a voice and is to be seen, nobody is sent somewhere for nothing, and every line that is written for it is said. A scene may have 40,000 triangles, with everybody who has a part in it.
- One gets close to everybody who turns up, and there is something to sit on, with room above it. Whoever flies has wings that beat, whoever sings has a mouth, and whoever knocks has a lid. Everybody a pack brings has one place for their portrait, with something behind it and ground in front of it, and none of them covers another. A creature may have 6,000 triangles.
- There is a trace for everything a suspect may be like, and room for it and its sign on every spot: the ground is even there, though it may slope, nothing else stands there, nobody has to stand there for something else, and nobody wild turns up within 1.4 m of it. One gets to all of them, and to the board. Every suspect can be asked at any time, shows what they have, and says each line that belongs to it once.
- A slide has no bend that is too sharp, nobody gets stuck on it, all of its bells can be rung on one ride, even on the first one, and every time on its board can be beaten. It leads across no plot, and no boat runs into it.
- A newer version has everything the older one had (`lost`), its islands lie where they were, and its slides lead where they did, because the times on their boards stay.

Whoever is still drawing can ask about one drawing alone with `checkDrawing`, and about somebody with arms and legs with `checkBody`.

## What format 1 will promise

Format 1 begins with the first pack that comes to a world by itself. As long as every pack ships with the game, the format changes together with them. From format 1 on every game has to read it, for good. So:

- A name in the format never changes its meaning and never goes away. A number that may be left out keeps its default.
- What a drawing means is fixed: outline, tones and place. How many triangles the game spends on it is not, and neither is how it walks with somebody's legs.
- New shapes, moves, roles and fields make the number one higher. A game that does not know a number says that it needs an update and leaves the pack alone.
- A pack that is there never loses anything. Its island stays where it is.
