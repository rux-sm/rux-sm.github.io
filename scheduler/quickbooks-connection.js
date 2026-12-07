// The Settings page's QuickBooks tile: which QuickBooks company is connected,
// when it must be allowed again, and Connect and Disconnect, all through the
// `quickbooks` Edge Function, which alone holds Intuit's keys. Connect leaves
// for Intuit and comes back with ?quickbooks= and what came of it, which is
// said once and taken off the address.
(() => {
  'use strict';

  const box = document.getElementById('scheduler-settings-quickbooks');
  if (!box) return;

  const report = (kind, text) => window.SchedulerToast?.report(kind, text);

  const CAME_BACK = {
    connected: ['success', 'QuickBooks is connected.'],
    declined: ['error', 'QuickBooks was not allowed, so nothing was connected.'],
    expired: ['error', 'That connection took too long or did not start here. Press Connect QuickBooks again.'],
    failed: ['error', "QuickBooks didn't connect. Try again in a moment."],
  };

  const PROBLEMS = {
    'allow-again': 'needs allowing again: press Connect QuickBooks and pick this company.',
    unavailable: "couldn't be reached just now.",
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

  // The function's answer, or its error word: no-key, not-staff, unavailable.
  async function ask(client, body) {
    let r;
    try { r = await client.functions.invoke('quickbooks', { body }); } catch { return { error: 'unavailable' }; }
    if (!r.error) return { data: r.data };
    const said = await r.error.context?.json?.().catch(() => null);
    return { error: said?.error || 'unavailable' };
  }

  function show(client, answer) {
    if (answer.error === 'no-key') {
      box.replaceChildren(para("The Intuit app's keys aren't set in Supabase yet, so QuickBooks can't be connected.", 'rux--form__helper-text'));
      return;
    }
    if (answer.error) {
      box.replaceChildren(para("QuickBooks couldn't be checked. Reload the page to try again.", 'rux--form__helper-text'));
      return;
    }
    const { practice_keys: practiceKeys, connections } = answer.data;
    const rows = connections.map(c => {
      const row = document.createElement('div');
      row.className = 'rux--stack-vertical rux--stack-scale-3';
      const name = `${c.company || `Company ${c.realm}`}${c.practice ? ' (practice)' : ''}`;
      row.append(para(c.problem ? `${name} ${PROBLEMS[c.problem] || PROBLEMS.unavailable}`
        : `${name} is connected. Allow it again by ${day(c.allow_by)}.`));
      const actions = document.createElement('div');
      actions.append(button('Disconnect', 'rux--btn--ghost', '#m-close', async event => {
        event.currentTarget.disabled = true;
        const got = await ask(client, { action: 'disconnect', realm: c.realm });
        if (got.error) report('error', "QuickBooks didn't disconnect. Try again in a moment.");
        else report('success', `${name} is disconnected.`);
        load(client);
      }));
      row.append(actions);
      return row;
    });
    const help = practiceKeys
      ? "The Intuit app has its practice keys, which reach only Intuit's practice companies, so nothing here writes a trip."
      : 'Connect sends you to Intuit to allow the office’s QuickBooks company, then back here.';
    const connect = document.createElement('div');
    connect.append(button('Connect QuickBooks', 'rux--btn--tertiary', '#m-arrow_forward', async event => {
      event.currentTarget.disabled = true;
      const got = await ask(client, { action: 'connect' });
      if (got.data?.url) { window.location.assign(got.data.url); return; }
      event.currentTarget.disabled = false;
      report('error', "QuickBooks couldn't be reached. Try again in a moment.");
    }));
    box.replaceChildren(...(rows.length ? rows : [para('No QuickBooks company is connected.')]),
      para(help, 'rux--form__helper-text'), connect);
  }

  async function load(client) {
    box.replaceChildren(para('Checking QuickBooks…', 'rux--form__helper-text'));
    show(client, await ask(client, { action: 'status' }));
  }

  // Back from Intuit: say what came of it, open the Office tab, and clear the address.
  const result = new URLSearchParams(window.location.search).get('quickbooks');
  if (result) {
    const said = CAME_BACK[result] || CAME_BACK.failed;
    report(said[0], said[1]);
    document.getElementById('scheduler-settings-tab-office')?.click();
    const url = new URL(window.location.href);
    url.searchParams.delete('quickbooks');
    window.history.replaceState(null, '', url);
  }

  (async () => {
    const account = window.Rux?.account;
    if (!account?.staffProfile) return;
    let staff = null;
    try { staff = await account.staffProfile(); } catch { /* said below */ }
    if (!staff) {
      box.replaceChildren(para('Only staff can connect QuickBooks.', 'rux--form__helper-text'));
      return;
    }
    load(account.client);
  })();
})();
