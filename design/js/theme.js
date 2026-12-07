/* ==========================================================================
   Design — THEME
   --------------------------------------------------------------------------
   Linked in <head>, after the stylesheets and after js/custom-themes.js, and
   does one thing synchronously: reads the profile js/profile.js keeps in
   localStorage and puts its theme on <html> before first paint. Every other
   module runs at the end of the body; this one cannot, because a theme
   applied after paint is a flash of the wrong one.

   THE KEY IS SHARED BY EVERY APP ON THE ORIGIN. rux-sm.github.io serves the
   hub at / and each module under /name/, so they share one localStorage: a
   theme chosen in Notes is the theme the hub opens in. That is the
   consistency §4.13 asks for, and it needs no backend.

   TWO ELEMENTS WEAR THE THEME: <html> for the page, and the shell's own
   zone, the page header, which carries `data-theme` of its own in the
   markup. Carbon's UI-shell-header/style.mdx keeps the shell on one of the
   four IBM themes whatever the page is, and under Carbon's four this file
   keeps that exactly: the header stays g100. A theme ABOVE those four is
   rux's own and is the whole page's, so the header takes it too — with its
   background on the theme's `layer-01`, the raised surface a tile uses, so
   the bar still stands off the page instead of running into it. Geist is the
   exception: its header is the page's own black, parted by a hairline, so
   geist-dark keeps the page's background, and rux-dark with it. rux-100,
   begun as g100's copy, keeps it too, so its bar is g100's. A header
   with no `data-theme` of its own — the kitchen sink's specimens, inside a
   themed sandbox — is left to its sandbox.

   THE MARK IS TWO DRAWINGS, and the bar picks one. brand/logo.svg is gray 10
   and brand/logo-dark.svg the same geometry in gray 100; dressMark() reads
   the bar's own computed background and takes whichever has the higher
   contrast against it. Measuring rather than listing is what makes a theme
   nobody has built yet work: a saved theme's bar colour is not knowable from
   its name. A client's own logo is one file and is never rewritten — only a
   src ending in the mark's own name is.

   apply() RESOLVES THE STORED NAME THROUGH THREE CASES, always in the same
   order and always starting from a clean slate — every --rux-* property
   currently set inline is removed from each element first, so switching AWAY
   from a custom theme never leaves a stale override behind:
     1. It resolves via customThemes.get(id) — wear() applies the theme's own
        base (white for an accent record, the record's own base for a surface
        or theme record), sets data-rux-surface (both layered kinds) and
        data-rux-custom-theme to the id, and sets every validated token
        inline. An inline style beats any stylesheet regardless of selector,
        which is why this needs no compiled CSS anywhere.
     2. It is one of the known literal names — the attribute alone.
     3. It matches the name shape but resolves to nothing — a theme deleted
        elsewhere, or garbage. The stored preference is corrected to the default,
        Gray 110 (so the account panel stops pointing at a ghost id), and
        that is applied.

   THE HEADER IS PARSED AFTER THIS FILE RUNS, so the first apply() cannot
   reach it. watchShell() starts a MutationObserver instead of waiting for
   DOMContentLoaded: its callback is a microtask, which the browser drains
   before it renders, so the shell is dressed before its first paint rather
   than repainted after one.

   Listens for BOTH the cross-tab `storage` event and a same-tab
   `rux:customthemeschange` event (js/custom-themes.js dispatches the
   latter, because `storage` never fires in the tab that made the write) —
   a delete anywhere is corrected everywhere, including the tab that did the
   deleting, and including theme-creator.html itself, which loads this file
   but has no account panel of its own.
   ========================================================================== */

/* BEHAVIOUR: derived · rux's own, not Carbon's: no Carbon page keeps a theme
   preference (the docs site's toggle is a gatsby class). Built on the
   data-theme mechanism css/rux.css compiles, and driven by check-behaviour
   through apply() against a written key. */
