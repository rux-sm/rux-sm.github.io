// The Settings page's Claude tile: the Claude API keys that turn on reading a
// trip's files, the company's and your own, each shown by its last four
// characters with who linked it and when, and Link and Remove, all through
// the `trip-file-reader` Edge Function, which alone holds the keys.
//
// A key is linked for Just me, read with only by the person who linked it and
// seen only by them, or for Everyone at the company. A reading uses your own
// key when you have one, else the company's. Link and Remove act at once and
// never wait for the page's Save; Enter in the key field links, rather than
// saving the page.
(() => {
  'use strict';

  const box = document.getElementById('scheduler-settings-claude');
  if (!box) return;

  const report = (kind, text) => window.SchedulerToast?.report(kind, text);

  const REFUSED = {
    refused: 'Claude refused that key. Copy it again from the Claude Console.',
    'no-model': "That key can't use the model a reading needs.",
    'key-shape': "That doesn't look like a Claude API key.",
    unavailable: "Claude couldn't be reached. Try again in a moment.",
  };

  const para = (text, cls = 'rux--type-body-compact-01') => {
    const p = document.createElement('p');
    p.className = cls;
    p.textContent = text;
    return p;
  };

  const button = (label, kind, icon, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `rux--btn ${kind} rux--btn--sm rux--layout--size-sm`;
    b.textContent = label;
    b.insertAdjacentHTML('beforeend',
      `<svg class="rux--btn__icon" width="16" height="16" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><use href="${icon}"/></svg>`);
    b.addEventListener('click', onClick);
    return b;
  };

  const day = text => new Date(text).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  let client = null;

  // The function's answer, or its error word.
  async function ask(body) {
    let r;
    try { r = await client.functions.invoke('trip-file-reader', { body }); } catch { return { error: 'unavailable' }; }
    if (!r.error) return { data: r.data };
    const said = await r.error.context?.json?.().catch(() => null);
    return { error: said?.error || 'unavailable' };
  }

  // One linked key: what it is, and Remove.
  function keyRow(text, scope, removed) {
    const row = document.createElement('div');
    row.className = 'rux--stack-vertical rux--stack-scale-3';
    row.append(para(text));
    const actions = document.createElement('div');
    actions.append(button('Remove', 'rux--btn--ghost', '#m-close', async event => {
      event.currentTarget.disabled = true;
      const got = await ask({ action: 'remove', scope });
      if (got.error) { report('error', "The key wasn't removed. Try again in a moment."); load(); return; }
      report('success', removed);
      show(got);
    }));
    row.append(actions);
    return row;
  }

  // The key field, who it is for, and Link; `open` the scopes with no key.
  function linkForm(open) {
    const form = document.createElement('div');
    form.className = 'rux--stack-vertical rux--stack-scale-5';

    const item = document.createElement('div');
    item.className = 'rux--form-item rux--text-input-wrapper';
    item.innerHTML = `<label class="rux--label" for="scheduler-settings-claude-key">Claude API key</label>
      <div class="rux--text-input__field-outer-wrapper">
        <div class="rux--text-input__field-wrapper rux--layout--size-md">
          <input id="scheduler-settings-claude-key" class="rux--text-input" type="password" autocomplete="off" spellcheck="false">
        </div>
        <div class="rux--form__helper-text">Make one in the Claude Console under API keys. It's checked before it's kept.</div>
      </div>`;
    const input = item.querySelector('input');

    const group = document.createElement('fieldset');
    group.className = 'rux--radio-button-group rux--radio-button-group--label-right';
    group.innerHTML = '<legend class="rux--label">For</legend>';
    const choices = [['me', 'Just me'], ['company', 'Everyone at the company']].filter(([scope]) => open.includes(scope));
    for (const [scope, label] of choices) {
      const wrap = document.createElement('div');
      wrap.className = 'rux--radio-button-wrapper';
      wrap.innerHTML = `<input id="scheduler-settings-claude-for-${scope}" class="rux--radio-button" type="radio" name="scheduler-settings-claude-for" value="${scope}">
        <label for="scheduler-settings-claude-for-${scope}" class="rux--radio-button__label"><span class="rux--radio-button__appearance"></span><span class="rux--radio-button__label-text">${label}</span></label>`;
      group.append(wrap);
    }
    group.querySelector('input').checked = true;

    const link = async () => {
      const key = input.value.trim();
      if (!key) { input.focus(); return; }
      const scope = group.querySelector('input:checked')?.value;
      linkButton.disabled = true;
      const got = await ask({ action: 'link', scope, key });
      linkButton.disabled = false;
      if (got.error) { report('error', REFUSED[got.error] || REFUSED.unavailable); return; }
      input.value = '';
      report('success', scope === 'company' ? 'The key is linked for everyone at the company.' : 'Your key is linked.');
      show(got);
    };
    const linkButton = button('Link key', 'rux--btn--tertiary', '#m-arrow_forward', link);
    // Enter links the key, and never submits the Settings form around it.
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); link(); } });

    const actions = document.createElement('div');
    actions.append(linkButton);
    form.append(item, group, actions);
    return form;
  }

  function show(answer) {
    if (answer.error) {
      box.replaceChildren(para("The Claude keys couldn't be checked. Reload the page to try again.", 'rux--form__helper-text'));
      return;
    }
    const { company, own } = answer.data;
    const rows = [];
    if (company) rows.push(keyRow(`The company's key, ending ${company.end}, was linked${company.by ? ` by ${company.by}` : ''} on ${day(company.at)}.`,
      'company', "The company's key is removed."));
    if (own) rows.push(keyRow(`Your key, ending ${own.end}, was linked on ${day(own.at)}. Your readings use it.`, 'me', 'Your key is removed.'));
    const open = [...(own ? [] : ['me']), ...(company ? [] : ['company'])];
    const help = company || own ? [] : [para('Link a Claude API key to read itineraries, POs and contracts into a trip.', 'rux--form__helper-text')];
    box.replaceChildren(...rows, ...help, ...(open.length ? [linkForm(open)] : []));
  }

  async function load() {
    box.replaceChildren(para('Checking the Claude keys…', 'rux--form__helper-text'));
    show(await ask({ action: 'status' }));
  }

  (async () => {
    const account = window.Rux?.account;
    if (!account?.staffProfile) return;
    let staff = null;
    try { staff = await account.staffProfile(); } catch { /* said below */ }
    if (!staff) {
      box.replaceChildren(para('Only staff can link a Claude key.', 'rux--form__helper-text'));
      return;
    }
    client = account.client;
    load();
  })();
})();
