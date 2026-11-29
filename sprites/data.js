/* ==========================================================================
   data.js — what Sprites draws with, the drawing kept in this browser, and
   the library
   --------------------------------------------------------------------------
   PALETTES. Each palette has one home, a JSON file beside what it is for,
   which this fetches and never copies. Sprites' own is sprites/palette.json,
   122 colours in ramps, and leaves free colour open beside it. Every
   palette comes back in one shape: ramps of
   { n, label }, a space, and css(n) to paint a colour with.

   SPRITES P3 is Sprites' own palette made more vivid for a Display P3
   screen, worked out here from palette.json rather than kept beside it.
   Each colour keeps its OKLCH lightness and hue; its chroma grows toward
   P3's edge by the square of how near it stands to sRGB's, so the vivid
   steps gain all the room P3 adds and the muted ramps stay muted. A P3
   drawing's numbers are Display P3 coordinates, not sRGB ones, and its
   colours share their labels with Sprites', which is how a drawing moves
   between the two.

   PRESETS are the sizes the Size window offers. A console is 24 high: a
   home console 36 wide, a handheld as wide as it needs up to 36.

   THE DRAFT is the drawing as it stands, kept on every step in two places.
   The tab's own, in sessionStorage, is what a reload brings back, so two
   tabs each keep the drawing they hold. The browser's, in localStorage, is
   the one drawn last in any tab, and is what a new tab starts from, so a
   closed tab loses nothing. Both are this browser's only; what is meant to
   last is saved into the library.

   THE LIBRARY is the account's: the sprites-library bucket in Supabase,
   which only the owner reads and writes, so every browser that logs in
   opens the same drawings. Each drawing is a 1× PNG under drawings/, by a
   name with no folder, such as nes-logo.png. assigned.json beside them
   says which drawing each element shows, by the element's path. Supabase's
   CDN can answer a read with the copy from before the last write, whatever
   the file's cache headers say, so every read asks at an address never
   asked before and gets what was last written. With no login, as in a local preview, there is no
   library and S.library is null.

   ELEMENTS are the places in an app that show a drawing, each a file the
   app reads. Emu has four sets of them, a folder each: three hold one
   picture for each of Emu's systems, named for the system, its console,
   its logo and its controller;
   the fourth one for each kind of save, named for the word a system calls
   its save, such as cartridge-save, which Save's list shows beside each
   save. The systems and their words are the ones emu/emulators.json names. A drawing is assigned to an element in
   the library, files.js writes the element's file into the checkout, and
   the gallery shows each set whole, with an empty tile where an element
   has no drawing yet. `art` is the name a drawing started from that tile
   is given.
   ========================================================================== */
