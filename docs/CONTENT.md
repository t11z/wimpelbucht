# The content

Goods, islands, characters, quests and stories are JSON files in `content/`. Norwegen has a folder of its own in the same shape, together with what it looks like: it is a [content pack](PACKS.md). All of them are data and can never run anything. `packages/rules/src/schemas.ts` says what each file looks like, with a comment for every field that needs one.

**The formats are provisional.** Quests carry `"format": 0`. As long as it reads 0, it may change without notice.

| File | What is in it |
| --- | --- |
| `goods.json`, `crops.json`, `crafts.json` | what there is, what grows, what a workshop makes |
| `garden.json`, `flowers.json` | beds, plants, colours and what comes of two of them; every flower as a good of its own |
| `kitchen.json` | what can go into a pot, every dish with its name, its three slots, its stars, a hint and a note |
| `feasts.json` | one feast in every season: who calls for it, what it takes, what is left of it |
| `gallery.json` | who lives in the wild, where, when and in which weather, and what they bring along |
| `building.json` | the price of every part of a house, and of a room by its storey |
| `outdoors.json` | what can be put up out of doors, what it costs and how many metres it takes |
| `houses.json` | houses to copy, as short texts |
| `islands/*.json` | what lies around, who trades, the delivery lists, a map of the ground |
| `cast/*.json` | voices, wishes for a house, morning gifts |
| `homes/*.json` | how somebody lives, their habits, what they talk about, which presents they love, what they wish for near their door, what one sees in their furniture, the book they have written |
| `quests/*.json` | steps, what they need, all talks |
| `chats/*.json` | what a passenger tells on a voyage |
| `calendar.json` | the length of a season, the hours of the day, how long things take, the shares of the weather |
| `sea.json`, `shop.json`, `start.json` | the edges of the chart, finds and encounters, wares, the first day |

The number of `spots` of a source and the goes `perDay` of a workshop or a trade are meant for one player. The rules multiply them by the number of those who play that day.

A source or a trade can name its `seasons`, and a source the weather that gives `more`. An island with a `climate` has the same season all year round.

## The name of a good

`one` and `many` stand behind a number: "3 Bretter", "1 Bündel Schilf". `from` says where to look for it and makes a sentence behind the name: "Schilf wächst im Watt". What is counted in bundles, buckets or jars has a `name` of its own for that sentence. Flowers are spoken of one by one: "Eine blaue Tulpe war weiß und hat Schmelzwasser getrunken."

## Habits

A habit is what somebody does out of doors. `when` lists its times of day: `day`, `evening` or `night`. With `seasons` or `weathers` it only happens in those, and a habit that waits for a kind of weather goes before all others once it comes. A picture of the game decides what a habit looks like; one it does not know is a stroll.

```json
"habits": [
  { "id": "walk", "when": ["day"] },
  { "id": "swim", "when": ["day"], "seasons": ["summer"] },
  { "id": "rain", "when": ["day", "evening"], "weathers": ["rain"] },
  { "id": "fire", "when": ["evening"] }
]
```

The note on the door while they are at it stands under `texts.de.habits` with the id of the habit. Without one the note `out` is used.

## The map of an island

An island where something can be put up out of doors has a `map`. Every letter in it is one metre of ground, every row runs from west to east, and the first letter lies at `x`, `z`.

| Letter | What it means |
| --- | --- |
| `.` | meadow |
| `~` | sand |
| `+` | a way: it can be paved, and nothing may stand on it |
| `^` | somebody's lot: a meadow until there is a house on it |
| `#` | nothing: water, a slope, a plot, a garden, a house |

`lots` names the middle of every lot, up to four of them, in the order in which they are given to the players. `garden` is the bed that comes with each lot: how far its middle lies from the middle of the lot, and how wide and deep it is. The ground of a garden is drawn as a meadow, because as long as nobody lives there it is one. `doors` says where the residents come out, because what they wish for has to stand near it.

## The rooms of an island

