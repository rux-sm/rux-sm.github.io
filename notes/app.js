// app.js -- the behaviour of Notes' pages. Each page is complete as
// tools/build-views.mjs wrote it. This picks a task page's view and walks
// Guided one step at a time, keeps where the reader stopped in this browser
// and offers it back on Home, keeps the values a reader writes down, reads
// search.json for search.html, and reads a step aloud. For the owner, logged in, data.js adds two
// things from the database: a screen's or an idea's whole text, and the
// answers given where a step is unconfirmed.

(function () {
  const KEY = 'ln-progress';
  const recall = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch (e) { return {}; } };
  const remember = (change) => { try { localStorage.setItem(KEY, JSON.stringify({ ...recall(), ...change })); } catch (e) { /* a private window keeps nothing */ } };
  const params = () => new URLSearchParams(location.search);
  const phone = () => matchMedia('(max-width: 41.98rem)').matches;
  const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const ln = window.Rux?.ln;
  const commit = document.getElementById('main-content')?.dataset.lnCommit;
  let owner = false;
  const said = new Map();   // "scenario step" -> the last outcome the owner gave

  // ---- The owner: what was confirmed ----------------------------------------
  // A task nobody has walked carries a box under the step in view. The owner
  // answers for that step, and the last answer given for it is the one shown.
  const confirm = document.querySelector('[data-confirm]');
  const stepOf = () => document.querySelector('.notes-steps li[data-ref]:not([hidden])')?.dataset.ref;
  let none = null;
  function box() {
    if (!confirm) return;
    const line = confirm.querySelector('[data-said]');
    none ??= line.textContent;
    const answer = said.get(`${confirm.dataset.confirm} ${stepOf()}`);
    line.textContent = answer === 'matched' ? 'You said it matched.' : answer === 'different' ? 'You said it was different.' : none;
    confirm.querySelector('[data-owner]').hidden = !owner;
    confirm.querySelector('[data-different]').hidden = true;
  }
  async function say(outcome, form) {
    const step = stepOf(), line = confirm.querySelector('[data-said]');
    const buttons = [...confirm.querySelectorAll('button')];
    for (const b of buttons) b.disabled = true;
    try {
      await ln.say({ scenario: confirm.dataset.confirm, step, outcome, commit,
        note: form?.elements.note.value.trim(), file: form?.elements.shot.files[0] });
      said.set(`${confirm.dataset.confirm} ${step}`, outcome);
      if (form) { form.reset(); form.querySelector('[data-file-name]').textContent = 'Add a screenshot'; }
      box();
    } catch (e) {
      line.textContent = 'That did not save. Try again.';
    }
    for (const b of buttons) b.disabled = false;
  }
  // How many steps of one waiting task have an answer.
  const answered = (steps, scenario) => steps.filter((id) => said.has(`${scenario} ${id}`)).length;
  function waiting() {
    for (const li of document.querySelectorAll('[data-wait]')) {
      const steps = li.dataset.steps.split(' '), n = owner ? answered(steps, li.dataset.wait) : 0;
      li.querySelector('[data-answered]').textContent = n === 0 ? '' : n === steps.length ? '· you answered it' : `· ${n} of ${steps.length} answered`;
    }
    const count = document.querySelector('[data-waiting]'), list = document.getElementById('waiting');
    if (count && list && owner) {
      const left = JSON.parse(list.textContent).filter((w) => answered(w.steps, w.scenario) < w.steps.length).length;
      count.textContent = `${left === 1 ? '1 task' : `${left} tasks`} nobody has walked in LN yet`;
      count.closest('a').hidden = left === 0;
    }
  }

  // ---- The owner: a screen's or an idea's whole text ---------------------------
  // Atlas sends it as typed blocks. The opening lines show, and each section
  // waits behind its heading. Nothing in it links out: the page above already
  // names the screens, ideas and tasks that belong with it.
  const token = (t) => {
    switch (t.t) {
      case 'text': return esc(t.v);
      case 'strong': case 'field': case 'chip': return `<span class="notes-t-named">${esc(t.v)}</span>`;
      case 'em': case 'quote': return `<span class="notes-t-said">${esc(t.v)}</span>`;
      case 'literal': case 'status': return `<span class="notes-t-exact">${esc(t.v)}</span>`;
      case 'button': return `<span class="notes-t-press">${esc(t.label)}</span>`;
      case 'path': case 'command': return `<span class="notes-t-route">${t.route.split(' \u2794 ').map((x, i, all) => (i ? '<span class="sep">\u2794</span>' : '') + `<span class="${[i === all.length - 1 && 'dest', x.length <= 32 && 'notes-t-whole'].filter(Boolean).join(' ')}">${esc(x)}</span>`).join('')}</span>`;
      case 'session': return `<span class="notes-t-named">${esc(t.name || t.code)}</span>${t.name ? ` <span class="notes-t-exact">${esc(t.code)}</span>` : ''}`;
      case 'link': return `<span>${esc(t.v)}</span>`;
      case 'gap': return '<span class="notes-t-gap">Not known yet:</span> ';
      default: return esc(t.v ?? '');
    }
  };
  const tokens = (list) => (list ?? []).map(token).join('');
  const LABEL = { note: 'Note', warning: 'Watch out', prerequisite: 'First' };
  const block = (b) => {
    switch (b.kind) {
      case 'prose': case 'source': return `<p${b.kind === 'source' ? ' class="notes-quiet"' : ''}>${tokens(b.tokens)}</p>`;
      case 'list': return `<${b.ordered ? 'ol' : 'ul'} class="notes-full__list">${b.items.map((i) => `<li>${tokens(i.tokens)}</li>`).join('')}</${b.ordered ? 'ol' : 'ul'}>`;
      case 'callout': return `<div class="notes-full__note"><span class="notes-quiet">${LABEL[b.variant] ?? 'Note'}</span>${b.blocks.map(block).join('')}</div>`;
      case 'code': return `<pre class="notes-full__code">${esc(b.text)}</pre>`;
      case 'heading': return `<h4 class="notes-ref__title">${esc(b.title ?? b.text)}</h4>`;
      case 'table': return `<div class="notes-full__rows">${b.rows.map((r) => `<div><b>${tokens(r.cells[0].tokens)}</b>${r.cells.slice(1).map((c, i) =>
        c.text.trim() && c.text.trim() !== '\u2014' ? `<p>${b.columns.length > 2 ? `<span class="notes-quiet">${esc(b.columns[i + 1])}</span> ` : ''}${tokens(c.tokens)}</p>` : '').join('')}</div>`).join('')}</div>`;
      default: return '';
    }
  };
  const ARROW = '<svg class="rux--accordion__arrow" width="16" height="16" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><use href="#i-chevron--right"/></svg>';
  async function full() {
    const el = document.querySelector('[data-full]');
    if (!el || !owner || el.dataset.drawn) return;
    el.dataset.drawn = 'yes';
    try {
      const body = await ln.detail(el.dataset.full);
      if (!body) return;
      el.innerHTML = body.intro.map(block).join('') + `<ul class="rux--accordion rux--accordion--end rux--layout--size-md">${body.topics.map((t) => `
        <li class="rux--accordion__item">
          <button type="button" class="rux--accordion__heading" aria-expanded="false">${ARROW}<div class="rux--accordion__title">${esc(t.title)}</div></button>
          <div class="rux--accordion__wrapper"><div class="rux--accordion__content notes-fold">${t.blocks.map(block).join('')}</div></div>
        </li>`).join('')}</ul>`;
      el.hidden = false;
    } catch (e) {
      delete el.dataset.drawn;
    }
  }

  // ---- a link to a section of a guide's Reference opens that section ---------
  const openRef = () => {
    const item = /^#ref-\d+$/.test(location.hash) && document.querySelector(location.hash);
    if (item && window.Rux?.accordion) { window.Rux.accordion.open(item); item.scrollIntoView(); }
  };
  window.addEventListener('hashchange', openRef);
  openRef();

  // ---- a process: on a phone a task in its summary opens one step at a time,
  // where on a wide screen it scrolls to the task's steps further down.
  if (phone()) for (const a of document.querySelectorAll('.notes-proc__summary a[href^="#task-"]')) {
    const to = document.querySelector(`${a.getAttribute('href')} .notes-proc__task-title a`);
    if (to) a.href = to.getAttribute('href');
  }

  // ---- a task: the Document, or Guided one step at a time ---------------------
  // The screen's shape picks the view: a phone opens Guided, a wide screen the
  // Document, and ?walk=<step> or ?full in the address asks for one by name.
  const guided = document.querySelector('.notes-guided[data-task]');
  if (guided) {
    const steps = [...guided.querySelectorAll('.notes-steps li')];
    const views = [...document.querySelectorAll('[data-view]')];
    const nav = document.querySelector('.notes-nav');
    const show = (view) => { for (const el of views) el.hidden = el.dataset.view !== view; nav.hidden = view !== 'guided'; };
    function walk(k) {
      k = Math.min(Math.max(Number(k) || 1, 1), steps.length);
      show('guided');
      for (const li of steps) li.hidden = Number(li.dataset.k) !== k;
      guided.querySelector('[data-bar]').style.transform = `scaleX(${k / steps.length})`;
      guided.querySelector('[data-where]').textContent = `${k} of ${steps.length}`;
      const prev = nav.querySelector('[data-prev]'), next = nav.querySelector('[data-next]');
      prev.href = k > 1 ? `?walk=${k - 1}` : guided.dataset.processHref;
      next.href = k < steps.length ? `?walk=${k + 1}` : (guided.dataset.nextHref ?? guided.dataset.processHref);
      next.textContent = k < steps.length ? 'Next' : (guided.dataset.nextHref ? 'Next task' : 'Done');
      // Opening a task is not starting it, so the place is kept from step 2,
      // and the last step's Done or Next task forgets it.
      if (k > 1) remember({ last: { href: `do/${guided.dataset.task}.html?walk=${k}`, label: `${guided.dataset.process} · ${guided.dataset.title} · step ${k} of ${steps.length}` } });
      next.onclick = k < steps.length ? null : () => remember({ last: null });
      box();
      window.scrollTo(0, 0);
    }
    const apply = () => { const p = params(); if (p.has('walk')) walk(p.get('walk')); else if (p.has('full') || !phone()) show('full'); else walk(1); };
    // A link that only changes the query stays on this page.
    document.addEventListener('click', (event) => {
      const a = event.target.closest('a[href^="?"]');
      if (!a || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      history.pushState(null, '', a.getAttribute('href'));
      apply();
    });
    window.addEventListener('popstate', apply);
    document.addEventListener('keydown', (event) => {
      if (nav.hidden || event.target.matches('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'ArrowRight') nav.querySelector('[data-next]').click();
      if (event.key === 'ArrowLeft') nav.querySelector('[data-prev]').click();
    });
    // A swipe across a step moves through the task: left for the next step,
    // right for the one before. A mostly vertical drag is a scroll.
    let from = null;
    guided.addEventListener('touchstart', (event) => { const t = event.touches[0]; from = event.touches.length === 1 ? [t.clientX, t.clientY] : null; }, { passive: true });
    guided.addEventListener('touchend', (event) => {
      if (!from || nav.hidden) return;
      const t = event.changedTouches[0], dx = t.clientX - from[0], dy = t.clientY - from[1];
      from = null;
      if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return;
      nav.querySelector(dx < 0 ? '[data-next]' : '[data-prev]').click();
    });
    apply();
  }

  // ---- Guided: the values a reader writes down --------------------------------
  // Each Write down has a box. What is typed is kept in this browser for the
  // run, one pass through a process, and every value of the run is listed
  // under Your values with a button that copies it, until Start a new run.
  // A step that uses one shows it there too, or a link to where it is written.
  const WROTE = 'ln-values';
  const wrote = () => { try { return JSON.parse(localStorage.getItem(WROTE)) ?? {}; } catch (e) { return {}; } };
  const keep = (all) => { try { localStorage.setItem(WROTE, JSON.stringify(all)); } catch (e) { /* a private window keeps nothing */ } };
  const values = document.querySelector('[data-values]');
  if (guided && values) {
    const run = guided.dataset.run, task = guided.dataset.task;
    const boxes = [...guided.querySelectorAll('[data-write]')];
    const order = (v) => [...v.at.split('.').map(Number), Number(v.key.split('/').at(-1))];
    const before = (a, b) => { const x = order(a), y = order(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return (x[i] || 0) - (y[i] || 0); return 0; };
    const copy = (v, label) => `<span class="rux--tooltip rux--icon-tooltip rux--popover-container rux--popover--bottom rux--popover--caret rux--popover--high-contrast"><div class="rux--tooltip-trigger__wrapper"><button type="button" class="rux--copy-btn rux--copy rux--btn rux--btn--md rux--layout--size-md rux--btn--primary rux--btn--icon-only" data-rux-copy="${esc(v)}" aria-label="Copy ${esc(label)}"><svg width="16" height="16" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><use href="#i-copy"/></svg></button></div><span class="rux--popover"><span class="rux--popover-content rux--tooltip-content">Copy</span><span class="rux--popover-caret"></span></span></span>`;
    const draw = () => {
      const list = Object.entries(wrote()[run] ?? {}).map(([key, v]) => ({ key, ...v })).sort(before);
      const item = values.closest('.rux--accordion__item');
      item.hidden = !list.length;
      item.querySelector('.rux--accordion__title').textContent = `Your values · ${list.length}`;
      values.innerHTML = list.map((v) => `<div class="notes-values__row"><span class="notes-quiet">${esc(v.label)} · ${esc(v.at)}</span><span class="notes-copy"><code class="notes-task__code">${esc(v.v)}</code>${copy(v.v, v.label)}</span></div>`).join('');
      const mine = wrote()[run] ?? {};
      for (const row of guided.querySelectorAll('[data-use]')) {
        const v = mine[row.dataset.use];
        row.querySelector('.notes-copy')?.remove();
        row.querySelector('[data-use-missing]').hidden = Boolean(v);
        if (v) row.insertAdjacentHTML('beforeend', `<span class="notes-copy"><code class="notes-task__code">${esc(v.v)}</code>${copy(v.v, v.label)}</span>`);
      }
    };
    const mine = wrote()[run] ?? {};
    for (const box of boxes) box.value = mine[`${task}/${box.dataset.write}`]?.v ?? '';
    guided.addEventListener('input', (event) => {
      const box = event.target.closest('[data-write]');
      if (!box) return;
      const all = wrote(), key = `${task}/${box.dataset.write}`, v = box.value.trim();
      all[run] ??= {};
      if (v) all[run][key] = { label: box.dataset.label, at: box.dataset.at, v };
      else delete all[run][key];
      if (!Object.keys(all[run]).length) delete all[run];
      keep(all);
      draw();
    });
    guided.querySelector('[data-values-clear]').addEventListener('click', () => {
      const all = wrote();
      delete all[run];
      keep(all);
      for (const box of boxes) box.value = '';
      draw();
    });
    draw();
  }

  // ---- Home: offer back the place the reader stopped --------------------------
  const resume = document.querySelector('[data-resume]');
  if (resume) {
    const at = recall().last;
    if (at?.href && at.label) { const a = resume.querySelector('a'); a.href = at.href; a.querySelector('b').textContent = at.label; resume.hidden = false; }
    resume.querySelector('[data-forget]').addEventListener('click', () => { remember({ last: null }); resume.hidden = true; });
  }

  // ---- Search: one file, every result, the matches shown as you type -----------
  // A page the query names comes first, on its own; the rest are grouped by
  // kind, each group showing its first ten and a button for the others.
  const results = document.getElementById('results');
  if (results) {
    const input = document.querySelector('[data-search]'), heading = document.querySelector('[data-count]');
    const KINDS = [['Task', 'Tasks'], ['Process', 'Processes'], ['Problem', 'Problems'], ['Session', 'Sessions'], ['Idea', 'Ideas']];
    let index = [];
    const row = (e, k) => `<li${k >= 10 ? ' hidden' : ''}><span class="notes-quiet">${esc(e.k)}</span><b><a class="rux--link" href="${esc(e.h)}"><span>${e.t}</span></a></b>${e.r ? `<p>${e.r}</p>` : ''}</li>`;
    const more = (n) => n > 10 ? `<button type="button" class="rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm" data-more>Show all ${n}</button>` : '';
    const group = (title, list) => list.length ? `${title ? `<h3 class="notes-ref__title">${title} · ${list.length}</h3>` : ''}<ul class="notes-list">${list.map(row).join('')}</ul>${more(list.length)}` : '';
    results.addEventListener('click', (event) => {
      const button = event.target.closest('[data-more]');
      if (!button) return;
      for (const li of button.previousElementSibling.querySelectorAll('li[hidden]')) li.hidden = false;
      button.remove();
    });
    const draw = () => {
      const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const hits = words.length ? index.filter((e) => words.every((w) => e.x.includes(w))) : [];
      const named = hits.filter((e) => e.n && words.every((w) => e.n.includes(w)));
      const rest = hits.filter((e) => !named.includes(e));
      results.innerHTML = group('', named) + KINDS.map(([k, title]) => group(title, rest.filter((e) => e.k === k))).join('');
      heading.textContent = words.length ? (hits.length === 1 ? '1 result' : `${hits.length} results`) : '';
      heading.hidden = !words.length;
      document.querySelector('[data-clear]').classList.toggle('rux--search-close--hidden', !input.value);
      const url = input.value ? `?q=${encodeURIComponent(input.value)}` : location.pathname;
      history.replaceState(null, '', url);
    };
    input.value = params().get('q') ?? '';
    fetch('search.json').then((r) => r.json()).then((list) => { index = list; draw(); input.focus(); });
    input.addEventListener('input', draw);
    document.addEventListener('submit', (event) => { if (event.target.matches('.notes-find')) { event.preventDefault(); draw(); } });
  }

  // ---- The grid: a map's lines, drawn between its tiles -----------------------------
  // A line leaves a tile's side and enters the next tile's side, turning once
  // in the gap before the tile it reaches. Two tiles in one column are joined
  // top to bottom. A branch is dashed. An idea's picture is drawn the same way.
  const SVG = 'http://www.w3.org/2000/svg';
  document.querySelectorAll('[data-map]').forEach((grid, i) => {
    const edges = JSON.parse(grid.querySelector('[data-edges]').textContent);
    const lines = document.createElementNS(SVG, 'svg');
    lines.setAttribute('class', 'notes-map__lines');
    lines.setAttribute('aria-hidden', 'true');
    grid.append(lines);
    const draw = () => {
      const box = grid.getBoundingClientRect();
      const at = (id) => {
        const r = grid.querySelector(`[data-node="${CSS.escape(id)}"]`).getBoundingClientRect();
        return { l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, b: r.bottom - box.top, cx: r.left - box.left + r.width / 2, cy: r.top - box.top + r.height / 2 };
      };
      lines.innerHTML = `<defs><marker id="notes-map-arrow-${i}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8z"/></marker></defs>`;
      for (const e of edges) {
        const a = at(e.from), b = at(e.to);
        const d = b.l >= a.r ? `M${a.r} ${a.cy}H${b.l - 10}V${b.cy}H${b.l}`
          : b.r <= a.l ? `M${a.l} ${a.cy}H${b.r + 10}V${b.cy}H${b.r}`
          : b.t >= a.b ? `M${a.cx} ${a.b}V${b.t}` : `M${a.cx} ${a.t}V${b.b}`;
        const path = document.createElementNS(SVG, 'path');
        path.setAttribute('d', d);
        if (e.kind === 'branch') path.setAttribute('data-branch', '');
        path.setAttribute('marker-end', `url(#notes-map-arrow-${i})`);
        lines.append(path);
      }
    };
    new ResizeObserver(draw).observe(grid);
    draw();
  });

  // ---- what the reader does anywhere ------------------------------------------------
  document.addEventListener('click', (event) => {
    const el = event.target.closest('a, button');
    if (!el) return;
    if (el.matches('[data-print]')) return void printPage();
    if (el.matches('[data-say]')) {
      if (el.dataset.say === 'matched') return void say('matched');
      const form = confirm.querySelector('[data-different]');
      form.hidden = false;
      return void form.elements.note.focus();
    }
    if (el.matches('[data-clear]')) { const input = el.closest('.rux--search').querySelector('input'); input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); return void input.focus(); }
    if (el.matches('[data-listen]')) {
      event.preventDefault();
      if (!('speechSynthesis' in window)) return;
      const step = document.querySelector('.notes-steps li:not([hidden])');
      if (!step) return;
      speechSynthesis.cancel();
      speechSynthesis.speak(new SpeechSynthesisUtterance(step.innerText.replace(/\s+/g, ' ')));
    }
  });
  document.addEventListener('submit', (event) => {
    if (!event.target.matches('[data-different]')) return;
    event.preventDefault();
    say('different', event.target);
  });
  document.addEventListener('change', (event) => {
    if (event.target.name === 'shot') event.target.closest('label').querySelector('[data-file-name]').textContent = event.target.files[0]?.name ?? 'Add a screenshot';
  });
  // ---- Print: the Document, in the lightest theme, whatever was on screen -------
  // print.css hides the chrome and opens the folds; this puts g10 on the page
  // while it prints, because a dark theme's ink is pale on white paper, and
  // puts back what the screen had. g10 and not white: Carbon writes no rule
  // for white, so a dark page asking for it would keep its own tokens.
  let kept = null;
  window.addEventListener('beforeprint', () => {
    kept = document.documentElement.dataset.theme ?? null;
    document.documentElement.dataset.theme = 'g10';
  });
  window.addEventListener('afterprint', () => {
    if (kept == null) delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = kept;
  });
  // Print prints a copy of this page from a hidden frame, so the swap happens
  // in the copy and the page behind the dialog keeps its theme. The browser's
  // own Print command prints this page, and the swap shows behind its dialog.
  // The copy opens without ?walk, so it opens the Document and moves nobody's
  // place, and it goes when its dialog closes.
  let copy = null;
  function printCopy() {
    if (copy) return;
    const url = new URL(location.href);
    url.searchParams.delete('walk');
    url.hash = '';
    copy = document.createElement('iframe');
    copy.className = 'notes-print-copy';
    copy.tabIndex = -1;
    copy.setAttribute('aria-hidden', 'true');
    copy.addEventListener('load', async () => {
      const win = copy.contentWindow;
      await win.document.fonts.ready;
      await win.lnShotsReady;
      win.addEventListener('afterprint', () => setTimeout(() => { copy.remove(); copy = null; }), { once: true });
      win.print();
    }, { once: true });
    copy.src = url.href;
    document.body.append(copy);
  }
  // A home-screen app on an iPhone has no print sheet: print() there returns
  // having done nothing. So Print opens this page in Safari with ?print, and
  // Safari prints it as it arrives. The flag survives a log-in on the way,
  // which keeps the whole address.
  function printPage() {
    if (!navigator.standalone) return void printCopy();
    const url = new URL(location.href);
    url.searchParams.set('print', '');
    location.href = `x-safari-${url.href}`;
  }
  const asked = new URL(location.href);
  if (asked.searchParams.has('print') && !navigator.standalone) {
    asked.searchParams.delete('print');
    history.replaceState(history.state, '', asked);
    const go = async () => { await window.lnPaperReady; window.print(); };
    if (document.readyState === 'complete') go();
    else window.addEventListener('load', go, { once: true });
  }
  waiting();
  // A reader logged in sees each task's screenshot under its step, so a
  // printed copy carries every picture that could be drawn.
  window.lnShotsReady = (async () => {
    const slots = [...document.querySelectorAll('[data-shot]')];
    if (!slots.length || !ln || !(await ln.reader())) return;
    const urls = await ln.shots([...new Set(slots.map((el) => el.dataset.shot))]);
    await Promise.all(slots.map((el) => new Promise((done) => {
      const url = urls[el.dataset.shot];
      if (!url) return done();
      const img = el.querySelector('img');
      img.addEventListener('load', () => {
        el.hidden = false;
        el.closest('.notes-proc__shot')?.removeAttribute('hidden');
        done();
      }, { once: true });
      img.addEventListener('error', () => done(), { once: true });
      img.src = url;
    })));
  })().catch(() => { /* without the database the page is as it was built */ });
  // The owner's own copy names who prepared it and for whom. Anyone else's
  // keeps the lines empty to write on, and the public page names nobody.
  const CLIENT = 'LN training environment';
  const signed = (async () => {
    if (!ln || !(await ln.owner())) return;
    const who = await window.Rux.account.person();
    for (const el of document.querySelectorAll('[data-paper="by"]')) el.textContent = who?.name ?? '';
    for (const el of document.querySelectorAll('[data-paper="client"]')) el.textContent = CLIENT;
  })().catch(() => { /* without the database the lines stay empty */ });
  // Print waits for both, so the copy is whole when the dialog opens.
  window.lnPaperReady = Promise.all([window.lnShotsReady, signed]);
  // The owner's answers and the private shelf arrive after the page shows.
  ln?.owner().then(async (yes) => {
    if (!yes) return;
    for (const row of await ln.said()) said.set(`${row.scenario} ${row.step}`, row.outcome);
    owner = true;
    for (const el of document.querySelectorAll('[data-owner]')) el.hidden = false;
    box();
    waiting();
    full();
  }).catch(() => { /* without the database the page is as it was built */ });
})();
