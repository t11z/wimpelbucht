# Running a Wimpelbucht at home

For whoever looks after the server. How it works inside is in [the server](SERVER.md).

All commands are typed in the folder with `compose.yaml`. Whoever runs the server without a container types `npm start -- backup` where this text says `docker compose exec wimpelbucht wimpelbucht backup`.

## 1. What you need

- A computer that is on whenever somebody wants to play, with Docker and Compose, on amd64 or arm64. A small one will do.
- On the tablets and computers of the players nothing but a browser.

Docker fetches the finished image of the latest release. Whoever has changed something in this repository builds their own with `docker compose build`, and that one is used until the next `docker compose pull`.

## 2. Installation

```sh
git clone https://github.com/t11z/wimpelbucht.git && cd wimpelbucht
cp .env.example .env
```

Then decide how the others get to it. The address you put into `.env` as `PUBLIC_URL` is the one everybody opens, the computer itself included. The server only listens to pages that come from there.

**Only at home.** Give the computer a fixed address in your router, and write into `.env`:

```sh
PUBLIC_URL=http://192.168.1.20:8080
LISTEN=0.0.0.0
```

This is not encrypted, so anybody in the same net could read along. For a game in the living room that is fine. Anywhere else the server refuses to start with such an address. Passkeys (section 10) need an encrypted address with a name.

**With a name and a certificate, by a reverse proxy you already have.** Set `PUBLIC_URL=https://bucht.example`, leave `LISTEN` alone and point the proxy at `127.0.0.1:8080`. It has to

- serve the game at the root of a name, not below a path;
- let WebSockets through, for the game keeps one connection open;
- set `X-Forwarded-For`, because whoever guesses at codes is slowed down by address.

Caddy does all of this with `reverse_proxy 127.0.0.1:8080`. For nginx:

```nginx
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

**With a name, and no proxy yet.** The Compose file brings a Caddy along that fetches the certificate by itself. The name has to point at this computer, and ports 80 and 443 have to be reachable from the internet.

```sh
docker compose --profile caddy up -d
```

### The first start

```sh
docker compose up -d
docker compose logs wimpelbucht
```

The log shows an address and a code. Open the address on your own device and enter the code there: this device is the host. Whoever is the first to live there moves in, and the game begins.

Small slips of paper at the top of the picture show everybody who is new how the first things are done. Whoever does not need them puts them away with the cross, and the settings bring them back.

Everybody else is invited from within the game: the gear, "Haushalt", "Einladen". It shows a code, and a picture of it for the camera of the tablet. A code works once and for 15 minutes. After that the device is known, and nobody has to sign in anywhere.

**On the home screen.** On an iPad choose "Add to Home Screen" under the share button of Safari, on an Android tablet "Add to home screen" in the menu of Chrome. The game then opens like an app, without the bars of the browser. Android only does so with an `https://` address. The browser may treat the icon as a device of its own, and then the entrance asks for a code once more.

Whoever has played alone in the browser so far can bring that bay along. Its settings have a removal box at the very bottom, and the entrance of a new server asks for it as long as nobody lives there.

## 3. Settings

They are in `.env` and count from the next `docker compose up -d`.

