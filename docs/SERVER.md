# The server

How one world is shared by the pages of a household. The code is in `apps/server`, the messages are in `packages/protocol`, and what the game does stands in [the rules](RULES.md). How to set one up and look after it is in [running a Wimpelbucht at home](OPERATIONS.md).

## Who has the last word

Every household has one world, and it lives on the server. It is always there, whoever comes first and whoever comes back after a month.

A page never sends a state. It sends deeds, such as "gather what lies at spot 3", and both sides know the same rules:

1. The page does the deed in its own copy of the world and shows it at once, however far away the server is.
2. The server does it in the real one, writes it into the logbook and tells everybody, in the same order for all.
3. If somebody else has been faster, the server says no and why. The page takes the deed back, as if it had never happened.

Every answer carries a checksum of the world after the deed. A page that comes to another sum has lost the thread and asks for the whole world once more. If the connection breaks, the page tries again, sends what has not been answered yet, and nothing is done twice. After twelve seconds without a server the game waits, so nobody plays for an hour into the void.

What the others look like and where they stand is no part of the world. It is passed on and forgotten:

| Message | From | What it says |
| --- | --- | --- |
| `do` | page | a deed, with a number |
| `done`, `refused` | server | what has happened and by whom, or why it has not |
| `world`, `whole` | server, page | everything, and the wish for it |
| `about` | both | name, look, voice, pennant and boat of a player |
| `here`, `gone` | both, server | where somebody is, what they are doing, and that their page is closed |
| `away` | page | nobody has touched it for four minutes, or somebody has again |
| `notes` | page | what the page remembers for its player, such as which of the first steps they know |
| `beat`, `stop` | server | still there, and that this page has to end |

Whoever travels in the boat of somebody else is where the page of the one who steers says that boat is. The same goes for the sea around it: what drifts by and where the whale comes up is part of that `here`, and so is the place that a passenger points at.

A message that makes no sense is written into the log and ignored, so that an older page plays on.

## Time

The clock of the bay only moves with deeds. When nobody plays, nothing happens: no field dries out, no day goes by.

The night comes when everybody who is there has gone to bed. Whoever closes the page counts as there for another minute, because a tablet that moves to another room should not miss the evening. Whoever does nothing for four minutes nods off where they stand, and the others need not wait for them.

## What is written down

Everything is in one file, `wimpelbucht.sqlite` in the data folder.

- **The logbook** has every deed the moment it works. It knows the day of the game and not the time of day, because nobody needs to know who played at eleven in the evening.
- **The world** follows a second later. After a crash the server takes the last one and does the deeds of the logbook since then.
- **Every morning** is kept for sixty days of the game. `nights` lists them and `back <number>` goes back to one, even while somebody plays. The present is kept as well, so there is a way forward again.

## Which game a world plays

