/* ==========================================================================
   data.js — who is playing, and where puzzles and results are kept
   --------------------------------------------------------------------------
   A PLAYER is an account that can open Pixels. /funnel.js opens these pages
   to nobody else, and the player is made the first time the account comes.

   Nobody but the owner reads a table. Everything a player does goes through
   database functions that first find the player from the log-in:
   `pixels_me`, `pixels_puzzles`, `pixels_results`, `pixels_days`,
   `pixels_record`, `pixels_record_day`, `pixels_board`,
   `pixels_set_picture`, `pixels_set_gear`, `pixels_rename`,
   `pixels_use_fairy`, `pixels_people`, `pixels_friend_offer`,
   `pixels_add_friend`, `pixels_unfriend`, `pixels_renew_invite`, and for a
   player's own puzzles and rifts `pixels_mine`, `pixels_keep_puzzle`,
   `pixels_drop_puzzle`, `pixels_name_my_level`, `pixels_publish_my_level`
   and `pixels_delete_my_level`. A friend link is `?join=` and a player's own
   code, and whoever opens it is asked before the two are made friends.
   `results` gives a Map of puzzle id to { seconds } and `days` a Map
   of day to the same; `record` and `recordDay` keep the shorter time, and
   `board` gives a day's ranking and the all-time one. The client is
   /account.js's.

   `enter()` is what a page calls first: it gives the player, or asks one who
   opened a friend link whether to add its sharer.
   `me` gives the player with their picture and how many sprites they have
   found, and `setPicture` and `rename` change their own picture and username.

   `list` is what a player is sent, for every account, the owner's too: no
   hidden category, no puzzle that is off, none in no category.

   THE OWNER makes and edits puzzles and sees the players, by the tables'
   own rules: `all`, which is every puzzle there is, `save`, `remove`,
   `setOff`, `move`, `setTheme`, `setHidden`, `orderLevels`, `removeLevel`,
   `players`, `share`, `renamePlayer` and `removePlayer`. `move` and `remove`
   take one id or several. A puzzle with no `level` is in no
   category, and no player is sent it.

   THE LOCAL PREVIEW, `npm run serve` on :8640, has no log-in, so there the
   same calls read and write this browser's storage instead, starting from
   STARTERS, the owner's among them but for the players. Only that address
   does: anywhere else, no client is an error.

   Every value from the database is written with textContent by the pages.
   ========================================================================== */
