// learn.js -- the Learn page's behaviour. A topic is six steps, drawn one screen
// at a time by tools/build-views.mjs. This shows one screen, holds an answer
// back until the reader has written their own, keeps what they wrote in their
// account through data.js, and decides when a topic comes back. On the list and
// on Home it says where each topic stands.
//
// A topic's row holds `answers`, what was written by screen; `due`, the day it
// comes back; `learned_on`; and `progress`: `place`, the screen to open; `marks`,
// had or not for each answer compared; `visit`, the same for the visit under way;
// `returns`, how many visits ended with every answer had; and `retry`, true
// where the last visit left some to ask again.

(function () {
  const ln = window.Rux?.ln;
  const LAST = 6, RETURNS = 2;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  const said = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
  const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const blank = (topic) => ({ topic, answers: {}, progress: {}, due: null, learned_on: null });
  // What was missed the last time it was compared.
  const missed = (row) => Object.entries(row.progress.marks ?? {}).filter(([, m]) => m === 'not').map(([k]) => k);

  // ---- the list, and Home's tile -------------------------------------------------
  const ICON = {
    time: '<svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><use href="#i-time"/></svg>',
    done: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><use href="#i-checkmark--filled"/></svg>',
  };
  function stands(tile, row) {
    if (row.learned_on) return ['learned', `${ICON.done}Learned ${said(row.learned_on)}`];
    if (row.due && row.due > today()) return ['later', `${ICON.time}Back ${said(row.due)}`];
    if (row.due) {
      const three = Array.from({ length: Number(tile.dataset.asks) }, (_, i) => `three/${i}`);
      const n = row.progress.retry ? missed(row).length : three.length + missed(row).filter((k) => !k.startsWith(`${LAST}/`)).length;
      return ['today', `${ICON.time}${count(n, 'question')}`];
    }
    const n = Math.min(parseInt(row.progress.place, 10) || 1, LAST);
    return ['now', `Step ${n} of ${LAST} · ${tile.dataset.steps.split('|')[n - 1]}`];
  }
  const line = (tile, html) => { const el = tile.querySelector('[data-state]'); el.innerHTML = html.startsWith('<svg') ? `<span class="notes-status">${html}</span>` : html; };
  async function list() {
    const groups = document.querySelector('[data-group]'), home = document.querySelector('[data-learn-now]');
    if ((!groups && !home) || !ln) return;
    let rows;
    try {
      if (!(await ln.reader())) return;
      rows = await ln.learning();
    } catch (e) {
      const note = document.querySelector('[data-learn-note]');
      if (note) { note.textContent = 'What you wrote did not load. Reload the page to try again.'; note.hidden = false; }
      return;
    }
    const of = (row) => (groups ? document : home).querySelector(`[data-topic="${CSS.escape(row.topic)}"]`);
    const placed = rows.map((row) => ({ row, tile: of(row) })).filter((x) => x.tile).map((x) => ({ ...x, at: stands(x.tile, x.row) }));
    if (home) {
      // One tile: the topic last studied, or else one that is due.
      const x = placed.find((p) => p.at[0] === 'now') ?? placed.find((p) => p.at[0] === 'today');
      if (x) { line(x.tile, x.at[1]); x.tile.hidden = false; home.hidden = false; }
      return;
    }
    for (const { tile, at } of placed) {
      line(tile, at[1]);
      tile.querySelector('[data-eyebrow]').hidden = at[0] !== 'now';
      document.querySelector(`[data-group="${at[0]}"] .notes-cards`).append(tile);
    }
    for (const g of document.querySelectorAll('[data-group]')) g.hidden = !g.querySelector('[data-topic]');
  }
  list();

  // ---- a topic -------------------------------------------------------------------
  const root = document.querySelector('[data-learn]');
  if (!root) return;
  const topic = root.dataset.learn;
  const all = [...root.querySelectorAll('li[data-key]')], rest = root.querySelector('[data-rest]');
  const by = new Map(all.map((li) => [li.dataset.key, li]));
  const first = all.filter((li) => Number(li.dataset.n) < LAST), three = all.filter((li) => Number(li.dataset.n) === LAST).map((li) => li.dataset.key);
  const card = document.querySelector('[data-card]'), nav = document.querySelector('.notes-nav'), wait = document.querySelector('[data-learn-wait]');
  const prev = nav.querySelector('[data-prev]'), next = nav.querySelector('[data-next]'), note = root.querySelector('[data-learn-note]');
  const confused = root.querySelector('[data-confused]');
  let row = blank(topic), here = null, shown = false;

  // ---- saving: whole, one at a time, the newest last
  let keeps = false, dirty = false, saving = null;
  async function save() {
    dirty = true;
    if (!keeps) return;
    if (saving) return saving;
    saving = (async () => {
      try {
        while (dirty) { dirty = false; await ln.learn(structuredClone(row)); }
        note.textContent = 'Saved';
      } catch (e) {
        dirty = true;
        note.textContent = 'That did not save. Your words are still here, and the next press tries again.';
      }
      saving = null;
    })();
    return saving;
  }
  window.addEventListener('beforeunload', (event) => { if (keeps && dirty) event.preventDefault(); });
  function write() {
    const text = here?.querySelector('[data-mine]')?.value.trim(), key = here?.dataset.key;
    let changed = false;
    if (text && row.answers[key] !== text) { row.answers[key] = text; changed = true; }
    const line = confused.value.trim();
    if ((row.answers.confused ?? '') !== line) { if (line) row.answers.confused = line; else delete row.answers.confused; changed = true; }
    return changed;
  }
  root.addEventListener('change', () => { if (write()) save(); });

  // ---- one screen
  const visiting = () => Boolean(row.due && row.due <= today() && !row.learned_on);
  // What a visit asks: only what was missed last time, or the topic's three
  // questions with anything else still marked Not yet. One already answered in
  // this visit stays in the count.
  const asked = () => {
    const keys = new Set([...missed(row), ...Object.keys(row.progress.visit ?? {}), ...(row.progress.retry ? [] : three)]);
    return all.map((li) => li.dataset.key).filter((k) => keys.has(k));
  };
  const pending = () => asked().filter((k) => !row.progress.visit?.[k]);
  function show(li, answer = false) {
    here = li; shown = answer;
    for (const x of [...all, rest]) x.hidden = x !== li;
    root.hidden = false; nav.hidden = false; card.hidden = true;
    const visit = visiting(), n = visit ? LAST : Number(li.dataset.n);
    const i = visit ? asked().length - pending().length + 1 : Number(li.dataset.i), of = visit ? asked().length : Number(li.dataset.of);
    root.querySelector('[data-bar]').style.transform = `scaleX(${(n - 1 + i / of) / LAST})`;
    root.querySelector('[data-where]').textContent = [`Step ${n} of ${LAST}`, visit ? 'Return' : li.dataset.title, of > 1 && `${i} of ${of}`].filter(Boolean).join(' · ');
    const box = li.querySelector('[data-mine]');
    if (box) {
      if (!answer) box.value = visit ? '' : row.answers[li.dataset.key] ?? '';
      box.closest('.rux--form-item').hidden = answer;
      li.querySelector('[data-before]').hidden = answer;
      li.querySelector('[data-need]').hidden = true;
      for (const el of li.querySelectorAll('[data-after]')) el.hidden = !answer;
      if (answer) li.querySelector('[data-said]').textContent = box.value.trim();
    }
    nav.classList.toggle('notes-nav--even', answer);
    prev.textContent = answer ? 'Not yet' : 'Back';
    next.textContent = answer ? 'I had it' : 'keyed' in li.dataset ? 'Show the answer' : 'run' in li.dataset ? 'I ran it' : 'Next';
    window.scrollTo(0, 0);
  }
  // Nothing to do today: when it comes back, or that it is learned.
  function pause() {
    here = null; shown = false;
    for (const x of all) x.hidden = true;
    rest.hidden = false; root.hidden = false; nav.hidden = false; card.hidden = true;
    const learned = Boolean(row.learned_on), days = learned ? 0 : Math.round((new Date(`${row.due}T00:00`) - new Date(`${today()}T00:00`)) / 864e5);
    root.querySelector('[data-bar]').style.transform = `scaleX(${learned ? 1 : (LAST - 1 + (row.progress.returns ?? 0) / RETURNS) / LAST})`;
    root.querySelector('[data-where]').textContent = `Step ${LAST} of ${LAST} · Return`;
    root.querySelector('[data-rest-do]').textContent = learned ? `You learned ${root.dataset.title}` : days === 1 ? 'Come back tomorrow' : `Come back ${said(row.due)}`;
    root.querySelector('[data-rest-note]').textContent = learned ? `On ${said(row.learned_on)}. Your card keeps what you wrote.`
      : `${count(asked().length, 'question')}, without looking. Waiting is what makes it stick.`;
    nav.classList.remove('notes-nav--even');
    prev.textContent = 'My card'; next.textContent = 'Done';
    window.scrollTo(0, 0);
  }
  function open() {
    if (new URLSearchParams(location.search).has('card')) return void drawCard();
    if (visiting()) return void (pending().length ? show(by.get(pending()[0])) : settle());
    if (row.due || row.learned_on) return void pause();
    show(by.get(row.progress.place) ?? first[0]);
  }
  // Every question of a visit is answered: come back for the missed ones
  // tomorrow, for all of them in a week, or the topic is learned.
  function settle() {
    const p = row.progress, not = Object.values(p.visit ?? {}).includes('not');
    p.visit = {};
    p.retry = not;
    if (not) row.due = inDays(1);
    else {
      p.returns = (p.returns ?? 0) + 1;
      if (p.returns >= RETURNS) { row.due = null; row.learned_on = today(); } else row.due = inDays(7);
    }
    save();
    pause();
  }
  function mark(had) {
    const key = here.dataset.key, p = row.progress, m = had ? 'had' : 'not';
    p.marks = { ...p.marks, [key]: m };
    if (visiting()) {
      p.visit = { ...p.visit, [key]: m };
      if (!pending().length) return void settle();
      save();
      return void show(by.get(pending()[0]));
    }
    on();
  }
  function on() {
    const k = first.indexOf(here) + 1;
    if (k < first.length) { row.progress.place = first[k].dataset.key; save(); return void show(first[k]); }
    row.due = inDays(1);
    save();
    pause();
  }
  next.addEventListener('click', () => {
    if (!here) return void (location.href = 'index.html');
    if (shown) return void mark(true);
    const box = here.querySelector('[data-mine]');
    if (box && !box.value.trim()) { here.querySelector('[data-need]').hidden = false; return void box.focus(); }
    const changed = write();
    if ('keyed' in here.dataset) { if (changed) save(); return void show(here, true); }
    on();
  });
  prev.addEventListener('click', () => {
    if (!here) return void go('?card');
    if (shown) return void mark(false);
    if (write()) save();
    const k = first.indexOf(here);
    if (visiting() || k < 1) return void (location.href = 'index.html');
    row.progress.place = first[k - 1].dataset.key;
    save();
    show(first[k - 1]);
  });

  // ---- my card
  const text = (el) => el.textContent.trim();
  // What was written, in the topic's order; the words to know share one row,
  // and each box of a case is named for the case and what the box asks.
  const written = () => {
    const rows = [];
    for (const li of all) {
      const mine = row.answers[li.dataset.key];
      if (!mine) continue;
      const ask = li.dataset.named ?? text(li.querySelector('[data-ask]'));
      if (li.dataset.title !== 'Words') { rows.push([ask, mine]); continue; }
      const words = rows.find((r) => r[0] === 'My words') ?? rows[rows.push(['My words', []]) - 1];
      words[1].push([ask, mine]);
    }
    if (row.answers.confused) rows.push(['Still confused about', row.answers.confused]);
    return rows;
  };
  function drawCard() {
    const rows = written(), dl = card.querySelector('[data-rows]');
    dl.replaceChildren(...(rows.length ? rows : [['Nothing written yet', 'Your answers gather here as you go.']]).map(([k, v]) => {
      const div = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k;
      if (Array.isArray(v)) for (const [word, mine] of v) { const p = document.createElement('p'), b = document.createElement('b'); b.textContent = word; p.append(b, `: ${mine}`); dd.append(p); }
      else dd.textContent = v;
      div.append(dt, dd);
      return div;
    }));
    card.querySelector('.notes-go').hidden = !rows.length;
    card.querySelector('[data-again-ask]').hidden = true;
    root.hidden = true; nav.hidden = true; card.hidden = false;
    window.scrollTo(0, 0);
  }
  const forClaude = () => [`I am learning ${root.dataset.title} in Infor LN. This is my study card. In plain words, tell me what I have right, what is missing and what is wrong.`,
    ...written().map(([k, v]) => `${k}\n${Array.isArray(v) ? v.map(([w, m]) => `- ${w}: ${m}`).join('\n') : v}`)].join('\n\n');
  const copy = card.querySelector('[data-copy-card]');
  copy.addEventListener('click', async () => {
    const was = 'Copy for Claude';
    try { await navigator.clipboard.writeText(forClaude()); copy.textContent = 'Copied'; } catch (e) { copy.textContent = 'That did not copy'; }
    setTimeout(() => { copy.textContent = was; }, 2000);
  });
  const ask = card.querySelector('[data-again-ask]');
  card.querySelector('[data-again]').addEventListener('click', () => { ask.hidden = false; ask.querySelector('[data-again-no]').focus(); });
  card.querySelector('[data-again-no]').addEventListener('click', () => { ask.hidden = true; });
  card.querySelector('[data-again-yes]').addEventListener('click', async () => {
    const line = ask.querySelector('p');
    try { await saving; if (keeps) await ln.unlearn(topic); } catch (e) { line.textContent = 'That did not clear. Try again.'; return; }
    row = blank(topic); dirty = false; confused.value = ''; note.textContent = '';
    go('?');
  });

  // The card is this page with ?card, so Back in the browser leaves it.
  function go(query) { history.pushState(null, '', query === '?' ? location.pathname : query); open(); }
  document.addEventListener('click', (event) => {
    const a = event.target.closest('a[href^="?"]');
    if (!a || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    if (write()) save();
    go(a.getAttribute('href'));
  });
  window.addEventListener('popstate', open);

  // ---- opening: nothing is kept until what was kept has been read, so a failed
  // read can never write over it.
  async function load() {
    const mine = (await ln.learning()).find((r) => r.topic === topic);
    row = mine ? { ...blank(topic), ...mine } : blank(topic);
    delete row.updated_at;
    confused.value = row.answers.confused ?? '';
  }
  (async () => {
    try {
      if (ln && await ln.reader()) { await load(); keeps = true; }
      else note.textContent = 'Log in to keep what you write.';
    } catch (e) {
      wait.textContent = 'What you wrote did not load. Reload the page to try again.';
      return;
    }
    wait.hidden = true;
    open();
  })();
  // A page left open while the topic moved on elsewhere reads it again.
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { if (write()) save(); return; }
    if (!keeps || dirty || saving) return;
    const before = JSON.stringify([row.progress, row.due]);
    try { await load(); } catch (e) { return; }
    if (JSON.stringify([row.progress, row.due]) !== before) open();
  });
})();