(() => {
  'use strict';
  const KEY = 'rux.profile';
  // Where this file was loaded from, read while it runs: the fonts below are
  // found from it, so a page at any depth asks for the same two files.
  const HERE = document.currentScript?.src;
  const NAME = /^[a-z][a-z0-9-]*$/;
  // Carbon's four compiled themes, then the nine css/rux-theme.css adds.
  const CARBON = new Set(['white', 'g10', 'g90', 'g100']);
  // The theme a page ships in its markup, and the one a preference that
  // names nothing falls back to.
  const DEFAULT = 'g110';
  const KNOWN = new Set([...CARBON, 'geist-dark', 'rux-dark', 'rux-100', 'g110', 'ant-dark', 'spotify-dark', 'apple-light', 'apple-dark', 'pixel-dark']);
  // The shell's zone, and the side nav sits inside it, so one element themes
  // both. The attribute is part of the selector on purpose — see the head.
  const SHELL = '.rux--header[data-theme]';

  const read = () => {
    try { const p = JSON.parse(localStorage.getItem(KEY) || 'null'); return p && typeof p === 'object' ? p : null; }
    catch { return null; }
  };

  const zones = () => [document.documentElement, ...document.querySelectorAll(SHELL)];

  // WCAG's own two formulas, on the two fills the mark ships in. They are
  // here rather than imported because this file runs in the head of every
  // page and takes no dependency; it is eight lines of arithmetic.
  const MARK = /(^|\/)logo(-dark)?\.svg$/;
  const channel = v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const luminance = ([r, g, b]) => 0.2126 * channel(r / 255) + 0.7152 * channel(g / 255) + 0.0722 * channel(b / 255);
  const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const LIGHT_MARK = luminance([244, 244, 244]);   // brand/logo.svg, gray 10
  const DARK_MARK = luminance([22, 22, 22]);       // brand/logo-dark.svg, gray 100

  // Reads the bar AFTER wear() has dressed it, so getComputedStyle answers
  // with the theme's own colour rather than the one the markup opened on.
  const dressMark = el => {
    const img = el.querySelector('.rux--header__name img');
    const src = img?.getAttribute('src');
    if (!src || !MARK.test(src)) return;
    const rgb = getComputedStyle(el).backgroundColor.match(/[\d.]+/g)?.slice(0, 3).map(Number);
    if (!rgb || rgb.length < 3) return;
    const bar = luminance(rgb);
    const dark = contrast(DARK_MARK, bar) > contrast(LIGHT_MARK, bar);
    const next = src.replace(MARK, dark ? '$1logo-dark.svg' : '$1logo.svg');
    if (next === src) return;
    // An app that ships only the one drawing gets the one it has, not a
    // broken image: the alternate is picked by name, and nothing in the
    // markup names it, so no gate can tell anyone it is missing.
    img.addEventListener('error', () => img.setAttribute('src', src), { once: true });
    img.setAttribute('src', next);
  };

  // CLEARS WHAT IS ACTUALLY SET, not a list of what could be. Until
  // 2026-09-10 this walked js/custom-themes.js's ALL_OVERRIDE_PROPS — the
  // forty-nine properties either kind of custom theme could name — which
  // worked only for as long as that enumeration stayed complete. §4.17 made
  // every token css/rux.css declares editable, so the enumeration is gone
  // and this reads the element's own inline style instead: exact, no list to
  // fall behind, and it cannot miss a property a newer page wrote.
  //
  // The style declaration is live, so removing while iterating it skips
  // entries — the names are collected first. Only --rux-* is touched;
  // anything else inline is not this module's to clear.
  const clearOverrides = el => {
    const mine = [];
    for (let i = 0; i < el.style.length; i++) {
      const prop = el.style[i];
      if (prop.startsWith('--rux-')) mine.push(prop);
    }
    for (const prop of mine) el.style.removeProperty(prop);
    el.removeAttribute('data-rux-surface');
    el.removeAttribute('data-rux-custom-theme');
  };

  // Puts one resolved theme on one element. A known name is the attribute
  // alone; a custom record is its base plus its own tokens inline.
  const wear = (el, name, custom) => {
    clearOverrides(el);
    if (!custom) { el.dataset.theme = name; return; }
    // `theme` is §4.17's unified kind — a base plus any set of overrides —
    // and carries data-rux-surface for the same reason a `surface` record
    // does: the attribute is what an EXPORTED CSS block's compound selector
    // matches on, and the shell wears the pair too, so an exported theme
    // dropped into a page themes its header as well. The inline properties
    // are what actually paints here, and they beat any stylesheet regardless
    // of selector.
    const layered = custom.kind === 'surface' || custom.kind === 'theme';
    el.dataset.theme = layered ? custom.base : 'white';
    if (layered) el.setAttribute('data-rux-surface', custom.id);
    el.setAttribute('data-rux-custom-theme', custom.id);
    for (const [prop, value] of Object.entries(custom.tokens)) el.style.setProperty(`--rux-${prop}`, value);
  };

  // The shell's zone. Carbon's four keep the g100 bar its markup names, and
  // above them the bar takes the theme's raised surface — `layer-01`, what a
  // tile is drawn on — rather than the page's own background, which would
  // leave the bar and the page one 1px border apart. Geist draws its header on
  // the page's own surface and parts it with a line, so a geist-dark bar, a
  // rux-dark one, or a saved theme built on either, is left on the page's
  // background, and so is rux-100's, which begins as g100's bar,
  // spotify-dark's, whose bar is its black page with no line under it, and
  // g110's, which draws its bar as Gray 100 does, on the page with a line. Set
  // inline because a saved theme writes its own `background` inline too, and this has
  // to beat it; clearOverrides() takes it off again on the next apply().
  const FLAT = new Set(['geist-dark', 'rux-dark', 'rux-100', 'spotify-dark', 'g110']);
  const dressShell = (el, name, custom) => {
    wear(el, name, custom);
    if ((custom || !CARBON.has(name)) && !FLAT.has(el.dataset.theme)) el.style.setProperty('--rux-background', 'var(--rux-layer-01)');
    dressMark(el);
  };

  // GEIST'S OWN FACES, FOR THE THEME THAT WEARS THEM. geist-dark sets its
  // words in Geist Sans (css/rux-overrides.css names the family), and no page
  // links a stylesheet for it: this file already runs in the head of every
  // page before the first paint and already knows the theme, so it writes the
  // two faces and preloads the one every page uses. Every theme but these two
  // asks for nothing; rux-dark wears Plex, as Carbon's own themes do. The face is `swap`, where Plex's is `optional`: someone who
  // picks this theme in the account panel sees it arrive on that page, and
  // the preload keeps every later page from painting in Plex first. Geist
  // Sans is one variable file covering the 400, 500 and 600 the theme uses.
  //
  // WHERE THE FILES COME FROM. Vercel's own, github.com/vercel/geist-font at
  // 10dc7658, `Geist[wght].woff2` and `GeistMono-Regular.woff2`, each cut to
  // Plex's Latin-1 range (assets/fonts/plex.css) plus the arrows and the two
  // comparison signs these pages write, with fontTools:
  //   pyftsubset <file> --unicodes=<the range> --layout-features+=tnum,pnum
  //     --name-IDs='*' --flavor=woff2
  // Every kept character has the outline, the width and the kerning of the
  // published file at every weight; what went is the other alphabets and the
  // stylistic sets no page asks for. A character outside the range falls
  // through to Plex and then the machine's own face, as it does in Plex.
  // Geist is OFL-1.1 and names no reserved font name, so a cut file keeps the
  // name; LICENSE-Geist.txt sits beside them.
  //
  // SILKSCREEN, FOR PIXEL-DARK, the same way. Google Fonts' own,
  // github.com/google/fonts ofl/silkscreen/Silkscreen-Regular.ttf, cut to the
  // same range with the same command. It is drawn on an 8-pixel grid in
  // capitals and has one weight; LICENSE-Silkscreen.txt sits beside it, and
  // it too names no reserved font name.
  const FACES = {
    'geist-dark': [
      ['Geist', '100 900', 'Geist-Variable-Latin1.woff2'],
      ['Geist Mono', '400', 'GeistMono-Regular-Latin1.woff2'],
    ],
    'pixel-dark': [['Silkscreen', '400', 'Silkscreen-Regular-Latin1.woff2']],
  };
  const dressFaces = () => {
    const theme = document.documentElement.dataset.theme, faces = FACES[theme];
    if (!HERE || !faces) return;
    if (document.getElementById(`rux-${theme}-faces`)) return;
    const url = file => new URL(`../assets/fonts/${file}`, HERE).href;
    const preload = document.createElement('link');
    preload.rel = 'preload';
    preload.as = 'font';
    preload.type = 'font/woff2';
    preload.crossOrigin = 'anonymous';
    preload.href = url(faces[0][2]);
    const style = document.createElement('style');
    style.id = `rux-${theme}-faces`;
    style.textContent = faces.map(([family, weight, file]) =>
      `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;src:url('${url(file)}') format('woff2')}`).join('');
    document.head.append(preload, style);
  };

  const resolve = () => {
    const html = document.documentElement;
    const shells = document.querySelectorAll(SHELL);
    // A PAGE MAY LOCK ITS THEME with `data-theme-lock` on <html>, as a game
    // does. It wears that theme whatever the saved one is, and the saved one
    // is left as it is for every other app.
    const lock = html.dataset.themeLock;
    if (lock && KNOWN.has(lock)) {
      wear(html, lock);
      for (const el of shells) dressShell(el, CARBON.has(lock) ? 'g100' : lock);
      return lock;
    }
    const t = read()?.theme;
    if (typeof t !== 'string' || !NAME.test(t)) {
      // No preference: both elements stay on the themes their markup names,
      // Gray 110 on every page, and the bar is dressed for its theme as a
      // saved one would be.
      clearOverrides(html);
      for (const el of shells) dressShell(el, el.dataset.theme);
      return null;
    }

    const custom = window.Rux?.customThemes?.get(t);
    if (custom) {
      wear(html, null, custom);
      for (const el of shells) dressShell(el, null, custom);
      return t;
    }

    if (KNOWN.has(t)) {
      wear(html, t);
      for (const el of shells) dressShell(el, CARBON.has(t) ? 'g100' : t);
      return t;
    }

    // Matched the shape, resolves to nothing: a theme deleted elsewhere, or
    // hand-edited garbage. Correct storage rather than leave the account
    // panel with every radio unchecked.
    const p = read();
    if (p) { try { localStorage.setItem(KEY, JSON.stringify({ ...p, theme: DEFAULT })); } catch { /* best effort */ } }
    wear(html, DEFAULT);
    for (const el of shells) dressShell(el, DEFAULT);
    return DEFAULT;
  };
  const apply = () => {
    const name = resolve();
    dressFaces();
    return name;
  };

  // The header arrives while the parser is still running. Watching for it
  // beats DOMContentLoaded, which is after the browser has had chances to
  // paint; the observer stops at the first header it sees, and at
  // DOMContentLoaded whether one came or not, so a page without a shell
  // leaves nothing running.
  const watchShell = () => {
    if (document.querySelector(SHELL)) return;
    const obs = new MutationObserver(() => {
      if (!document.querySelector(SHELL)) return;
      obs.disconnect();
      apply();
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', () => obs.disconnect(), { once: true });
  };

  apply();
  watchShell();
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === window.Rux?.customThemes?.KEY) apply(); });
  window.addEventListener('rux:customthemeschange', apply);
  window.Rux = window.Rux || {};
  window.Rux.theme = { KEY, read, apply };
})();
