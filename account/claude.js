/* ==========================================================================
   account/claude.js — the Claude key Notes' Ask uses
   --------------------------------------------------------------------------
   For the owner, on /account/ alone, since Notes is ruxio-apps'. It shows
   which key is linked by its last four characters and what Ask has spent this
   month, and links or removes a key. The `notes-ask` Edge Function holds the
   key and checks it with Claude before keeping it; the page sends it once and
   never reads it back. Link and Remove act at once.
   ========================================================================== */
(async () => {
  'use strict';
  const account = window.Rux?.account;
  const part = document.getElementById('acct-claude');
  if (!account || !part) return;

  let session = null;
  try { session = await account.getSession(); } catch { return; }
  if (!session || !window.Rux.access?.accessOf(session.user).owner) return;

  const $ = id => document.getElementById(id);
  const status = $('acct-claude-status');
  const form = $('acct-claude-link').querySelector('form');
  const input = $('acct-claude-key');
  const linkButton = $('acct-claude-save');
  const removeButton = $('acct-claude-remove');

  const REFUSED = {
    refused: 'Claude refused that key. Copy it again from the Claude Console.',
    'no-model': "That key can't use the model Ask needs.",
    'key-shape': "That doesn't look like a Claude API key.",
    unavailable: "Claude couldn't be reached. Try again in a moment.",
  };
  const money = n => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

  // The function's answer, or its error word.
  async function ask(body) {
    try {
      const { data, error } = await account.client.functions.invoke('notes-ask', { body });
      if (!error) return data;
      const said = await error.context?.json?.().catch(() => null);
      return { error: said?.error || 'unavailable' };
    } catch { return { error: 'unavailable' }; }
  }

  function show({ key, spent, limit }) {
    status.textContent = key
      ? `The key ending ${key.end} is linked. Ask in Notes has used ${money(spent)} of ${money(limit)} this month.`
      : 'Link a key to ask questions in Notes.';
    $('acct-claude-link').hidden = Boolean(key);
    $('acct-claude-linked').hidden = !key;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const key = input.value.trim();
    if (!key) { input.focus(); return; }
    linkButton.disabled = true;
    status.textContent = 'Checking the key…';
    const got = await ask({ action: 'link', key });
    linkButton.disabled = false;
    if (got.error) { status.textContent = REFUSED[got.error] ?? REFUSED.unavailable; return; }
    input.value = '';
    show(got);
  });

  removeButton.addEventListener('click', async () => {
    removeButton.disabled = true;
    const got = await ask({ action: 'remove' });
    removeButton.disabled = false;
    if (got.error) { status.textContent = "The key wasn't removed. Try again in a moment."; return; }
    show(got);
  });

  part.hidden = false;
  const got = await ask({ action: 'status' });
  if (got.error) { status.textContent = "The Claude key couldn't be checked. Reload the page to try again."; return; }
  show(got);
})();
