/* ==========================================================================
   rules.js — the Rules page
   --------------------------------------------------------------------------
   Every rule the household has, in the order they are tried: a line takes
   the first rule whose text its description contains. Each shows what it
   matches, the name, kind and category it gives, and how many saved lines
   contain its text. A rule is added or changed in the side panel, and saving
   sorts every saved line it fits, as every later import will be. Deleting a
   rule leaves the lines it sorted as they are.
   ========================================================================== */
(() => {
  'use strict';

  const C = window.Coins;
  const $ = id => document.getElementById(id);
  if (!C?.data) { C?.notice('Money needs a log-in to read the household.'); return; }

  const KIND = { trade: 'Bought or earned', fee: 'Fee', 'own-transfer': 'Own transfer', 'card-payment': 'Card payment', household: 'Between us' };

  let rules = [], counts = new Map(), household = null, open = null, release = null, opener = null;

  const fail = error => { console.error(error); C.notice(error?.message ? `That did not save: ${error.message}` : 'Money could not reach the household. Try again.'); };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const nice = s => String(s || '').toLowerCase().replace(/(^|[\s/(-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  const gives = r => [r.merchant && `named ${nice(r.merchant)}`, r.kind && KIND[r.kind], r.category].filter(Boolean).join(' · ') || 'Nothing yet';
  const status = text => { $('money-status').textContent = text; $('money-status-wrap').hidden = !text; };

  function draw() {
    $('money-none').hidden = rules.length > 0;
    $('money-count').textContent = rules.length === 1 ? '1 rule' : `${rules.length} rules`;
    $('money-rows').replaceChildren(...rules.map((r, i) => {
      const tr = el('tr', 'money-line'); tr.tabIndex = 0; tr.dataset.id = r.id;
      tr.append(el('td', '', String(i + 1)), el('td', 'money-code', r.match), el('td', '', r.merchant ? nice(r.merchant) : ''),
        el('td', '', r.kind ? KIND[r.kind] : ''), el('td', '', r.category), el('td', 'money-amount', counts.has(r.id) ? String(counts.get(r.id)) : '…'));
      return tr;
    }));
    $('money-list').replaceChildren(...rules.map(r => {
      const li = el('li', 'rux--contained-list-item rux--contained-list-item--clickable');
      const b = el('button', 'rux--contained-list-item__content money-row'); b.type = 'button'; b.dataset.id = r.id;
      const main = el('span', 'money-row__main'); main.append(el('span', 'money-row__title money-code', r.match), el('span', 'money-row__sub', gives(r)));
      const side = el('span', 'money-row__side'); side.append(el('span', 'money-amount', counts.has(r.id) ? `${counts.get(r.id)} lines` : ''));
      b.append(main, side); li.append(b);
      return li;
    }));
    $('money-list-wrap').hidden = !rules.length;
    $('money-table-wrap').hidden = !rules.length;
  }

  // How many lines each rule's text is in, filled in as they arrive.
  async function count() {
    await Promise.all(rules.map(async r => { counts.set(r.id, await C.data.ruleLines(r.match)); draw(); }));
  }

  // ---------- The panel
  const panel = $('money-panel');
  function openRule(id, from) {
    const r = id ? rules.find(x => x.id === id) : null;
    if (id && !r) return;
    open = r; opener = from;
    $('money-panel-title').textContent = r ? r.match : 'Add a rule';
    $('money-r-match').value = r?.match ?? '';
    $('money-r-merchant').value = r?.merchant ? nice(r.merchant) : '';
    $('money-r-kind').value = r?.kind ?? '';
    $('money-r-category').value = r?.category ?? '';
    $('money-r-delete').hidden = !r;
    delete $('money-r-delete').dataset.sure;
    $('money-r-delete').textContent = 'Delete';
    panel.hidden = false;
    panel.classList.add('rux--side-panel--open');
    $('money-r-match').focus();
    release = window.Rux?.overlay?.register({ element: panel, close: () => closePanel(), dismissOn: { outside: true, escape: true } })?.release ?? null;
  }
  function closePanel() {
    if (panel.hidden) return;
    panel.classList.remove('rux--side-panel--open');
    panel.hidden = true;
    release?.(); release = null; open = null;
    opener?.focus?.();
  }
  $('money-panel-close').addEventListener('click', closePanel);
  $('money-r-cancel').addEventListener('click', closePanel);
  $('money-add').addEventListener('click', e => openRule(null, e.currentTarget));

  $('money-r-form').addEventListener('submit', async e => {
    e.preventDefault();
    const match = $('money-r-match').value.trim().toUpperCase();
    if (match.length < 3) return C.notice('A rule needs at least three letters to match.');
    const merchant = $('money-r-merchant').value.trim().toUpperCase(), kind = $('money-r-kind').value || null, category = $('money-r-category').value.trim();
    if (!merchant && !kind && !category) return C.notice('Give the rule a name, a kind or a category to set.');
    const save = $('money-r-save'); save.disabled = true;
    try {
      const { rule, changed } = await C.data.saveRule({
        ...(open ? { id: open.id } : { household_id: household, sort: rules.length }),
        match, merchant, kind, category,
      });
      rules = open ? rules.map(r => r.id === rule.id ? rule : r) : [...rules, rule];
      counts.delete(rule.id);
      C.notice();
      closePanel();
      draw();
      status(`The rule sorted ${changed === 1 ? '1 line' : `${changed} lines`}.`);
      counts.set(rule.id, await C.data.ruleLines(rule.match)); draw();
    } catch (error) { fail(error); }
    save.disabled = false;
  });
  $('money-r-delete').addEventListener('click', async () => {
    const b = $('money-r-delete');
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Delete it; its lines stay sorted'; return; }
    try { await C.data.deleteRule(open.id); rules = rules.filter(r => r.id !== open.id); closePanel(); draw(); status('The rule is deleted. The lines it sorted keep their names and categories.'); }
    catch (error) { fail(error); }
  });

  const pick = e => { const t = e.target.closest('[data-id]'); if (t) openRule(t.dataset.id, t); };
  $('money-rows').addEventListener('click', pick);
  $('money-rows').addEventListener('keydown', e => { if (e.key === 'Enter') pick(e); });
  $('money-list').addEventListener('click', pick);

  (async () => {
    const option = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; return o; };
    $('money-r-kind').replaceChildren(option('', 'Leave as it is'), ...Object.entries(KIND).map(([k, t]) => option(k, t)));
    const [people, list] = await Promise.all([C.data.people(), C.data.rules()]);
    household = people[0]?.household_id;
    rules = list;
    draw();
    await count();
  })().catch(fail);
})();