| Name | Meaning |
| --- | --- |
| `PUBLIC_URL` | The address the browser shows. Has to be set. `https://` and a name without a path, or `http://` and an address in your home. |
| `LISTEN` | On which address of the computer the container listens. By itself `127.0.0.1`, where only this computer gets in. `0.0.0.0` lets the whole home in. |
| `PORT` | The port on this computer, by itself 8080. |
| `WIMPELBUCHT_VERSION` | Which version of the image, by itself `latest` (section 6). |
| `TRUST_PROXY` | Whether `X-Forwarded-For` is believed. By itself yes with `https://`, because then there is a proxy, and no with `http://`. |
| `PACKS_FROM` | Where the server asks for [new islands](#7-islands-that-come-later). By itself it knows where. Addresses that stand here are asked first, several of them with a space in between. `nowhere` switches it off. |
| `LOG_LEVEL` | How much is written into the log, by itself `info`. |

## 4. Going back a day

Every morning of the game is kept for sixty days of it, and so is the world as it was before an update, before somebody moved away and before somebody went back.

```sh
docker compose exec wimpelbucht wimpelbucht nights
docker compose exec wimpelbucht wimpelbucht back 1840
```

The first command lists the mornings with their numbers, the second goes back to one. Everybody may go on playing meanwhile. If it was the wrong morning, the list has the way forward again.

## 5. Copies

The mornings are in the same file as everything else. If the disk breaks, they are gone with it.

```sh
docker compose exec wimpelbucht wimpelbucht backup
docker compose cp wimpelbucht:/data/backups/manual-20270105T183614Z.sqlite .
```

The first command writes a copy while everybody goes on playing, the second brings it out of the volume. Do not copy the database itself while the server runs.

For a copy every night, let cron of the computer do it and throw the old ones away:

```sh
docker compose exec -T wimpelbucht wimpelbucht backup
docker compose exec -T wimpelbucht find /data/backups -name 'manual-*.sqlite' -mtime +14 -delete
```

### Putting a copy back

```sh
docker compose stop wimpelbucht
docker compose run --rm wimpelbucht restore
docker compose run --rm wimpelbucht restore manual-20270105T183614Z.sqlite
docker compose up -d
```

Without a name, `restore` lists the copies there are. What was there until now becomes a copy as well, called `before-restore-…`.

Devices that were let in after the copy are strangers again and need a new code.

### Moving to another computer

A copy is all it takes. Start the game on the new computer as in section 1, and put the copy into its volume before the server stops:

```sh
docker compose cp manual-20270105T183614Z.sqlite wimpelbucht:/data/backups/
docker compose stop wimpelbucht
docker compose run --rm wimpelbucht restore manual-20270105T183614Z.sqlite
docker compose up -d
```

Everybody is there again, with all houses and all mornings. If the address stays the same, the devices do not notice. With a new address each of them needs a code once.

## 6. Updates

```sh
docker compose pull
docker compose up -d
```

What is new stands in the [releases](https://github.com/t11z/wimpelbucht/releases). Nothing looks for updates by itself. Pages that are open load themselves again. If the rules or the content are new, the server first writes a copy `before-update-….sqlite` and then brings every world up to date. The log says so. It keeps the last five of these copies.

**Deciding on every version yourself.** `WIMPELBUCHT_VERSION` in `.env` says which one it is: `0.1` follows the corrections of that series, `0.1.0` stays where it is.

Every update leaves the old image behind. `docker image prune` makes room.

**Going back to an older version.** An older version may not understand what a newer one has written, so the data go back as well. What was played since then is lost.

```sh
docker compose stop wimpelbucht
docker compose run --rm wimpelbucht restore before-update-20270105T183614Z.sqlite
```

Then put the version from before into `.env` as `WIMPELBUCHT_VERSION`, and start again with `docker compose up -d`.

## 7. Islands that come later

New islands with their goods, quests and stories come as [content packs](PACKS.md). A pack contains data and no program.

### By themselves

There is nothing to do. Once a day the server asks whether there is something new. A new island then lies as a sea chart on Hugo's table at the jetty of the bay, and the household saves up stars for it. Something small without a price, such as another story, just turns up.

The server only takes what carries the signature of whoever makes the packs, so nobody else can slip anything in, not even at one of these addresses. [The server](SERVER.md#how-new-packs-get-here) says how that works.

So far nobody hands out any packs, and until then the server asks nobody.

```sh
docker compose exec wimpelbucht wimpelbucht fetch
docker compose exec wimpelbucht wimpelbucht packs
```

The first command asks at once. The second one lists the packs that are here, and says when the server has asked where, what it was told, and what it is still waiting for. If one of them "needs an update of the game", section 6 helps. Its chart lies on the table already, but rolled up.

`PACKS_FROM=nowhere` in `.env` switches all of this off.

### By hand

Whoever has a pack as a folder puts it into the volume and has the server look at it:

```sh
docker compose cp cloudwatch wimpelbucht:/data/packs/
docker compose exec wimpelbucht wimpelbucht packs
```

The second command says what is wrong if the pack does not fit this version of the game. Otherwise its chart lies on Hugo's table from now on. To give the island to the household without a single star:

```sh
docker compose exec wimpelbucht wimpelbucht give cloudwatch
```

All of this works while everybody goes on playing. Their pages load themselves again.

### Afterwards

A household keeps a pack for good. Houses may stand on that island and goods from it may lie in the store, so nothing takes it away again except going back to a morning before (section 4). A pack without a price comes to every household by itself as soon as it has been taken in.

A newer version of a pack comes in the same way and takes the place of the older one, in every household that has it. Whoever brings it by hand gives its folder another name, such as `cloudwatch-2`. Copied over the old folder, the files of both versions would lie among each other.

Once a pack has been taken in, nobody needs its folder any more, and it may just as well stay where it is. The packs are kept in the database, so every copy has them, and a copy that is put back on another computer brings its islands along.

## 8. Commands

```sh
docker compose exec wimpelbucht wimpelbucht <command>
```

| Command | What it does |
| --- | --- |
| `code [household]` | Prints a code for a device that may invite others. |
| `passkeys [household]` | Lists the passkeys of the hosts. |
| `forget-passkeys [household]` | Removes all of them, in case nobody has one any more. |
| `households` | Lists all households with their players, devices and days. |
| `household <name>` | Makes room for another household, and prints its first code. |
| `nights [household]` | Lists the mornings one can go back to. |
| `back <number> [household]` | Goes back to one of them. |
| `packs` | Takes in the packs from the folder `packs`, lists all there are, and says where the server has asked for more. |
| `fetch` | Asks now whether there are new packs. The server does that once a day by itself. |
| `give <pack> [household]` | Gives a pack to a household, for good. |
| `backup [file]` | Writes a copy of everything. |
| `restore [file]` | Puts a copy back, or lists them. The server has to be stopped. |
| `status` | Shows the version of the database and what is in it. |
| `health` | Ends with 0 if the server answers. The container looks after itself with it. |

## 9. Several households

One server can hold several households, for the family and for the neighbours. Each has a world of its own, up to four players and its own hosts, and none of them learns that there are others.

```sh
docker compose exec wimpelbucht wimpelbucht household Nebenan
```

Commands that are about one household want its name as soon as there is more than one. The first is called "home".

## 10. Devices, players and a new address

**A passkey for the host.** By itself it is the device that makes somebody the host, so whoever sits down at it can invite others and send somebody away. With a passkey that takes a finger, a face or a key: in the settings under "Haushalt", "Verwalten", "Passkey anlegen". From then on the game asks for it before anybody is invited or sent away, and not again for a quarter of an hour. It opens the entrance as well, so a new device of the host needs no code. Two are better than one, and each host can have their own. Nobody needs one for playing. Passkeys only exist under an address with `https://` and a name.

**A passkey is lost.** Whoever has another one removes it there. If it was the last, `forget-passkeys` removes all of them on the server.

**A tablet is lost.** Any device of a host shows all devices in the settings, under "Haushalt", and can send one away. It is out at once.

**The last device of a host is lost.** `code` prints a new code for a host.

**Somebody does not play any more.** A host can let a player move away, in the same place. The house is cleared, and whatever was in it goes to the store of the others. `back` undoes it.

**A new address.** Change `PUBLIC_URL` and run `docker compose up -d`. For the browsers this is another server, so every device needs a new code. Passkeys belong to the old name for good: `forget-passkeys` removes them, and the hosts make new ones. Players, houses and the world stay.

Whoever can type commands on this computer can do everything. Codes and passkeys protect against the network and against curious fingers, and not against whoever runs the server.

## 11. Data

Everything is in the volume `wimpelbucht_data`, which the container sees as `/data`:

| Path | What it is |
| --- | --- |
| `wimpelbucht.sqlite`, with `-wal` and `-shm` while the server runs | all households with their worlds, logbooks and mornings |
| `backups/` | the copies |
| `packs/` | where new packs are put. What has been taken in is in the database |

The server knows no names but those the players give their figures, no mail addresses and no passwords. Of a passkey it has only the public half, which opens nothing. The logbook says on which day of the game something was done, and not at what time somebody played. Of a device the server keeps what kind it is, such as "iPad, Safari", and when it was last here.

Nothing about you leaves your home. The page loads everything from the server. The server itself asks nobody on the internet for anything but [new islands](#7-islands-that-come-later), once a day. It only fetches files and sends nothing along. Whoever keeps them sees from which address on the internet somebody has asked, as with every page one opens. `PACKS_FROM=nowhere` switches that off as well.

## 12. When something does not work

| What you see | What it is |
| --- | --- |
| The container starts again and again | The last line of `docker compose logs wimpelbucht` says why: `PUBLIC_URL` is missing, has a path or is not encrypted outside of your home, `PACKS_FROM` has an address without `https://`, or the database is newer than the game (section 6). |
| Nothing opens on the tablet, but on the computer itself it does | `LISTEN=0.0.0.0` is missing, or a firewall is in the way. |
| "Diese Bucht hat eine andere Adresse" | The page was opened under another address than `PUBLIC_URL`. If the button leads nowhere, `PUBLIC_URL` is wrong. |
| "Die Bucht ist gerade nicht zu erreichen", but the page itself has opened | The proxy does not let WebSockets through. |
| "Das waren viele Versuche", and that for everybody at once | The proxy does not send `X-Forwarded-For`. |
| "In dieser Bucht liegt ein Content Pack, das der Server nicht lesen kann" | The game is older than the pack, or a file of it is broken. `packs` says what is wrong. Everybody who does not have this pack can play on. |
| "Die Karte klemmt noch" on Hugo's table | The island needs a newer version of the game (section 6). It comes by itself afterwards. |
| "the server has asked for new packs" as a warning in the log | None of the addresses has answered. The server tries again later, and nothing is missing meanwhile. |
| "Dieser Code gilt nicht" | A code works once and for 15 minutes. The one from the log is another one after every start. |
| "Dieser Passkey gehört nicht zu dieser Bucht" | It was made for another household, or it has been removed. A code opens the entrance as well. |
| The settings do not speak of passkeys | The address has no `https://` or no name. Browsers make passkeys for nothing else. |
| No sound on a tablet | The browser waits for the first tap. If nothing comes after it, look at the switch for silence. |