Under `rooms` an island names what one can enter there: what it is called, what stands on its door, and what there is to say in it. What the room looks like comes with the [pack](PACKS.md#a-room).

- `hello` is a talk for the first visit. After that nobody is stopped at the door.
- `sights` is what one sees through its windows, one after the other. A sight can wait for an order, `"after": { "list": "roof", "order": "lamp" }`, or for somebody who [comes to stay](#whoever-comes-to-stay): `"after": { "who": "aunt" }`. Whoever is looked at waves back.
- `curios` have up to eight lines each. Whoever touches the same thing again hears the next one.
- `museum` names somebody. Everything they have ever been given stands there, each with a card.

## The slides of an island

`slides` names what one can go down on. `least` is a number of seconds that nobody can beat, so the server knows whom not to believe. `times` belong to those who live there and stand on the board from the start. What is said at the top goes by turns, and only the first line is for whoever has never been down. What is said at the bottom depends on the ride: the first one of all, a record of the whole household, all bells, a best time of one's own, or none of it.

## The laws of an island

`laws` are at least four. The first one holds when somebody comes there for the first time, and every other one has to be voted for. A law has a `title`, and a `text` that the host reads out. It may do something to the goods: `adds`, `goes` and `doubles`. What it does to the people is a matter of [what it looks like](PACKS.md#a-law-for-every-day).

What is said about laws as such stands once, under `laws` in the texts of the island: `first` for whoever hears of them for the first time, `won` and `tied` for the morning after a vote, `next` on the board, `thanks` at the ballot box. The game fills in `{law}`, `{one}`, `{other}`, `{for}` and `{against}`.

## Whoever comes to stay

Most people live somewhere from the start (`lives`), and some are looking for a house in the bay (`moves`). A few come to stay on an island as soon as there is room for them:

```json
"stays": { "island": "norway", "list": "annex", "after": "aunt" }
```

`list` is what has to be brought there first, down to the last thing on it. `after` is a quest that has to be finished on that island, so nobody moves in where they have never been. The next morning they are there for good. `came` in their texts is what the morning says to that, and `hello` in their home is what is said on their arrival.

`calls` is for names that change in a sentence: „die Tante“ is there, and something is for „der Tante“. Without it the name stays as it is, like „Norwegen“.

From then on their id is a note that everybody knows. Any talk can ask for it under `noted`, like for whatever a quest leaves behind: Norwegen speaks differently of a state visit once the visitor lives round the corner.

## Dishes

A dish has three slots, and each of them takes one good, any good of a `kind` (`fruit` or `vegetable`), or `any`.

```json
{ "id": "curry", "of": ["coconut", "vegetable", "vegetable"], "stars": 2 }
```

The order in the file counts: the first dish that three things fit into is cooked. Precise recipes stand above loose ones, and the last one takes three of `any`, so that every pot becomes something.

## Feasts

A feast belongs to a season, and no season has two. The `host` hangs up the note on the black board and has a word to say when it begins and when it is over. `takes` lists what counts for an order: goods, a flower in any colour by the name of its plant, or `dish` for whatever comes out of a pot.

```json
{ "id": "ribbons", "takes": ["tulip"], "count": 6 }
```

`gift` is what everybody takes home. If something of that name is among the things to put up out of doors, it can stand near the house from then on.

## Talks

A talk is a set of bubbles. It starts at `begin`. A bubble goes on to the next one, asks with two or three answers, or ends the talk. It can leave a note that a later talk picks up.

```json
{
  "begin": { "who": "norway", "ask": ["yes", "no"] },
  "yes": { "who": "norway", "mood": "happy", "note": "kind" },
  "no": { "who": "norway", "stop": true }
}
```

The lines stand apart from it, by language: `"begin"`, and its answers `"begin.1"` and `"begin.2"`. A bubble has at most 110 letters, an answer at most 48. Whatever somebody reads is plain text: `<`, `>` and `&` are refused everywhere, so that no pack can bring anything into the page but words.

## What is refused

The game does not start with content that does not fit together. Besides the shape of each file it checks that

- every name leads somewhere and every line is said by somebody,
- no talk runs in circles, stops halfway or has a bubble nobody can reach,
- every good that is asked for can be had, and nothing waits for a season that never comes to its island,
- everybody who is looking for a home likes at least one of the houses to copy,
- every island where a pennant brings a plot has a list or a quest that earns one,
- a room says something about all there is to see in it and about nothing else, and what a sight waits for can be brought,
- a slide has somebody who talks about it, and nobody has been down there faster than one can be,
- an island with laws has somebody who reads them out and says which one holds, and every trade and every source a law is about is there,
- every island has enough sea around it, up to the next one and up to the edge of the chart,
- everybody who can be painted turns up somewhere, sooner or later,
- every dish can be cooked and none is hidden behind one above it, and three of whatever can go into a pot make something,
- every colour can be grown, and every flower is there in every colour,
- no season has two feasts, whoever calls for one lives in the bay, and all that is asked for it is known,
- nobody describes a wardrobe that does not stand in their house, and whoever has written a book has a house where one can find it,
- whoever lives somewhere can be visited: a house that stands, a shelf in it, something to tell indoors and out of doors, and a word about every present they love,
- whoever comes to stay has no home yet, waits for a list and a quest that are there, and the morning has something to say about it,
- every row of a map is as long as the others, and near the door of everybody who wishes for something there is room for it,
- a drawing in the shop shows something that can be put up, and what is not meant to last costs nothing,
- whoever has a house has a habit for any day, whatever the season and the weather, and whoever is up at night has one for the night.

## How lines are written

Nobody makes fun of a body, and nobody assumes what the player looks like. Quests are optional, so no line may sound as if something had been missed. German comes first; another language is added once it is complete.

## Whose it is

The formats are free under the MIT License like the rest of the code. What stands in `content/` is not: the figures, dialogues and stories come under [terms of their own](../content/LICENSE.md). You may let the figures appear in a content pack of your own as long as nobody has to pay for it and it says that it is not official. Whatever you invent for it is yours.
