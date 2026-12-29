// ask.js -- Ask, on the Search page. For the owner, logged in, a button under
// the search box sends what is typed to the notes-ask function, through
// data.js, and draws its answer above the results with the pages it came from.
// Nothing is sent while typing, because each answer costs money. The last few
// questions and answers go along, so the next question may follow on from them;
// Clear starts again.
(async () => {
  'use strict';
  const part = document.querySelector('[data-asks]');
  const ln = window.Rux?.ln;
  if (!part || !ln || !(await ln.owner().catch(() => false))) return;

  const input = document.querySelector('[data-search]');
  const button = part.querySelector('[data-ask]');
  const out = part.querySelector('[data-answer]');
  const HISTORY = 3;
  let asked = [];       // {question, answer}, oldest first
  let turn = 0;         // the question last sent, so a late answer to an older one is dropped

  const FAILED = {
    'no-key': ['Link a Claude key first.', 'Open Account settings', '/account/#acct-claude'],
    'key-refused': ['Claude refused the linked key. Link it again.', 'Open Account settings', '/account/#acct-claude'],
    limit: ["This month's limit is used up. Ask starts again on the 1st."],
    'no-credit': ['The Claude account is out of credit. Add some in the Claude Console.'],
    declined: ["Claude wouldn't answer that one. Try other words."],
    unavailable: ["Claude couldn't be reached. Try again in a moment."],
  };

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const link = (href, text) => {
    const a = el('a', 'rux--link', text);
    a.href = href;
    return a;
  };
  const working = () => {
    const box = el('div', 'rux--inline-loading');
    box.innerHTML = `<div class="rux--inline-loading__animation"><div class="rux--loading rux--loading--small"><svg class="rux--loading__svg" viewBox="0 0 100 100" aria-hidden="true"><circle class="rux--loading__background" cx="50%" cy="50%" r="42"/><circle class="rux--loading__stroke" cx="50%" cy="50%" r="42"/></svg></div></div>`;
    box.append(el('div', 'rux--inline-loading__text', 'Looking in the library'));
    return box;
  };

  // An answer is right until it is marked, and a second press takes that back.
  const notRight = (id) => {
    const b = el('button', 'rux--btn rux--btn--ghost rux--btn--sm rux--layout--size-sm', 'Not right');
    b.type = 'button';
    let wrong = false;
    b.addEventListener('click', async () => {
      b.disabled = true;
      const got = await ln.ask({ action: 'mark', id, wrong: !wrong });
      b.disabled = false;
      if (got.error) { b.textContent = "That wasn't saved. Try again"; return; }
      wrong = got.wrong;
      b.textContent = wrong ? 'Marked not right. Undo' : 'Not right';
    });
    const row = el('div', 'notes-answer__mark');
    row.append(b);
    return row;
  };

  const answered = (question, got) => {
    const box = el('div', 'rux--tile notes-answer__said');
    box.append(el('p', 'notes-quiet', question));
    if (got.error) {
      const [text, label, href] = FAILED[got.error] ?? FAILED.unavailable;
      box.append(el('p', '', text));
      if (href) { const p = el('p'); p.append(link(href, label)); box.append(p); }
      return box;
    }
    if (!got.found) {
      box.append(el('p', '', 'The library has nothing on that yet. The nearest pages are below.'));
      return box;
    }
    box.append(el('p', '', got.answer));
    if (got.links.length) {
      const list = el('ul', 'notes-list');
      for (const { href, title, walked } of got.links) {
        const li = el('li');
        li.append(link(href, title));
        if (walked === false) li.append(el('p', 'notes-quiet', 'Not walked yet'));
        list.append(li);
      }
      box.append(list);
    }
    box.append(notRight(got.id));
    return box;
  };

  const ready = () => { button.disabled = !input.value.trim(); };
  input.addEventListener('input', () => {
    ready();
    if (input.value) return;
    asked = [];
    turn += 1;
    out.replaceChildren();
  });

  button.addEventListener('click', async () => {
    const question = input.value.trim();
    const mine = ++turn;
    button.disabled = true;
    out.replaceChildren(working());
    const got = await ln.ask({ action: 'ask', question, history: asked });
    if (mine !== turn) return;
    out.replaceChildren(answered(question, got));
    if (got.found) asked = [...asked, { question, answer: got.answer }].slice(-HISTORY);
    ready();
  });

  input.maxLength = 500;
  ready();
  part.hidden = false;
})();
