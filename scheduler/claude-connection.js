// The Settings page's Claude tile: the Claude API keys that turn on reading a
// trip's files and Rux, the company's and your own, each shown by its last
// four characters with who linked it and when, its credit and what is left,
// and Link, Set credit and Remove, all through the `trip-file-reader` Edge
// Function, which alone holds the keys; and Rux's picture.
//
// A key's credit is the amount its owner typed from the Claude Console, less
// what the Scheduler has spent on that key since; the Claude API tells a key
// nothing of its balance, so the Console has the exact figure.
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
  const money = n => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  // A key's credit in words.
  const creditWords = credit => credit
    ? `About ${money(Math.max(credit.left, 0))} of the ${money(credit.amount)} typed on ${day(credit.since)} is left.`
    : 'No credit amount is typed, so the credit left isn\'t shown.';

  // A text field Carbon draws: its label, input and helper line.
  const field = (id, label, type, helper) => {
    const item = document.createElement('div');
    item.className = 'rux--form-item rux--text-input-wrapper';
    item.innerHTML = `<label class="rux--label" for="${id}">${label}</label>
      <div class="rux--text-input__field-outer-wrapper">
        <div class="rux--text-input__field-wrapper rux--layout--size-md">
          <input id="${id}" class="rux--text-input" type="${type}" autocomplete="off" spellcheck="false">
        </div>
        <div class="rux--form__helper-text"></div>
      </div>`;
    item.querySelector('.rux--form__helper-text').textContent = helper;
    return item;
  };

  let client = null;

  // The function's answer, or its error word.
  async function ask(body) {
    let r;
    try { r = await client.functions.invoke('trip-file-reader', { body }); } catch { return { error: 'unavailable' }; }
    if (!r.error) return { data: r.data };
    const said = await r.error.context?.json?.().catch(() => null);
    return { error: said?.error || 'unavailable' };
  }

  // One linked key: what it is, its credit and Set credit, and Remove.
  function keyRow(text, scope, removed, credit) {
    const row = document.createElement('div');
    row.className = 'rux--stack-vertical rux--stack-scale-3';
    row.append(para(text), para(creditWords(credit)));
    const item = field(`scheduler-settings-claude-credit-${scope}`, 'Credit in dollars', 'text',
      'The balance the Claude Console shows. Leave it empty to stop counting.');
    const input = item.querySelector('input');
    input.inputMode = 'decimal';
    input.value = credit ? String(credit.amount) : '';
    const setCredit = async () => {
      setButton.disabled = true;
      const got = await ask({ action: 'credit', scope, credit: input.value.trim() });
      setButton.disabled = false;
      if (got.error) { report('error', got.error === 'credit' ? 'Type the credit as dollars, such as 100.' : "The credit wasn't set. Try again in a moment."); return; }
      report('success', input.value.trim() ? 'The credit is set.' : 'The credit is cleared.');
      show(got);
    };
    const setButton = button('Set credit', 'rux--btn--tertiary', '#m-arrow_forward', setCredit);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); setCredit(); } });
    const actions = document.createElement('div');
    actions.className = 'rux--stack-horizontal rux--stack-scale-3 scheduler-settings-claude__row';
    actions.append(setButton);
    actions.append(button('Remove', 'rux--btn--ghost', '#m-close', async event => {
      event.currentTarget.disabled = true;
      const got = await ask({ action: 'remove', scope });
      if (got.error) { report('error', "The key wasn't removed. Try again in a moment."); load(); return; }
      report('success', removed);
      show(got);
    }));
    row.append(item, actions);
    return row;
  }

  // The key field, who it is for, and Link; `open` the scopes with no key.
  function linkForm(open) {
    const form = document.createElement('div');
    form.className = 'rux--stack-vertical rux--stack-scale-5';

    const item = field('scheduler-settings-claude-key', 'Claude API key', 'password',
      "Make one in the Claude Console under API keys. It's checked before it's kept.");
    const input = item.querySelector('input');
    const creditItem = field('scheduler-settings-claude-credit', 'Credit in dollars (optional)', 'text',
      'The balance the Claude Console shows, to see what is left here.');
    const creditInput = creditItem.querySelector('input');
    creditInput.inputMode = 'decimal';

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
      const got = await ask({ action: 'link', scope, key, ...(creditInput.value.trim() ? { credit: creditInput.value.trim() } : {}) });
      linkButton.disabled = false;
      if (got.error === 'credit') { report('error', 'Type the credit as dollars, such as 100.'); return; }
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
    form.append(item, creditItem, group, actions);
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
      'company', "The company's key is removed.", company.credit));
    if (own) rows.push(keyRow(`Your key, ending ${own.end}, was linked on ${day(own.at)}. Your readings and questions to Rux use it.`, 'me', 'Your key is removed.', own.credit));
    const open = [...(own ? [] : ['me']), ...(company ? [] : ['company'])];
    const help = company || own ? [] : [para('Link a Claude API key to read papers into a trip and to ask Rux in the team chat.', 'rux--form__helper-text')];
    box.replaceChildren(...rows, ...help, ...(open.length ? [linkForm(open)] : []), ruxPicture());
  }

  // Rux's picture, shown on every message from Rux; any staff member changes it.
  const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  let rux = null;
  function ruxPicture() {
    const part = document.createElement('div');
    part.className = 'rux--stack-vertical rux--stack-scale-3';
    part.append(para("Rux's picture", 'rux--label'));
    const line = document.createElement('div');
    line.className = 'rux--stack-horizontal rux--stack-scale-3 scheduler-settings-claude__row';
    const face = document.createElement('span');
    face.className = 'rux--user-avatar rux--user-avatar--lg';
    if (rux) window.Rux.account.drawAvatar(face, { id: rux.id, name: rux.display_name, photoPath: rux.photo_path, colour: rux.avatar_color }, 'lg');
    const file = document.createElement('input');
    file.type = 'file';
    file.accept = PHOTO_TYPES.join(',');
    file.hidden = true;
    file.addEventListener('change', async () => {
      const picked = file.files?.[0];
      file.value = '';
      if (!picked) return;
      if (!PHOTO_TYPES.includes(picked.type)) { report('error', 'Choose a JPEG, PNG, WebP or GIF picture.'); return; }
      if (picked.size > 5 * 1024 * 1024) { report('error', 'Choose a picture under 5 MB.'); return; }
      const ext = (picked.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
      const path = `${rux.id}/photo-${Date.now()}.${ext}`;
      const bucket = client.storage.from('profile-photos');
      const up = await bucket.upload(path, picked, { contentType: picked.type, upsert: false });
      if (up.error) { report('error', "The picture didn't upload. Try again."); return; }
      const set = await client.rpc('set_rux_photo', { path });
      if (set.error) { bucket.remove([path]).catch(() => {}); report('error', "The picture wasn't saved. Try again."); return; }
      // The old file is unused now; one that stays is only left behind.
      if (rux.photo_path) bucket.remove([rux.photo_path]).catch(() => {});
      rux.photo_path = path;
      report('success', "Rux's picture is changed.");
      window.Rux.account.drawAvatar(face, { id: rux.id, name: rux.display_name, photoPath: path, colour: rux.avatar_color }, 'lg');
    });
    line.append(face, file, button('Change picture', 'rux--btn--tertiary', '#m-edit', () => file.click()));
    part.append(line, para('It shows on every message from Rux in the team chat.', 'rux--form__helper-text'));
    if (!rux) part.hidden = true;
    return part;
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
    try {
      const id = (await client.rpc('ruxbot_profile_id')).data;
      if (id) rux = (await client.from('profiles').select('id,display_name,photo_path,avatar_color').eq('id', id).maybeSingle()).data;
    } catch { /* the picture is left out */ }
    load();
  })();
})();
