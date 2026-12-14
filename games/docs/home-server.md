---
type: how-to
---

# The home server's game downloads

The collection lives on the home server, a TrueNAS machine, in the `games`
share of its `storage` pool. `games/tools/serve-games.mjs` sends a game from
its `roms` folder to a request carrying the signed-in account's Supabase
access token, when `emu_is_member()` says that account may use Emu: the
owner, and each account the owner ticks Emu for on the Account page. It reads the games and never writes them, and it resumes a
broken download. `games/tools/serve-games.test.mjs` proves each refusal and
runs in `npm run check`.

The internet reaches it at a DuckDNS name, through two ports the AT&T
gateway forwards to the server: Caddy answers there, fetches and renews a
Let's Encrypt certificate by itself, and passes each request to the
download server. A third container tells DuckDNS the home's address every
five minutes. TrueNAS's own pages are not forwarded.

## Run it on the server

The server fetches the program from the published site each time it starts,
so a push to `main` reaches it on its next restart.

1. On duckdns.org, signed in, add a sub domain and keep the page's token
   private.
2. In TrueNAS, open **Apps**. The first time, choose the `storage` pool when
   it asks where apps live.
3. Choose **Discover Apps**, then the **⋮** menu, then **Install via YAML**;
   for the app already there, open it and choose **Edit**.
4. Name it `games`, paste the file below with the sub domain in place of
   `NAME` twice and the token in place of `TOKEN`, and choose **Save**.

```yaml
services:
  caddy:
    image: caddy:2
    restart: unless-stopped
    command: caddy reverse-proxy --from NAME.duckdns.org --to games:8080
    ports:
      - "8081:80"
      - "8443:443"
    volumes:
      - caddy-data:/data
    depends_on:
      - games
  ddns:
    image: alpine:3
    restart: unless-stopped
    environment:
      DOMAIN: NAME
      TOKEN: TOKEN
    command: >-
      sh -c 'while true; do
      wget -qO- "https://www.duckdns.org/update?domains=$$DOMAIN&token=$$TOKEN&ip=";
      echo; sleep 300; done'
  games:
    image: node:24-alpine
    restart: unless-stopped
    command: >-
      sh -c "wget -qO /tmp/serve-games.mjs https://ruxio.net/games/tools/serve-games.mjs
      && exec node /tmp/serve-games.mjs"
    environment:
      GAMES: /games
      PORT: "8080"
    ports:
      - "8090:8080"
    volumes:
      - /mnt/storage/games:/games:ro
    read_only: true
    tmpfs:
      - /tmp
    cap_drop:
      - ALL
    cap_add:
      - DAC_READ_SEARCH
volumes:
  caddy-data: {}
```

The games are mounted read-only, the container's own files cannot be
written, and it keeps only the right to read files whatever their
permissions say, which the share's SMB permissions need. Caddy keeps its
certificate in `caddy-data`, so a restart does not ask Let's Encrypt again.

5. In the gateway at `192.168.1.254`, open **Firewall**, then
   **NAT/Gaming**, then **Custom Services**, and add two: `Emu HTTPS`,
   ports 443 to 443, host port 8443, and `Emu HTTP`, ports 80 to 80, host
   port 8081, both TCP. Back on NAT/Gaming, add each for the device
   `192.168.1.234`.

## Check it

From a Mac at home, `http://192.168.1.234:8090/` answers `ok`, and a game's
address without a log-in answers `401`. From anywhere,
`https://NAME.duckdns.org/` answers `ok` with a valid certificate. A signed-in Emu page fetches a game
with its access token as `Authorization: Bearer`.

The app's **Logs** in TrueNAS print one line a request: the status, the
path, the account's id and the time taken. They never print a token.

## Settings

| Variable | What it is |
| :--- | :--- |
| `GAMES` | the collection folder, holding its roms folder |
| `PORT` | the port inside the container, 8080 by default |
| `ORIGINS` | the sites it answers, comma-separated; the published site and both local previews by default |

## The nightly scan