(() => {
  'use strict';

  const PALETTES = [
    { id: 'sprites', name: 'Sprites', url: '/sprites/palette.json', free: true, space: 'srgb' },
    { id: 'sprites-p3', name: 'Sprites P3', url: '/sprites/palette.json', free: true, space: 'display-p3', vivid: true },
  ];

  const PRESETS = {
    home: { w: 36, h: 24 },
    handheld: { w: 16, h: 24 },
    icon16: { w: 16, h: 16 },
    icon32: { w: 32, h: 32 },
  };

  const hexOf = n => `#${n.toString(16).padStart(6, '0')}`;
  const numOf = hex => parseInt(hex.slice(1), 16);

  // ---- colour: sRGB and Display P3, both on sRGB's curve, and OKLCH ----
  const decode = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const encode = v => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  const times = (m, [r, g, b]) => m.map(row => row[0] * r + row[1] * g + row[2] * b);
  const SRGB_TO_P3 = [[0.8224621, 0.177538, 0], [0.0331941, 0.9668058, 0], [0.0170827, 0.0723974, 0.9105199]];
  const P3_TO_SRGB = [[1.2249401, -0.2249404, 0], [-0.0420569, 1.0420571, 0], [-0.0196376, -0.0786361, 1.0982735]];
  const linOf = n => [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => decode(v / 255));
  const numOfLin = lin => lin.reduce((n, v) => (n << 8) | Math.round(Math.min(1, Math.max(0, encode(v))) * 255), 0);

  // OKLCH from linear sRGB, and back.
  function oklch(lin) {
    const [l, m, s] = times([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]], lin).map(Math.cbrt);
    const [L, a, b] = times([[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]], [l, m, s]);
    return [L, Math.hypot(a, b), Math.atan2(b, a)];
  }
  function linOfOklch(L, C, h) {
    const a = C * Math.cos(h), b = C * Math.sin(h);
    const lms = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map(v => v ** 3);
    return times([[4.0767416621, -3.3077115913, 0.2309699292], [-1.2684380046, 2.6097574011, -0.3413193965], [-0.0041960863, -0.7034186147, 1.707614701]], lms);
  }
  const inside = lin => lin.every(v => v >= -1e-6 && v <= 1 + 1e-6);
  const inSrgb = lin => inside(lin), inP3 = lin => inside(times(SRGB_TO_P3, lin));
  // The most chroma a lightness and hue holds inside a gamut.
  function most(L, h, fits) {
    let lo = 0, hi = 0.5;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (fits(linOfOklch(L, mid, h))) lo = mid; else hi = mid; }
    return lo;
  }
  // A Sprites colour, as Sprites P3's: its chroma grown toward P3's edge.
  function vivid(n) {
    const [L, C, h] = oklch(linOf(n));
    const s = most(L, h, inSrgb), p = most(L, h, inP3);
    const near = s > 0 ? Math.min(1, C / s) : 0;
    return numOfLin(times(SRGB_TO_P3, linOfOklch(L, C + near * near * (p - s), h)));
  }

  // A colour's number from one space into another: exact into P3, clipped into sRGB.
  const convert = (n, from, to) => (n === -1 || from === to ? n
    : numOfLin(times(from === 'srgb' ? SRGB_TO_P3 : P3_TO_SRGB, linOf(n))));
  const cssOf = space => (space === 'srgb' ? hexOf
    : n => `color(display-p3 ${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => +(v / 255).toFixed(4)).join(' ')})`);

  // A palette's ramps, fetched once.
  const loaded = new Map();
  const palette = id => {
    const p = PALETTES.find(x => x.id === id) ?? PALETTES[0];
    if (!loaded.has(p.id)) {
      loaded.set(p.id, fetch(p.url).then(r => {
        if (!r.ok) throw new Error(`${p.url}: ${r.status}`);
        return r.json();
      }).then(json => {
        const ramps = json.ramps.map(r => ({ name: r.name, colours: r.colours.map((hex, i) => ({ n: p.vivid ? vivid(numOf(hex)) : numOf(hex), label: `${r.name} ${i + 1}` })) }));
        const all = new Map(ramps.flatMap(r => r.colours.map(c => [c.n, c])));
        const byLabel = new Map([...all.values()].map(c => [c.label, c.n]));
        return {
          ...p, ramps, css: cssOf(p.space),
          named: n => all.get(n) ?? null,
          has: n => n === -1 || all.has(n),
          // The words a colour is shown with: P3 numbers say so.
          text: n => (p.space === 'srgb' ? hexOf(n) : `P3 ${hexOf(n)}`),
          labelled: label => byLabel.get(label) ?? null,
        };
      }));
    }
    return loaded.get(p.id);
  };

  const DRAFT = 'sprites-draft';
  // The tab's own store first, then the browser's. Reaching for one can
  // throw where storage is blocked, so each is asked for when it is used.
  const STORES = [() => sessionStorage, () => localStorage];
  const draft = {
    load() {
      for (const store of STORES) {
        try {
          const d = JSON.parse(store().getItem(DRAFT) ?? 'null');
          if (d && d.w > 0 && d.h > 0 && d.px?.length === d.w * d.h) return { ...d, px: Int32Array.from(d.px) };
        } catch { /* a blocked or broken store has no draft; the next may */ }
      }
      return null;
    },
    save(d) {
      const text = JSON.stringify({ ...d, px: Array.from(d.px) });
      for (const store of STORES) {
        try { store().setItem(DRAFT, text); } catch { /* a full or blocked store keeps the last draft */ }
      }
    },
  };

  // Emu's sets of elements, each a folder of the checkout.
  const SETS = [
    { name: 'Consoles', folder: 'emu/brand/consoles/', word: 'console' },
    { name: 'Logos', folder: 'emu/brand/logos/', word: 'logo' },
    { name: 'Controllers', folder: 'emu/brand/controllers/', word: 'controller' },
    { name: 'Saves', folder: 'emu/brand/saves/', word: 'icon', of: 'saveWord' },
  ];
  // Emu's systems as its emulators file names them, fetched once.
  let named = null;
  const systems = () => (named ??= fetch('/emu/emulators.json').then(r => {
    if (!r.ok) throw new Error(`/emu/emulators.json: ${r.status}`);
    return r.json();
  }).then(json => json.systems));
  // A system's word as a file name: "Cartridge save" as cartridge-save.
  const fileWord = word => word.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  // Every element, set by set, one for each system, or for each distinct
  // word the systems give where a set names one.
  const elements = async () => {
    const all = await systems();
    return SETS.flatMap(set => [...new Set(Object.entries(all).map(([name, s]) => (set.of ? s[set.of] && fileWord(s[set.of]) : name)).filter(Boolean))]
      .map(name => ({ set: set.name, name, path: `${set.folder}${name}.png`, art: `${name}-${set.word}.png` })));
  };
  // ---- the library ----
  const client = window.Rux?.account?.client ?? null;
  const BUCKET = 'sprites-library', DRAWINGS = 'drawings', ASSIGNED = 'assigned.json';
  const fail = error => { if (error) throw error; };
  const bucket = () => client.storage.from(BUCKET);
  const STORED = { upsert: true, cacheControl: '0' };
  const at = name => `${DRAWINGS}/${name}`;
  // The drawings' names, the last changed first.
  async function names() {
    const { data, error } = await bucket().list(DRAWINGS, { limit: 1000, sortBy: { column: 'updated_at', order: 'desc' } });
    fail(error);
    return data.filter(item => item.id && /\.png$/.test(item.name)).map(item => item.name);
  }
  // A file of the bucket as it stands, at an address the CDN has never served.
  async function fresh(path) {
    const { data: { session } } = await client.auth.getSession();
    const res = await fetch(`${client.storage.url}/object/${BUCKET}/${path}?fresh=${Date.now()}-${Math.random().toString(36).slice(2)}`, {
      headers: { Authorization: `Bearer ${session?.access_token}` }, cache: 'no-store',
    });
    if (!res.ok) throw new Error(`Could not read ${path} from the library: ${res.status}.`);
    return res.blob();
  }
  // A drawing as a file named for it.
  const get = async name => new File([await fresh(at(name))], name, { type: 'image/png' });
  const library = client && {
    names,
    get,
    // Every drawing as { name, file }, the last changed first.
    async list() {
      return Promise.all((await names()).map(async name => ({ name, file: await get(name) })));
    },
    async has(name) { return (await names()).includes(name); },
    // supabase-js sends a Blob as its own type, so the bytes go as a PNG whatever the blob says.
    async put(name, blob) { fail((await bucket().upload(at(name), new Blob([blob], { type: 'image/png' }), { ...STORED, contentType: 'image/png' })).error); },
    async remove(name) { fail((await bucket().remove([at(name)])).error); },
    async copy(from, to) { fail((await bucket().copy(at(from), at(to))).error); },
    // A drawing under another name, the elements that show it following.
    async rename(from, to) {
      fail((await bucket().move(at(from), at(to))).error);
      const map = await library.assigned();
      if (Object.values(map).includes(from)) {
        await library.setAssigned(Object.fromEntries(Object.entries(map).map(([e, art]) => [e, art === from ? to : art])));
      }
    },
    // Each element's drawing's name, by the element's path.
    async assigned() {
      const { data, error } = await bucket().list('', { search: ASSIGNED });
      fail(error);
      if (!data.some(item => item.name === ASSIGNED)) return {};
      return JSON.parse(await (await fresh(ASSIGNED)).text());
    },
    // The record written whole, the elements in order by path.
    async setAssigned(map) {
      const sorted = Object.fromEntries(Object.keys(map).sort().map(k => [k, map[k]]));
      const blob = new Blob([`${JSON.stringify(sorted, null, 2)}\n`], { type: 'application/json' });
      fail((await bucket().upload(ASSIGNED, blob, { ...STORED, contentType: 'application/json' })).error);
    },
  };

  window.Sprites = Object.assign(window.Sprites || {}, { PALETTES, PRESETS, SETS, elements, palette, draft, library, hexOf, numOf, convert, cssOf });
})();