Every world has the content of the game and the packs that ship with it. Besides, a household can have [packs that came later](PACKS.md#two-ways-into-a-world), and others next door have others.

- **They come by themselves.** The server [asks for them](#how-new-packs-get-here) once a day.
- **The folder `packs`** beside the database is the other way in, for whoever would rather bring one by hand. What lies there is looked at when the server starts and whenever somebody types `packs`.
- **Either way a pack is looked at first:** `open`, `check`, whether a newer version still has all that the older one had, and whether two islands lie in the same place. What fits is written into the database file by file. Everything else stays outside, and the log says why.
- **The world itself** remembers its packs, in the order in which they came. Going back to a morning before a pack came takes it away again, and a world that moves somewhere else says what it needs.
- **A pack without a price** goes to every world by itself. One with a price lies as a sea chart on a table in every bay, until the household has [saved up for it](RULES.md#saving-up-for-an-island). Whoever runs the server may also give it away (`give`).
- **After the last star** everybody has ten seconds to look at the chart they have bought. Then the pack comes, and the pages load themselves again. Whoever was on foot out of doors stands where they stood, and a boat at sea is where it was.
- **What is on offer** is a part of the content, because the page has to show it. It has no say in the checksum that belongs to the logbook, so for a world one chart more on the table is no update. Pages that are open load themselves again once to show it.
- **The page** hears at the entrance which content and which looks its household has (`/api/content/<sum>`, `/api/looks/<pack>/<sum>`), and fetches them before it draws anything. The sums are part of the address, so a browser keeps them for good.

A pack that came to a world stays, even if a later version of the game finds something wrong with it. If it cannot be read at all, the worlds that have it are closed and wait, and all others go on.

## How new packs get here

Somebody has to say which packs there are, and that nobody has changed them on the way. Everything else can be exchanged. That is why no server depends on a single address, and none on a single key.

**The notice.** At every address hangs a file `notice-1.json`, and beside it lies one file for each pack. The notice has a list of all packs, with the size and the checksum (sha256) of each file, and somebody has signed that list. It does not matter who keeps these files or how they got there: what is not on the list, or has another sum, counts for nothing. The signature is what `ssh-keygen -Y sign` makes, with an Ed25519 key that never leaves a YubiKey and wants a PIN and a touch every time. The server also understands passkeys, in case that ever has to change.

**The keys.** The game brings the public halves of two keys along (`packages/packs/src/root.ts`), and each of them is enough. If none stand there, nobody is asked. The notice also has every change of the keys since then: each is a new list, signed by a key that counted until that moment and by every key that is new on it. A server that was off for years goes through them one after the other. Once a key has been struck off, nothing counts that was signed with it alone, not even another change from the day when it still counted: a server only ever goes on from the keys it knows of. So if one is lost, the other one strikes it off and takes in a new one. Should somebody steal one together with its PIN and be faster, an update of the game brings the keys of that day, and these come before everything a server has heard until then.

**Asking.** The server goes once a day, and while somebody is playing it may wait for one more (`postman.ts`). It asks the addresses that stand in the last list, and those in the game only if none of these answers. As long as the first one answers, the others are asked once a week. The latest list with a valid signature counts, wherever it hangs, so an address that stands still or shows an old one does no harm. If nobody answers, everything stays as it is, and the server tries again six hours later.

**No list runs out.** The price for that is known: whoever holds back all addresses can keep a server from learning that there is something new. They cannot give it anything else. With an end date every game would stop getting packs as soon as nobody signs any more, and that would be worse.

**Looking at it.** All of this happens in a process of its own, because it takes a few seconds and nobody should stand still meanwhile. What has been refused is remembered until the game or the pack is another one, and not fetched every day. A pack that needs a later version of the game stays where it is, and its chart lies rolled up on the table.

The table `publishers` keeps what was heard last. `fetch` asks at once, and `packs` tells when who has said what. `PACKS_FROM` names other addresses or switches all of it off ([settings](OPERATIONS.md#3-settings)). `PACKS_PUBLISHERS` is a file with other keys and addresses, for trying out how packs are [handed out](PACKS.md#handing-packs-out).

## Updates

The server knows the rules and the content by their checksums. When one of them has changed, it does the following before anybody comes to play:

1. It puts a copy of the whole database into the folder `backups`, because an older version may not understand what a newer one writes. The last five of them are kept, and `restore` takes one of them back.
2. It keeps every world as it was among the mornings, and `renew()` adds whatever is new.

A pack that comes to a world is such an update as well, only that nobody has to start the server again.

The first message of every connection names the page and the content that belong to the server. A page that is open and has others says again what the server has not judged yet, and then loads itself anew. Before the shape of the database changes there is a copy as well.

## Who may come in

There are no accounts and no passwords. A device is let in with a code that works once, and from then on a cookie knows it.

- The first code is printed when the server starts. The device that uses it is the host.
- The host invites others, sees all devices and can send one away, or a player. Whatever belonged to that player goes to the store at home.
- On the device one taps the figure one is. Everybody in a household trusts everybody else in it: a device may play any of its figures, but only one page at a time plays the same one.
- `code` prints a new code for a host, in case the last device of a host is lost.

A device is easily left lying about, and a host does more than play. So a household can have passkeys, for the hosts and for nobody else:

- As soon as there is one, the server answers `unconfirmed` to whoever wants to invite somebody, to send somebody away or to change the passkeys. The page then asks the browser for it, and the server believes this device for a quarter of an hour.
- At the entrance a passkey takes the place of a code. The device that shows it becomes one of a host.
- The browser has to have made sure that somebody is there and who it is (`userVerification`), by a finger, a face or a number. Every question is asked once and forgotten when the server starts anew.
- A passkey belongs to the name in `PUBLIC_URL`. Without encryption or without a name there are none, and the page does not speak of them. `forget-passkeys` removes all of them.

Children need none. Their devices come in with a code and stay, for as long as they are used once in 400 days.

## Moving in with a bay of one's own

Whoever has played alone in the browser (`build:alone`) finds a removal box in the settings there: the whole bay as a text of a few kilobytes. At the entrance of a server on which nobody lives yet, the host can put it in, and the household goes on where that player has stopped.

The rules trust every world they are given, so this one is looked at from all sides first (`unboxed()`): its shape, every name in it, every house, and one night on trial.

## Several households

One server can hold several households. They share nothing, not even a hint that there are others.

The server only listens to pages it has delivered itself, which is why it has to know its address (`PUBLIC_URL`). Without encryption it only works for addresses within a home.
