---
type: how-to
---

# Filing games on the home server

Two tools write to the games on the server, each in a container of the
`games` app that `games/docs/home-server.md` sets up: one files the games
put in the `new` folder every night, and one puts older games in order.

## The new folder

`games/tools/file-new.mjs` files the games put in the share's `new` folder:
it finds each one's console, checks it against the lists, converts a disc
its emulator wants in another form, and moves it into `roms`, then asks for
a scan. It writes to the games, so it runs in a container of its own, with
no key to Supabase and no port. It runs at 3 a.m. and each time the app
starts. What it cannot file stays in `new`, and Problems says why.
`games/tools/file-new.test.mjs` runs each case in `npm run check`.
Its image is Debian's trixie, whose `chdman` is new enough to make a
PlayStation 2 disc's CHD.

1. In the share, make a folder named `new`, and put libretro's Xbox list,
   `metadat/redump/Microsoft - Xbox.dat` in its `libretro-database` on
   GitHub, in `lists` beside the others.
2. In TrueNAS, open **Apps**, the `games` app, then **Edit**. Make the
   scan's `command` read as `games/docs/home-server.md` has it, add this
   service beside the others, and **Save**. As it stands it changes nothing:
   its **Logs** say what it would do.

```yaml
  new:
    image: node:24-trixie-slim
    restart: unless-stopped
    command: >-
      sh -c 'apt-get update -qq && apt-get install -y -qq mame-tools 7zip curl > /dev/null;
      mkdir -p /tmp/games/tools && cd /tmp/games && while true; do
      curl -fsSo tools/file-new.mjs https://ruxio.net/games/tools/file-new.mjs
      && curl -fsSo tools/convert.mjs https://ruxio.net/games/tools/convert.mjs
      && curl -fsSo scan.js https://ruxio.net/games/scan.js
      && curl -fsSo saves-rules.js https://ruxio.net/games/saves-rules.js
      && node tools/file-new.mjs /games;
      sleep $$(node -e "const n=new Date(),t=new Date(n);t.setHours(3,0,0,0);if(t<=n)t.setDate(t.getDate()+1);console.log(Math.round((t-n)/1000))");
      done'
    environment:
      CACHE: /cache
      TZ: America/Chicago
    volumes:
      - /mnt/storage/games:/games
      - scan-cache:/cache
```

3. Put a game in `new`, **Restart** the app, and read what **Logs** say it
   would do. To turn it on, **Edit** again, write ` --yes` after `/games` in
   the `node` line, and **Save**.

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
    image: node:24-trixie-slim
    restart: "no"
    command: >-
      sh -c 'apt-get update -qq && apt-get install -y -qq mame-tools curl > /dev/null
      && mkdir -p /tmp/games/tools && cd /tmp/games
      && curl -fsSo tools/organize-roms.mjs https://ruxio.net/games/tools/organize-roms.mjs
      && curl -fsSo tools/convert.mjs https://ruxio.net/games/tools/convert.mjs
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