A container scans the collection at 4 a.m. each night, and once when it
starts, with `games/tools/scan-roms.mjs --save`, the only scan of the
collection, so a game put on the server is in the Library the next morning. It also puts each BIOS, key, firmware and installer put on the
server into Supabase, a newer installer in place of its emulator's older
one, and asks each emulator's project for its newest version out. It keeps
each game's pictures, its covers, screenshots, logo, fan art, manual and
clip, a folder each as `games/scan-save.js` lists them: rux's own in the
share's folder of that name, as `games/docs/emulator-setup.md` names it, else
one fetched once from ScreenScraper, else libretro's thumbnails on GitHub,
into that folder of `scan-cache`, and puts them in Supabase for the pages,
with each game's facts; a game it has no picture for is asked about again
after a week. It keeps PKHeX's pictures of every Pokémon the same way, those
of the release the Pokémon engine is built from, in `scan-cache`'s `pokemon`
folder and in Supabase under `pokemon/`. It reads
the games read-only and keeps its fingerprints, its last scan and the
organize tool's renames in its own `scan-cache` volume, so only a new or
changed file is read whole.

1. In the Supabase dashboard, open the `ruxio-apps` project, then
   **Project Settings**, then **API Keys**, and make a new secret key named
   for the home server, if it has none. It
   reads and writes every account's rows, so it goes only into TrueNAS,
   never into a file here.
2. In TrueNAS, open **Apps**, the `games` app, then **Edit**. Add this
   service beside the others, with the key in place of `KEY` and the four
   ScreenScraper logins in place of theirs, as rux's
   `~/.config/rux-emu/screenscraper.env` holds them, and add
   `scan-cache: {}` under `volumes:` at the end beside `caddy-data`. Then
   **Save**.

```yaml
  scan:
    image: node:24-alpine
    restart: unless-stopped
    command: >-
      sh -c 'mkdir -p /tmp/games/tools && cd /tmp/games && while true; do
      wget -qO tools/scan-roms.mjs https://ruxio.net/games/tools/scan-roms.mjs
      && wget -qO scan.js https://ruxio.net/games/scan.js
      && wget -qO saves-rules.js https://ruxio.net/games/saves-rules.js
      && wget -qO scan-save.js https://ruxio.net/games/scan-save.js
      && wget -qO emulators.json https://ruxio.net/games/emulators.json
      && node tools/scan-roms.mjs /games --save;
      sleep $$(node -e "const n=new Date(),t=new Date(n);t.setHours(4,0,0,0);if(t<=n)t.setDate(t.getDate()+1);console.log(Math.round((t-n)/1000))");
      done'
    environment:
      CACHE: /cache
      SUPABASE_KEY: KEY
      SS_DEVID: DEV_USERNAME
      SS_DEVPASSWORD: DEV_PASSWORD
      SS_USER: USERNAME
      SS_PASSWORD: PASSWORD
      TZ: America/Chicago
    volumes:
      - /mnt/storage/games:/games:ro
      - scan-cache:/cache
    read_only: true
    tmpfs:
      - /tmp
    cap_drop:
      - ALL
    cap_add:
      - DAC_READ_SEARCH
```

The app's **Logs** print one line a night: how many games and saves
it found and what changed, such as `2 added, 1 gone, 2 covers fetched,
2 screenshots fetched`, or `nothing changed`, any project that gave no
newest version, and how many pictures wait for tomorrow when GitHub did not
answer.
A night whose scan fails prints why and tries again the next night.

**Scan now** after any change to the games share, such as a game replaced
or added, so the Library shows it at once rather than the next morning: in
TrueNAS, open **Apps**, the `games` app, then **Restart**. The scan runs as
it starts, and its line in **Logs** says when it is done.

## The copy of Supabase

`games/tools/copy-supabase.mjs` keeps the server's own copy of everything
Supabase holds for Emu, so a save or a Mac's settings goes back by hand with
Supabase gone. It writes the newest copy of each file under its own name,
and every row of each Emu table as JSON, into the `backups` dataset. A fourth
container runs it once a day; no forwarded port reaches it.
`games/tools/copy-supabase.test.mjs` runs each case in `npm run check`.

1. In TrueNAS, open **Datasets**, choose `storage`, then **Add Dataset**,
   name it `backups` with the **SMB** preset, and leave **Create SMB Share**
   on. Then in **Shares**, open the `backups` share's **Edit**, then
   **Advanced Options**, and tick **Export Read Only**, so a Mac reads the
   copy and never changes it.
