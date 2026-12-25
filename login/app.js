/* ==========================================================================
   login/app.js — the log-in pages, /login/ and /scheduler/login/
   --------------------------------------------------------------------------
   An address opened without a log-in comes to its project's log-in page,
   with ?next=<address>; account.js logs in to that project. The page's own
   markup says its ways in: a Google button, a form, or both. Google comes
   back to this page, with the log-in or the reason there is none in the
   address.
   After logging in, the account goes to that address when its access opens
   it, and otherwise to its landing: Home, or its one app when it has only one.
   window.Rux.access, from /funnel.js, decides both. Only a path on this site
   is accepted as next, so the page cannot send anyone elsewhere. An account
   already logged in is sent on at once. Someone who came from an app that
   opens without a log-in, as Pixels does for a guest, is given a way back.
   ========================================================================== */
(async () => {
  'use strict';
  const $ = id => document.getElementById(id);
  const google = $('login-google');
  const form = $('login-form');
  const username = $('login-username');
  const password = $('login-password');
  const submit = $('login-submit');
  const say = text => { $('login-error-text').textContent = text || ''; $('login-error').hidden = !text; };
  const access = window.Rux?.access;
  const account = window.Rux?.account;

  // The remembered address: a path on this site, and never a page that opens
  // without a log-in, such as a log-in page.
  const next = (() => {
    const raw = new URLSearchParams(location.search).get('next');
    if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return null;
    try {
      const url = new URL(raw, location.origin);
      if (url.origin !== location.origin || access?.openPage(url.pathname)) return null;
      return url.pathname + url.search + url.hash;
    } catch { return null; }
  })();

  // Someone sent here from an app that opens without a log-in gets a way
  // back to it, which an app on a phone's home screen has no button for.
  const from = next && access ? `/${access.appOf(next)}/` : null;
  if (from && access.guestPage(from)) {
    $('login-back').firstElementChild.href = from;
    $('login-back').hidden = false;
  }

  const goOn = user => {
    const granted = access.accessOf(user);
    location.replace(next && access.allows(granted, next) ? next : access.landing(granted));
  };

  // A local preview has no account layer, except the cloud preview on :8641.
  if (!account?.signIn || !access) {
    say('This preview has no log-in. Open http://localhost:8641/, the cloud preview, to log in.');
    submit.disabled = true;
    if (google) google.disabled = true;
    return;
  }

  try {
    const session = await account.getSession();
    if (session && !session.user.is_anonymous) {
      await account.startProfile(session.user).catch(() => {});
      const problem = await account.admit(session.user);
      if (!problem) { goOn(session.user); return; }
      say(problem);
    } else if (new URLSearchParams(location.hash.slice(1)).has('error')) {
      say("Google didn't log you in. Try again.");
    }
  } catch { /* the ways in stand */ }

  if (google) {
    google.addEventListener('click', async () => {
      google.disabled = true;
      say('');
      const back = `${location.origin}${location.pathname}${next ? `?next=${encodeURIComponent(next)}` : ''}`;
      const problem = await account.signInWithGoogle(back).catch(() => "Can't log in right now. Try again.");
      if (problem) { say(problem); google.disabled = false; }
    });
    // Back from Google can show this page as it was left, its button off.
    window.addEventListener('pageshow', () => { google.disabled = false; });
  } else {
    username.focus();
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    submit.disabled = true;
    say('');
    try {
      const problem = await account.signIn(username.value, password.value, $('login-captcha'));
      password.value = '';
      if (problem) { say(problem); return; }
      goOn((await account.getSession()).user);
    } catch {
      say("Can't log in right now. Try again.");
    } finally {
      submit.disabled = false;
    }
  });
})();
