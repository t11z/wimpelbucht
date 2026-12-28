# The rules

What the game does, without a word about how it looks. The code is in `packages/rules`, the numbers are in `content/`. Where this page names a number, the content has the last word.

## The day in the bay

Everybody arrives in a crate at the beach. It has no roof, because the lid is the boat.

| What | From where | What for |
| --- | --- | --- |
| Driftwood | lies at the beach every morning | planks, tiles, fields, workshops |
| Stone | at the beach, every other day | tiles, workshops, houses |
| Reed | in the mudflat, every other day | roofs, the loom |
| Flax | grows on a field, two watered days | blankets |
| Plank | the saw, from driftwood | nearly everything |
| Blanket | the loom, from flax | trading, beds, sofas |
| Tile | Bolle's oven, for stones and driftwood | roofs, clinker walls |
| Glass, meltwater, paint | Norwegen, for blankets | windows, fertilizer, walls |

Nothing spoils. A ripe field waits, a delivery list stays until it is worked off, a quest can be left in the middle and picked up a month later. The day has no clock: it ends when everybody who is present has gone to sleep.

## Plots

The bay has six plots and nobody owns them. A plot carries one thing: a field, a workshop or a house for somebody who is looking for a home. Tearing something down gives everything back, so a wrong decision costs a walk and nothing else. What is scarce is the plot.

Somebody moves in if the house is as they wish, and then they do something for the bay every morning: water the fields, pick up driftwood, lend a hand at the loom.

## The house

The own house stands on a lot of its own and takes no plot. Its rules are fixed and there are few of them.

- The lot has 3 × 3 fields and up to three storeys. All rooms are the same size.
- Between two rooms, between a room and the outside, and above every room there is a border. A border is shut, a way through, or open. What that means follows from what lies behind it: a wall, a door or no wall at all; a ceiling, a staircase or a hall; a roof, a terrace or a courtyard. That makes fifteen cases, and there are no others.
- Every room can be reached on foot, the house has a front door, and whatever is offered keeps it that way. A test builds all 199,260 bodies the lot has room for.
- Looks never decide whether a house stands: walls, roofs, windows, colours, paper, floors and furniture are taste.

Every part has a price in goods. The price of a change is the difference between two bills, and what is left over comes back. Planning is free, and a plan that cannot be paid yet is a shopping list. `towards()` finds the way from the house that stands to the one on the drawing table, one small house after the other.

A house is saved and passed on as a short text such as `AEAd.AAAEBAABCAAHDAABHAABGAADIAADKAFH.AEAAEEED`. The order of every list behind that text is part of saved houses, so those lists only ever grow at the end.

## The boat and the sea

The boat holds four crates, later up to six, and a crate holds one kind of goods. A voyage may bring

- a passenger, who has a story to tell and does not tell it twice before all the others have been told,
- things that drift by, three a day at most,
- somebody at the horizon, once a day. Whoever a quest is waiting for turns up on the very next voyage.

All of it is voluntary. Whoever knows the way may sleep through it.

## Another island

Norwegen trades glass, meltwater and paint for blankets. At its jetty hangs a delivery list, and a quest is waiting there too. Either of them earns the right to hoist the own pennant, and they take about the same time. A pennant brings a plot on that island. On Norwegen it is worth having: frostflowers grow nowhere else and give paint, and the ice saw makes glass from driftwood.

Everybody who brought a part of an order gets all of its stars, and everybody who helped with a list may hoist a pennant. Sharing never makes anything smaller. Stars buy crates for the boat and, later, things to wear. No plot, no island and no quest can be bought with them.

## Two at one table

One household shares one world. The store, the plots and the lists belong to everybody. The figure, the boat, the house, the stars, the pennants and the progress in a quest belong to each player.

## How the code is put together

The world is plain data. `apply(content, world, by, action)` returns the world after one action, or the reason why nothing happened, and never changes the world it was given. There is no other way to change anything. The browser asks first and shows the answer at once, the server asks again and has the last word.

Chance only ever comes from seeds. The same world and the same actions lead to the same place, so a list of actions is a logbook, and `without()` can take one of them back and say what no longer works without it.

`npm run days` lets a few simple players play. It prints how long the list and the quest take, on which day a house is finished and what piles up. Its minutes are estimates until real people have played.