2. Open **Data Protection**, then **Periodic Snapshot Tasks**, then **Add**:
   the dataset `storage/backups`, daily, kept for 30 days. Add a second,
   monthly, kept for a year. The snapshots are the dated copies.
3. In TrueNAS, open **Apps**, the `games` app, then **Edit**. Add this
   service beside the others, with the scan's secret key in place of `KEY`,
   and **Save**. Write `&supabase ` before the key on the scan's
   `SUPABASE_KEY` line and `*supabase` in place of `KEY`, and the key is
   never typed twice.

```yaml
  backup:
    image: node:24-alpine
    restart: unless-stopped
    command: >-
      sh -c 'while true; do
      wget -qO /tmp/copy-supabase.mjs https://ruxio.net/games/tools/copy-supabase.mjs
      && node /tmp/copy-supabase.mjs; sleep 86400; done'
    environment:
      BACKUPS: /backups
      SUPABASE_KEY: KEY
    volumes:
      - /mnt/storage/backups:/backups
    tmpfs:
      - /tmp
    cap_drop:
      - ALL
```

The app's **Logs** print one line a run: how many files it copied, how many
were the same, how many it removed and how many failed. A run that finishes
writes its time and those counts to `emu_scan`, and Saves and Status say
when the copy is more than two days old or left a file uncopied. A first run copies
about 9,000 files, 8 GB, most of them the scan's pictures.

### Putting a save back from the copy

A carried save is at `owner/saves/<system>/` under its game's own name, and a
Mac's settings at `owner/settings/<Mac>/<emulator>/`; another account's are
in a folder of its login, as the Account page shows it, in place of `owner`. Copy the file into the
emulator's own folder on the Mac, as the Emulators page names it, with the
emulator closed. A settings file names the Mac's home folder `~`, as the
helper carried it, so each `~/` in it becomes that Mac's home folder, the
one named for its user under `/Users`, before the emulator reads it. The
notes on each game are in the `emu_notes` file of the copy's `tables`
folder.

## Organizing the collection

`games/tools/organize-roms.mjs` writes to the games, so it runs in a
container of its own, added for one run and removed after, apart from the
scan, which mounts them read-only; it reads the scan's `scan-cache` and
takes `chdman` from Debian's `mame-tools`. Run it only between scans, as a
game renamed while the scan reads would spoil it.

1. In TrueNAS, open **Apps**, the `games` app, then **Edit**. Add this
   service beside the others, and **Save**. It writes what it would do to
   `organize-roms.log` in the share, and changes nothing.

```yaml
  organize:
    image: node:24-slim
    restart: "no"
    command: >-
      sh -c 'apt-get update -qq && apt-get install -y -qq mame-tools curl > /dev/null
      && mkdir -p /tmp/games/tools && cd /tmp/games
      && curl -fsSo tools/organize-roms.mjs https://ruxio.net/games/tools/organize-roms.mjs
      && curl -fsSo scan.js https://ruxio.net/games/scan.js
      && curl -fsSo emulators.json https://ruxio.net/games/emulators.json
      && node tools/organize-roms.mjs /games > /games/organize-roms.log 2>&1;
      echo exit $$? >> /games/organize-roms.log'
    environment:
      CACHE: /cache
    volumes:
      - /mnt/storage/games:/games
      - scan-cache:/cache
```

2. Read `organize-roms.log`. To do what it lists, **Edit** again, write
   ` --yes` after `/games` in the `node` line, and **Save**; the log then
   says what it made, renamed and moved to `to-delete`.
3. **Edit** once more, take the `organize` service out, **Save**, and delete
   `organize-roms.log`. The save restarts the scan, which describes the
   collection as it now is.

## The T7's copy of the games

Until a second drive mirrors the pool, the T7 holds a copy of the `games`
and `cloud` shares. With both shares open in Finder and the T7 plugged into
a Mac, this copies what is new or changed and deletes nothing:

```sh
rsync -rlt --exclude='.DS_Store' --exclude='._*' /Volumes/games/ "/Volumes/Sergio's T7 Shield/emulation/" && rsync -rlt --exclude='.DS_Store' --exclude='._*' /Volumes/cloud/ "/Volumes/Sergio's T7 Shield/cloud/"
```
