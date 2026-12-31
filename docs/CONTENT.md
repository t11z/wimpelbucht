# The content

Goods, islands, characters, quests and stories are JSON files in `content/`. Norwegen has a folder of its own in the same shape, together with what it looks like: it is a [content pack](PACKS.md). All of them are data and can never run anything. `packages/rules/src/schemas.ts` says what each file looks like, with a comment for every field that needs one.

**The formats are provisional.** Quests carry `"format": 0`. As long as it reads 0, it may change without notice.

| File | What is in it |
| --- | --- |
| `goods.json`, `crops.json`, `crafts.json` | what there is, what grows, what a workshop makes |
| `garden.json`, `flowers.json` | beds, plants, colours and what comes of two of them; every flower as a good of its own |
| `kitchen.json` | what can go into a pot, every dish with its name, its three slots, its stars, a hint and a note |
| `feasts.json` | one feast in every season: who calls for it, what it takes, what is left of it |
| `gallery.json` | [who lives in the wild](#the-gallery), where, when and in which weather, and what they bring along |
| `building.json` | the price of every part of a house, and of a room by its storey |
| `outdoors.json` | what can be put up out of doors, what it costs, how many metres it takes, and what it says if it has come with a [pack](PACKS.md#something-for-out-of-doors) |
| `houses.json` | houses to copy, as short texts |
| `islands/*.json` | what lies around, who trades, the delivery lists, a map of the ground |
| `cast/*.json` | [voices](#voices), wishes for a house, morning gifts |
| `homes/*.json` | how somebody lives, their habits, what they talk about, which presents they love, what they wish for near their door, what one sees in their furniture, the book they have written |
| `moved/*.json` | the same for [somebody who comes home](#whoever-comes-home) to another island |
| `quests/*.json` | steps, what they need, all talks |
| `chats/*.json` | what a passenger tells on a voyage |
| `calendar.json` | the length of a season, the hours of the day, how long things take, the shares of the weather |
| `sea.json`, `shop.json`, `start.json` | the edges of the chart, finds and encounters, wares, the first day |

The number of `spots` of a source and the goes `perDay` of a workshop or a trade are meant for one player. The rules multiply them by the number of those who play that day.

A source or a trade can name its `seasons`, and a source the weather that gives `more`. An island with a `climate` has the same season all year round, and what stands under `spared` never comes there: on the Nachtinsel it does not rain. Then `skies` in its texts has a `name` for the weather that does come and a sentence about it, if the ones of the game do not fit.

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
| `#` | nothing: water, a slope, a plot, a garden, a house, or a place that is kept for something |

`lots` names the middle of every lot, up to four of them, in the order in which they are given to the players. `garden` is the bed that comes with each lot: how far its middle lies from the middle of the lot, and how wide and deep it is. The ground of a garden is drawn as a meadow, because as long as nobody lives there it is one. `doors` says where the residents come out, because what they wish for has to stand near it.

Only the home island has lots. On every other one the map has to fit what [the pack](PACKS.md#an-island) has drawn there, and `npm run check-pack <folder>` prints the right rows if it does not. So whoever draws a new island begins with a `.` everywhere, or a `~` where there is sand, and copies what the check says. Afterwards a few metres become a `#`, for what stories will leave behind there. If a later version of an island has less room, whatever stood there is back in the store.

Whoever has a door on the map can wish for something near it. `yard` in `homes/*.json` says how many of what, and the stars for it. `wish` is said once to everybody who can put something up there: at home to all, elsewhere to those whose pennant is up. From then on the `note` is one of the ideas, and `glad` is said as soon as it stands there. Somebody who comes home to another island may have another wish there.

## The rooms of an island

Under `rooms` an island names what one can enter there: what it is called, what stands on its door, and what there is to say in it. What the room looks like comes with the [pack](PACKS.md#a-room).

- `hello` is a talk for the first visit. After that nobody is stopped at the door.
- `sights` is what one sees through its windows, one after the other. A sight can wait for an order, `"after": { "list": "roof", "order": "lamp" }`, or for somebody who [comes to stay](#whoever-comes-to-stay): `"after": { "who": "aunt" }`. Whoever is looked at waves back.
- `curios` have up to eight lines each. Whoever touches the same thing again hears the next one.
- `museum` names somebody. Everything they have ever been given stands there, each with a card.

## The slides of an island

`slides` names what one can go down on. `least` is a number of seconds that nobody can beat, so the server knows whom not to believe. `times` belong to those who live there and stand on the board from the start. What is said at the top goes by turns, and only the first line is for whoever has never been down. What is said at the bottom depends on the ride: the first one of all, a record of the whole household, all bells, a best time of one's own, or none of it.

## What the host cheers about

An island may have something that is worth a cheer: a swing with a bell above it, a podium, hurdles, or a ribbon to run through. What that is comes with the [pack](PACKS.md#something-to-sit-on). `cheers` in the texts of the island is what its host says to that, up to eight lines for each, and they go by turns:

```json
"cheers": { "swing": ["…"], "podium": ["…"], "hurdle": ["…"], "tape": ["…"] }
```

Whoever has legs comes running for it. So there have to be words for everything of that kind on their island, and none for anything else.

## The holes of an island

`peeps` in the texts of an island has an entry for everything that one can [look into](PACKS.md#a-hole-to-look-into) there: the `name` of whoever lives in it, and all `lines` that are said and told in there, by the names they have in the play. A hole may wait until one has looked into all the others and then have something else in it. In that case its `news` say so, once.

## The morning of an island

Where it is [always dark](PACKS.md#a-night-of-its-own) one may [pull up a morning](PACKS.md#a-morning-to-pull-up) as soon as everything for it has been delivered:

```json
"dawn": { "after": "morning", "leaves": "sunrise", "pulls": "sputnik", "up": "sputnik", "down": "luna" }
```

`leaves` is a note that everybody knows once the first one has been up, so any talk can ask for it under `noted`. The talk `dawn` belongs to that first one, and the texts under `dawn` to all others.

## What one needs to find an island

`needs` names something [for the boat](PACKS.md#something-for-the-bow), without which nobody gets to an island, and somebody who `says` so over the radio. The shop at home sells it. Whoever writes the lines for that (`lost`, `again`, `aboard`, `found`) should remember that people are at sea at that moment and in no danger: they come out again on the other side, and nothing is lost but a little time.

## The cases of an island

`cases` is for an island from which something small goes missing every day. Nobody there has done anything bad, they only had a use for it. The rules make up a new case for each day out of these lists, and everybody in that world has the same one:

- **`suspects`**: who may have it, by [the hole](#the-holes-of-an-island) they live in. `is` are three to six things that are true of them, and `gives` is what one gets when they hand it back.
- **`things`**: what may go, each with the `spot` where it has been. The first trace always lies there.
- **`spots`**: all places where a trace may lie.
- **`by`** looks after the board, writes the notes and comes for what has been found. **`after`** is the order that brings the board, because nobody hears of a case before that.
- **`ranks`**: what one may call oneself after so many `cases`, and the `stars` that come with it. A single case earns none.

```json
"suspects": { "bat": { "is": ["flies", "night", "dark", "upside"], "gives": { "berry": 2 } } },
"things": [{ "id": "watch", "spot": "zipp" }]
```

Four suspects hang on the board every day, and each trace tells one thing about the one who has it. No trace is enough, and all three together fit only one of the four. So for every suspect there have to be three things that three of the others are not all of.

The texts have a `name` for each spot, and for each thing with a `text` about it. `why` says what every single suspect could need that thing for, so seven of each make 49 reasons. What a suspect is like has a word for the board (`is`), a few notes to find beside its trace (`traces`), and a few ways to put it for whoever has noticed something (`heard`). Neither of them says that word: it is up to the reader to know that somebody who puts a bucket on a lamp likes the dark. For each suspect there is a line `about` them on the board, a few excuses (`no`), a confession (`yes`), an apology (`sorry`), and what is said about them once it is all over (`closed`). `lines` has whatever else they say when asked.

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

## Whoever is not always there

Somebody without a house may be `there` at some times of the day only. In `homes/*.json` they have a talk `parting` for the first time that somebody sees them leave, and a few words for all other times (`goes`). Under `touches` stands what else one can do with them, what that is called, and what they say to it. The rest is a matter of [what they look like](PACKS.md#somebody-who-is-not-always-there).

## Whoever comes home

Somebody may live elsewhere at first and come home to another island in a quest, as Flora does. Their file in `moved/` says where to and after which quest:

```json
{ "id": "flora", "island": "treehouse", "after": "address" }
```

It also has the house. That one stands there from the start, and nobody is in: `empty` is the note on its door. As soon as the quest has left its trace, they live there, for everybody in that world, and `left` is the note they leave where they have lived until then. The habits, talks and everything else in the file take the place of what stands in `homes/`. Whatever it says nothing about stays as it was, because what somebody loves does not change with the address. A talk needs a new id, or whoever has heard the old one would never hear it.

## Whoever comes along

Whoever `sails` can be asked at a jetty, wherever they are at that moment. `aboard` in their texts is what they say then:

- `why` stands below their name at the jetty.
- From `off` to `home` it is one small remark each about whatever may happen on the way. `characterSchema` says when each of them is said. `find` has up to six, by turns.
- `sight`, `ashore` and `leaving` are about an island for which nobody has thought of anything better. What suits a certain one stands below its id under `islands`, or in the file of the island itself, under `texts.de.crew`. If both have something to say, the island is heard.
- `yields` is said when somebody else gets their seat for the way back. `gone` is what the morning says about somebody who has been to see the bay and has gone home again.

An island can have `stops`, twelve at most: whatever is worth a look there, in the order in which one gets around. `at` has a line for each stop somebody goes to see:

```json
"bay": { "at": { "sign": "So viele Pfeile! Ich renne einfach alle ab." } }
```

Whoever has nothing to say about a stop leaves it out. Whoever has nothing to say about any of them waits beside the boat. Where the stops are and what one does there is a matter of [what the island looks like](PACKS.md#an-island).

`chats/` has what they tell on the way, in two halves with a stretch of water between them. After `moved/` there may be a new `aboard` with only those lines that are different now.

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

## The gallery

**`haunts`** are kinds of places, and `way` says how one gets to know somebody there: with a biscuit on a string (`lure`), by holding still (`still`), by knocking back (`knock`), or by singing back (`sing`). In `islands/` a number says how many of them can be there at a time, and a few words where one looks for them, such as „auf einem Zweig am Stamm“.

**`creatures`** are those who turn up there, on every island that has one of these places. `seasons`, `phases` and `weather` say when they are about, and whatever is left out does not matter to them. Whoever is worth three `stars` turns up less often than somebody with one. `gives` is what they bring along once their picture hangs.

Whoever turns up where one sings has a `song`, of one to three phrases with two to six notes each. A note is a key of the piano, where 60 is the middle C, and a number of beats. There are two to four different ones in a song, because each of them gets a button. In the texts there is a syllable for every note, the way it is written in a field guide, or a little less seriously.

```json
{
  "id": "yellowhammer", "at": ["twigs"], "seasons": ["spring", "summer"], "phases": ["day"], "stars": 2, "gives": { "reed": 2 },
  "song": [[[91, 0.5], [91, 0.5], [91, 0.5], [87, 2]], [[89, 0.5], [89, 0.5], [89, 0.5], [86, 2]]]
}
```

The `note` is what Okto has to say about them, in a bubble at most. It is written about somebody who is a guest and might read it.

All portraits hang at the bay, with one exception: whoever comes with a [pack](PACKS.md#somebody-wild) has theirs on their own island. Then its texts have `portraits`: what that place is called (`hall`), and what Okto says about it the first time (`home`).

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

## Voices

Nobody has a recorded voice. The page makes all of them itself, syllable by syllable: `voice` in `cast/*.json` says how high somebody speaks (`pitch`, in hertz), how fast (`pace`) and with which `timbre`, and the letters of a line give it its melody. So whatever is written can be said at once, and there is no audio file in this repository or in a pack.

## What is refused

The game does not start with content that does not fit together. Besides the shape of each file it checks that

- every name leads somewhere and every line is said by somebody,
- no talk runs in circles, stops halfway or has a bubble nobody can reach,
- every good that is asked for can be had, and nothing waits for a season or for weather that never comes to its island,
- everybody who is looking for a home likes at least one of the houses to copy,
- every island where a pennant brings a plot has a list or a quest that earns one,
- a room says something about all there is to see in it and about nothing else, and what a sight waits for can be brought,
- a slide has somebody who talks about it, and nobody has been down there faster than one can be,
- an island with laws has somebody who reads them out and says which one holds, and every trade and every source a law is about is there,
- whatever one needs to find an island is sold at home, and somebody tells whoever has missed it,
- a morning waits for a list that is there, and everybody who has something to do with it has something to say,
- whoever leaves in the evening says goodbye, and has no house and no island of their own, because somebody has to be in when it rings,
- an island with cases has somebody who looks after them, every suspect lives in a hole there, three traces can tell them from three others, and everything is written that somebody would say about them,
- every island has enough sea around it, up to the next one and up to the edge of the chart,
- everybody who can be painted turns up somewhere, sooner or later, brings along what there is, and has a song if one sings there, with a syllable for every note,
- every dish can be cooked and none is hidden behind one above it, and three of whatever can go into a pot make something,
- every colour can be grown, and every flower is there in every colour,
- no season has two feasts, whoever calls for one lives in the bay, and all that is asked for it is known,
- nobody describes a wardrobe that does not stand in their house, and whoever has written a book has a house where one can find it,
- whoever lives somewhere can be visited: a house that stands, a shelf in it, something to tell indoors and out of doors, and a word about every present they love,
- whoever comes along in a boat has something to say on every way, knows only stops that are there, and the morning says something once they have gone home,
- whoever comes to stay has no home yet, waits for a list and a quest that are there, and the morning has something to say about it,
- every row of a map is as long as the others, and near the door of everybody who wishes for something there is room for it,
- a drawing in the shop shows something that can be put up, and what is not meant to last costs nothing,
- whoever has a house has a habit for any day, whatever the season and the weather, and whoever is up at night has one for the night.

## How lines are written

Nobody makes fun of a body, and nobody assumes what the player looks like. Quests are optional, so no line may sound as if something had been missed. German comes first; another language is added once it is complete.

## Whose it is

The formats are free under the MIT License like the rest of the code. What stands in `content/` is not: the figures, dialogues and stories come under [terms of their own](../content/LICENSE.md). You may let the figures appear in a content pack of your own as long as nobody has to pay for it and it says that it is not official. Whatever you invent for it is yours.