(() => {
  'use strict';

  // The first category of nine, invented for the game. Each is solvable by logic alone.
  const STARTERS = [
    ['Heart', '..........|.##....##.|####..####|##########|##########|.########.|..######..|...####...|....##....|..........'],
    ['House', '....##....|...####...|..######..|.########.|##########|.#......#.|.#.##...#.|.#.##.###.|.#....###.|.########.'],
    ['Tree', '....##....|...####...|..######..|.########.|..######..|.########.|##########|....##....|....##....|...####...'],
    ['Fish', '..........|...####...|.#######.#|###.######|##########|.#######.#|...####...|..........|..........|..........'],
    ['Star', '....##....|....##....|...####...|##########|.########.|..######..|..######..|.###..###.|.##....##.|.#......#.'],
    ['Mushroom', '...####...|.########.|##..##..##|##########|#.##..##.#|..........|...####...|...#..#...|...#..#...|...####...'],
    ['Boat', '....#.....|....##....|....###...|....####..|....#####.|....#.....|##########|.########.|..######..|..........'],
    ['Cup', '..#..#....|...#..#...|..#..#....|..........|########..|#######.#.|#######..#|#######.#.|.#####....|..........'],
    ['Umbrella', '....##....|..######..|.########.|##########|#.#.##.#.#|....##....|....##....|....##....|.#..##....|..###.....'],
  ].map(([name, rows]) => ({ name, squares: rows.replace(/\|/g, '').replace(/#/g, '1').replace(/\./g, '0') }));

  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && location.port !== '8641';
  const client = window.Rux?.account?.client ?? null;

  // -- the local preview, in this browser -----------------------------------
  const KEY = 'pixels-preview';
  const read = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (saved) return saved;
    } catch { /* storage refused; start fresh */ }
    const t = Date.now();
    return {
      puzzles: STARTERS.map((p, i) => ({ id: `p-${i + 1}`, ...p, width: 10, height: 10, level: 1, colours: null, created_at: new Date(t + i * 1000).toISOString() })),
      results: {},
      days: {},
      levels: [],
    };
  };
  // A category's row in the preview, made the first time it is written.
  const levelRow = (db, level) => {
    db.levels ||= [];
    let row = db.levels.find(l => l.level === level);
    if (!row) db.levels.push(row = { level, name: null, hidden: false });
    return row;
  };
  // A result as the pages hold it; one in storage may be a bare time.
  const kept = r => (r == null ? null : { seconds: typeof r === 'number' ? r : r.seconds });
  // The better of two results: the shorter time.
  const better = (was, seconds) => ({ seconds: Math.min(seconds, was?.seconds ?? seconds) });
  const write = db => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* preview only */ } };
  // The preview's fairies, counted as the database counts them: three, and
  // three for each rift that is shown with every puzzle of it that is on
  // solved, less those used.
  const fairiesOf = db => {
    const rifts = new Map();
    db.puzzles.forEach(p => {
      const level = p.level === undefined ? 1 : p.level;
      if (p.day || level == null || p.off || (db.levels || []).find(l => l.level === level)?.hidden) return;
      rifts.set(level, (rifts.get(level) ?? true) && p.id in db.results);
    });
    return Math.max(0, 3 + 3 * [...rifts.values()].filter(Boolean).length - (db.fairiesUsed || 0));
  };
  const preview = {
    // A puzzle kept before levels and sizes were is ten a side, in level 1.
    // Each comes as the database sends the owner's: with its category's
    // name as `theme`, whether the category is hidden, and its own switch.
    async all() {
      const db = read();
      return db.puzzles.map(p => ({ width: 10, height: 10, level: 1, colours: null, ...p })).map(p => {
        const row = (db.levels || []).find(l => l.level === p.level);
        return { ...p, off: !!p.off, theme: row?.name ?? null, hidden: !!row?.hidden };
      });
    },
    // What a player is sent, as the database's function chooses it, with
    // neither switch: a day's puzzle within a day of today, and of the rest
    // those that are on, in a category, and whose category is not hidden.
    async list() {
      const near = day => Math.abs(new Date(`${day}T12:00`) - new Date().setHours(12, 0, 0, 0)) <= 864e5;
      return (await this.all()).filter(p => (p.day ? near(p.day) : p.level != null && !p.off && !p.hidden))
        .map(({ off, hidden, ...p }) => p);
    },
    async days() { return new Map(Object.entries(read().days || {})); },
    async recordDay(day, seconds) {
      const db = read();
      db.days ||= {};
      const was = kept(db.days[day]);
      db.days[day] = better(was, seconds);
      write(db);
      return { best: db.days[day].seconds, isNew: !was || seconds < was.seconds };
    },
    async results() {
      return new Map(Object.entries(read().results).map(([id, r]) => [id, kept(r)]));
    },
    async save({ id, name, squares, width, height, level, colours, day, off }) {
      const db = read();
      if (id) {
        const p = db.puzzles.find(q => q.id === id);
        if (p.squares !== squares) delete db.results[id];
        Object.assign(p, { name, squares, width, height, level, colours, day, off: !!off });
        write(db);
        return p;
      }
      const p = { id: `p-${Date.now()}`, name, squares, width, height, level, colours, day, off: !!off, created_at: new Date().toISOString() };
      db.puzzles.push(p);
      write(db);
      return p;
    },
    // The owner's, as the database's are, further down.
    async setOff(id, off) {
      const db = read();
      db.puzzles.find(p => p.id === id).off = off;
      write(db);
    },
    async move(ids, level, off) {
      const db = read(), these = [].concat(ids);
      db.puzzles.forEach(p => { if (these.includes(p.id)) Object.assign(p, { level, off: !!off }); });
      write(db);
    },
    async setTheme(width, level, name) {
      const db = read();
      levelRow(db, level).name = name || null;
      write(db);
    },
    async setHidden(width, level, hidden) {
      const db = read();
      levelRow(db, level).hidden = hidden;
      write(db);
    },
    async orderLevels(width, levels) {
      const db = read(), place = n => levels.indexOf(n) + 1;
      db.puzzles.forEach(p => { if (!p.day && p.level !== null) p.level = place(p.level ?? 1); });
      (db.levels || []).forEach(l => { l.level = place(l.level); });
      write(db);
    },
    async removeLevel(width, level) {
      const db = read(), after = n => (n === level ? null : n > level ? n - 1 : n);
      db.puzzles.forEach(p => { if (!p.day && p.level !== null) p.level = after(p.level ?? 1); });
      db.levels = (db.levels || []).filter(l => l.level !== level);
      db.levels.forEach(l => { l.level = after(l.level); });
      write(db);
    },
    async remove(ids) {
      const db = read(), these = [].concat(ids);
      db.puzzles = db.puzzles.filter(p => !these.includes(p.id));
      these.forEach(id => { delete db.results[id]; });
      write(db);
    },
    async record(id, seconds) {
      const db = read();
      const was = kept(db.results[id]);
      db.results[id] = better(was, seconds);
      write(db);
      return { best: db.results[id].seconds, isNew: !was || seconds < was.seconds };
    },
    // The preview has one player, so its boards hold one row.
    async me() {
      const db = read();
      return { id: 'preview', name: 'Preview', picture: null, colours: null, code: 'preview', ...db.me, found: Object.keys(db.results).length, fairies: fairiesOf(db) };
    },
    async useFairy() {
      const db = read();
      if (fairiesOf(db) < 1) return { error: 'none', fairies: 0 };
      db.fairiesUsed = (db.fairiesUsed || 0) + 1;
      write(db);
      return { fairies: fairiesOf(db) };
    },
    // The preview has nobody else in it.
    async people() { return []; },
    async unfriend() {},
    async renewInvite() { return this.me(); },
    // The character's colours and the player's drawings of its armour.
    async setGear(gear) {
      const db = read();
      db.me = { ...db.me, gear };
      write(db);
      return this.me();
    },
    async setPicture(squares, colours) {
      const db = read();
      db.me = { ...db.me, picture: squares, colours: squares ? colours : null };
      write(db);
      return this.me();
    },
    async rename(name) {
      const db = read();
      db.me = { ...db.me, name: name.trim() };
      write(db);
      return this.me();
    },
    async board(day) {
      const db = read(), mine = Object.values(db.results), days = Object.values(db.days || {});
      const today = kept((db.days || {})[day]);
      return {
        today: today ? [{ name: 'Preview', seconds: today.seconds, me: true }] : [],
        all: [{ name: 'Preview', solved: mine.length, days: days.length, me: true }],
      };
    },
  };

  // -- who is playing ---------------------------------------------------------
  const access = window.Rux?.access;
  const user = access?.storedUser() ?? null;
  // A friend link's code, from the address; `forget` takes it out of there.
  const code = new URLSearchParams(location.search).get('join') || '';
  const forget = () => {
    const rest = new URLSearchParams(location.search);
    rest.delete('join');
    history.replaceState(history.state, '', location.pathname + (String(rest) ? `?${rest}` : '') + location.hash);
  };

  // The owner: the local preview is whoever runs it.
  const owner = client ? !!access?.accessOf(user).owner : local;

  // -- the database -----------------------------------------------------------
  const fail = error => { if (error) throw error; };
  const call = async (name, args) => {
    const { data, error } = await client.rpc(name, args);
    fail(error);
    return data;
  };
  // A player's own function. Each takes a `p_key`, which finds no player
  // here, since the log-in is what does.
  const ask = (name, args) => call(name, { p_key: null, ...args });
  // A puzzle's row as the pages hold it: the table's `hidden` is the puzzle's
  // own switch, which they call `off`, since `hidden` is its category's.
  const own = ({ hidden, ...row }) => ({ ...row, off: !!hidden });
  const cloud = client && {
    async me() {
      const me = await ask('pixels_me');
      if (!me) throw new Error('no player');
      return me;
    },
    // The player's own picture, squares and an ink for each or none; no
    // squares takes it away. And their own username, which may be taken.
    async setPicture(squares, colours) {
      return ask('pixels_set_picture', { p_squares: squares, p_colours: colours });
    },
    // The player's own character: its skin's and its eyes' ink and their
    // drawing of each piece of armour, or none to set it all back.
    async setGear(gear) { return ask('pixels_set_gear', { p_gear: gear }); },
    // Spends one of the player's fairies, if there is one: `fairies` is how
    // many are left, with `error` where there was none to spend.
    async useFairy() { return ask('pixels_use_fairy'); },
    // The player's friends, and nobody else. `friendOffer` says whose a
    // friend link's code is, `addFriend` makes the two friends both ways and
    // `unfriend` ends it both ways. A new code closes the old link.
    async people() { return ask('pixels_people'); },
    async friendOffer(code) { return ask('pixels_friend_offer', { p_code: code }); },
    async addFriend(code) { return ask('pixels_add_friend', { p_code: code }); },
    async unfriend(id) { await ask('pixels_unfriend', { p_friend: id }); },
    async renewInvite() { return ask('pixels_renew_invite'); },
    /* A PLAYER'S OWN PUZZLES AND RIFTS, by the names the owner's have, so
       the Pixelator saves either. `mine` is everything of the player's:
       their puzzles, each with its rift's name, whether the
       rift is hidden and whether the puzzle is off, and who has solved how
       much of each rift. A new puzzle in a rift already published is saved
       off, and publishing a rift switches all of its puzzles on. A save the
       database turns down for a full rift or a sixth rift throws with
       `refused` saying which. The owner has rifts of this kind too, apart
       from the ones every player is sent, and is held to no limit on them. */
    own: {
      async mine() { return ask('pixels_mine'); },
      async all() {
        const got = await this.mine();
        if (!got) throw new Error('no player');
        return got.puzzles.map(p => ({ ...p, day: null, off: !!p.off }));
      },
      async save({ id, name, squares, width, level, colours }) {
        const row = await ask('pixels_keep_puzzle', {
          p_id: id || null, p_name: name, p_squares: squares, p_width: width, p_level: level, p_colours: colours || null,
        });
        if (row.error) throw Object.assign(new Error(row.error), { refused: row.error });
        return { ...row, day: null, off: !!row.off };
      },
      async remove(id) { await ask('pixels_drop_puzzle', { p_id: id }); },
      // A rift just started is hidden by the database, so there is nothing to do.
      async setHidden() {},
      async setTheme(width, level, name) {
        await ask('pixels_name_my_level', { p_width: width, p_level: level, p_name: name || null });
      },
      async publish(width, level, on) {
        return ask('pixels_publish_my_level', { p_width: width, p_level: level, p_on: on });
      },
      async removeLevel(width, level) {
        await ask('pixels_delete_my_level', { p_width: width, p_level: level });
      },
    },
    async rename(name) {
      return ask('pixels_rename', { p_name: name });
    },
    // What a player is sent, the owner too: the puzzles of the levels the
    // owner has not hidden, but for those switched off or in no category,
    // and the day's puzzle. Each comes with its level's theme, if the level
    // has one.
    async list() { return ask('pixels_puzzles'); },
    // The owner reads the tables, which hold every puzzle: the hidden
    // levels' and the days to come too. Each comes with its level's theme,
    // whether the level is hidden, as `hidden`, and whether the puzzle
    // itself is switched off, as `off`.
    async all() {
      const [puzzles, levels, picks] = await Promise.all([
        client.from('pixels_puzzles').select('id, name, squares, width, height, level, colours, created_at, day, hidden').is('maker', null).order('created_at').order('id'),
        client.from('pixels_levels').select('id, level, name, hidden, audience').is('maker', null),
        client.from('pixels_level_players').select('level_id, player_id'),
      ]);
      fail(puzzles.error);
      fail(levels.error);
      fail(picks.error);
      const of = p => levels.data.find(l => l.level === p.level);
      const picked = l => (l?.audience === 'picked' ? picks.data.filter(k => k.level_id === l.id).map(k => k.player_id) : []);
      return puzzles.data.map(p => ({ ...own(p), theme: of(p)?.name ?? null, hidden: !!of(p)?.hidden, picked: picked(of(p)) }));
    },
    async results() {
      return new Map((await ask('pixels_results')).map(r => [r.puzzle_id, { seconds: r.best_seconds }]));
    },
    async days() {
      return new Map((await ask('pixels_days')).map(r => [r.day, { seconds: r.seconds }]));
    },
    async record(id, seconds) {
      return ask('pixels_record', { p_puzzle: id, p_seconds: seconds });
    },
    async recordDay(day, seconds) {
      return ask('pixels_record_day', { p_day: day, p_seconds: seconds });
    },
    async board(day) { return ask('pixels_board', { p_day: day }); },

    // The owner's, straight to the tables. `off` saves the puzzle switched
    // off, so no player is sent it.
    async save({ id, name, squares, width, height, level, colours, day, off }) {
      if (id) {
        const { data: before, error: readError } = await client.from('pixels_puzzles').select('squares').eq('id', id).single();
        fail(readError);
        const { data, error } = await client.from('pixels_puzzles')
          .update({ name, squares, width, height, level, colours, day, hidden: !!off, updated_at: new Date().toISOString() }).eq('id', id).select().single();
        fail(error);
        // A redrawn picture is a new puzzle, so everyone's results on it go.
        if (before.squares !== squares) fail((await client.from('pixels_player_results').delete().eq('puzzle_id', id)).error);
        return own(data);
      }
      const { data, error } = await client.from('pixels_puzzles').insert({ name, squares, width, height, level, colours, day, hidden: !!off }).select().single();
      fail(error);
      return own(data);
    },
    async remove(ids) {
      fail((await client.from('pixels_puzzles').delete().in('id', [].concat(ids))).error);
    },
    // Switches one puzzle off, so no player is sent it, or on again.
    async setOff(id, off) {
      fail((await client.from('pixels_puzzles').update({ hidden: off }).eq('id', id)).error);
    },
    // Moves puzzles to another category, or with no level to no category. `off` is their switch once they are there.
    async move(ids, level, off) {
      fail((await client.from('pixels_puzzles').update({ level, hidden: !!off }).in('id', [].concat(ids))).error);
    },
    // A level's theme; an empty name takes it away. Only the name is
    // written, so a hidden level stays hidden. This and the four after it
    // take a board size, which the database's functions no longer read.
    async setTheme(width, level, name) {
      await call('pixels_name_level', { p_width: width, p_level: level, p_name: name || null });
    },
    // Puts the levels in a new order: `levels` is every level number in
    // use, and each becomes its place in the list.
    async orderLevels(width, levels) {
      await call('pixels_order_levels', { p_width: width, p_order: levels });
    },
    // Deletes a category: its puzzles are left in no category, and the
    // categories after it move up one place.
    async removeLevel(width, level) {
      await call('pixels_delete_level', { p_width: width, p_level: level });
    },
    // Hides a level from every player but the owner, or shows it again.
    async setHidden(width, level, hidden) {
      await call('pixels_hide_level', { p_width: width, p_level: level, p_hidden: hidden });
    },
    // Keeps one of the owner's rifts for the players named, or with none
    // named gives it back to everyone.
    async share(width, level, players) {
      await call('pixels_share_level', { p_width: width, p_level: level, p_players: players.length ? players : null });
    },
    // Every player with their results and days.
    async players() {
      const [players, results, days] = await Promise.all([
        client.from('pixels_players').select('id, name, created_at, last_played_at, picture, picture_colours').order('created_at'),
        client.from('pixels_player_results').select('player_id, puzzle_id, best_seconds'),
        client.from('pixels_player_days').select('player_id, day, seconds'),
      ]);
      [players, results, days].forEach(r => fail(r.error));
      return { players: players.data, results: results.data, days: days.data };
    },
    async removePlayer(id) {
      fail((await client.from('pixels_players').delete().eq('id', id)).error);
    },
    // The rifts players have made, each with its maker and how many puzzles
    // it holds. The owner can hide one, which its maker can publish again,
    // or delete it with its puzzles.
    async playerGates() {
      const [levels, puzzles] = await Promise.all([
        client.from('pixels_levels').select('id, level, name, hidden, maker').not('maker', 'is', null).order('level'),
        client.from('pixels_puzzles').select('maker, width, level').not('maker', 'is', null),
      ]);
      fail(levels.error);
      fail(puzzles.error);
      return levels.data.map(l => {
        const own = puzzles.data.filter(p => p.maker === l.maker && p.level === l.level);
        return { ...l, puzzles: own.length, sizes: [...new Set(own.map(p => p.width))].sort((a, b) => a - b) };
      });
    },
    async hideGate(id) {
      fail((await client.from('pixels_levels').update({ hidden: true }).eq('id', id)).error);
    },
    async deleteGate({ id, maker, level }) {
      fail((await client.from('pixels_puzzles').delete().eq('maker', maker).eq('level', level)).error);
      fail((await client.from('pixels_levels').delete().eq('id', id)).error);
    },
    async clearPicture(id) {
      fail((await client.from('pixels_players').update({ picture: null, picture_colours: null }).eq('id', id)).error);
    },
    async renamePlayer(id, name) {
      fail((await client.from('pixels_players').update({ name }).eq('id', id)).error);
    },
  };

  /* WITH NO CONNECTION. What a player is sent, has solved and is, as the
     database last said, is kept in this browser under `pixels-offline`, and
     given back when the database cannot be reached, so a puzzle plays
     offline. A solve the database cannot take is kept under
     `pixels-waiting` and counts as found here at once; it is sent again as
     the page loads and whenever the connection comes back, and one the
     database turns down, not for want of a connection, is dropped.
     `waiting()` says how many there are. */
  if (cloud) {
    const SNAP = 'pixels-offline', QUEUE = 'pixels-waiting';
    const offline = error => !navigator.onLine || /fetch|network|load failed/i.test(String(error?.message || error));
    const snaps = () => { try { return JSON.parse(localStorage.getItem(SNAP) || '{}'); } catch { return {}; } };
    const snap = (name, value) => { try { localStorage.setItem(SNAP, JSON.stringify({ ...snaps(), [name]: value })); } catch { /* not kept for offline */ } };
    const remembered = (name, fn, out = v => v, back = v => v) => async (...args) => {
      try {
        const value = await fn(...args);
        snap(name, out(value));
        return value;
      } catch (error) {
        const kept = snaps();
        if (offline(error) && name in kept) return back(kept[name]);
        throw error;
      }
    };
    const waiting = () => { try { return JSON.parse(localStorage.getItem(QUEUE) || '[]'); } catch { return []; } };
    const wait = list => { try { localStorage.setItem(QUEUE, JSON.stringify(list)); } catch { /* the solve is lost */ } };
    const { me, list, results, days, record, recordDay } = cloud;
    const withWaiting = (map, kind) => {
      waiting().filter(w => w.kind === kind).forEach(w => {
        const was = map.get(w.key);
        if (!was || w.seconds < was.seconds) map.set(w.key, { seconds: w.seconds });
      });
      return map;
    };
    const toList = m => [...m], toMap = a => new Map(a);
    // By the account, so one logging in after another is never drawn as it.
    const ME = `me:${user?.id}`, MINE = `mine:${user?.id}`;
    cloud.me = remembered(ME, me);
    cloud.list = remembered('list', list);
    cloud.results = async () => withWaiting(await remembered('results', results, toList, toMap)(), 'puzzle');
    cloud.days = async () => withWaiting(await remembered('days', days, toList, toMap)(), 'day');
    const later = (kind, fn) => async (at, seconds) => {
      try { return await fn(at, seconds); } catch {
        wait([...waiting(), { kind, key: at, seconds }]);
        return { best: seconds, isNew: true, waiting: true };
      }
    };
    cloud.record = later('puzzle', record);
    cloud.recordDay = later('day', recordDay);
    let sending = false;
    const send = async () => {
      if (sending || !navigator.onLine || !waiting().length) return;
      sending = true;
      for (const w of waiting()) {
        const done = () => wait(waiting().filter(x => !(x.kind === w.kind && x.key === w.key && x.seconds === w.seconds)));
        try {
          await (w.kind === 'day' ? recordDay : record)(w.key, w.seconds);
          done();
        } catch (error) {
          if (offline(error)) break;
          done();
        }
      }
      sending = false;
    };
    addEventListener('online', send);
    setTimeout(send, 2000);
    cloud.waiting = () => waiting().length;
    const { own } = cloud;
    if (own) own.mine = remembered(MINE, own.mine.bind(own));
    /* THE KEPT COPY FIRST. `kept()` is the player, the puzzles they are
       sent, what they have solved, their days and their own rifts, as the
       database last said and this browser kept them, or null where any of
       the first four is not kept yet: a page draws from it at once, so it
       opens on what it showed last time, and again once the database
       answers, where that differs. */
    cloud.kept = () => {
      const kept = snaps(), me = kept[ME];
      if (!me || !kept.list || !kept.results || !kept.days) return null;
      return {
        me,
        list: kept.list,
        results: withWaiting(toMap(kept.results), 'puzzle'),
        days: withWaiting(toMap(kept.days), 'day'),
        mine: kept[MINE] ?? null,
      };
    };
  }

  const store = cloud || (local ? preview : null);

  /* COMING IN. Gives the player. A FRIEND LINK ASKS BEFORE IT ADDS: its code
     names another player who is not a friend yet, so `host` shows their
     picture and username, Add friend and Not now in place of what was there,
     null is given, and the page loads again once it is answered. A code that
     names nobody, the player themself or a friend is dropped without a word. */
  const enter = async host => {
    if (!cloud) return store ? store.me() : null;
    const me = await cloud.me();
    if (!code) return me;
    let offer = null;
    try { offer = await cloud.friendOffer(code); } catch { /* the link can be opened again */ }
    if (!offer || offer.friend) { forget(); return me; }
    const text = (tag, cls, words) => {
      const el = document.createElement(tag);
      el.className = cls;
      el.textContent = words;
      return el;
    };
    const form = document.createElement('form');
    form.className = 'pixels-join rux--stack-vertical rux--stack-scale-6';
    form.noValidate = true;
    const note = text('p', 'pixels-join-note', '');
    note.setAttribute('aria-live', 'polite');
    const keys = document.createElement('div');
    keys.className = 'pixels-link-keys';
    const add = text('button', 'rux--btn rux--btn--primary', 'Add friend'), skip = text('button', 'rux--btn rux--btn--ghost', 'Not now');
    add.type = 'submit';
    skip.type = 'button';
    keys.append(add, skip);
    form.append(window.Pixels.portrait(offer, true), text('h1', 'rux--type-productive-heading-04', `Add ${offer.name} as a friend?`),
      text('p', 'rux--type-body-01', 'Friends see each other\'s username, picture and rifts.'), note, keys);
    const answered = () => { forget(); location.reload(); };
    form.addEventListener('submit', async e => {
      e.preventDefault();
      add.disabled = skip.disabled = true;
      let made;
      try { made = await cloud.addFriend(code); } catch { made = { error: 'lost' }; }
      if (!made.error) { answered(); return; }
      add.disabled = skip.disabled = false;
      note.textContent = made.error === 'word' ? 'This link is no longer open. Ask for a new one.' : 'That did not go through. Try again.';
    });
    skip.addEventListener('click', answered);
    host.replaceChildren(form);
    return null;
  };

  window.Pixels = Object.assign(window.Pixels || {}, {
    data: store,
    preview: !cloud && local,
    owner,
    enter,
  });
})();
