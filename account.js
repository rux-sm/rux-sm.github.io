/* ==========================================================================
   Rux Apps — ACCOUNT
   --------------------------------------------------------------------------
   Loads after Design's js/profile.js, and syncs window.Rux.profile on pages
   that have the account panel. Holds the page's one Supabase client, for the
   project /funnel.js names in window.Rux.project, and the log-in that
   project's log-in page uses. On ruxio-scheduler a staff account is a
   Supabase user linked to a row in public.profiles, which my_staff_profile()
   returns; ruxio-apps has no staff. On either, an account logs in with
   Google or with a username and password. There is no anonymous session.
   Without a login, as in a local preview, these pages use the profile this
   browser keeps.

   WITH A LOGIN, staff or not, the account panel says who is logged in and
   offers Profile, which opens the Account page, and Log out, and the name
   and theme sync to platform.profiles: on load the name is the cloud's and
   the theme is whichever side changed last, and local edits are pushed up
   after, debounced. Which pages any
   account opens is /funnel.js's, and which apps the switcher lists is
   /switcher.js's.

   THE PUBLISHABLE KEY AND THE TURNSTILE SITE KEY ARE NOT SECRETS. Both are
   meant to sit in client code; the paired secret keys stay in the Supabase
   project's settings. Captcha protection is on for the project, so every
   password log-in carries a Turnstile token.

   window.Rux.account IS THE ONE CLIENT for anything that needs Supabase
   beyond the panel. A second createClient() on the same storage key is
   undefined behaviour in supabase-js. */
(async () => {
  'use strict';
  // Absent on a page without the account panel, such as the log-in page, where
  // the client and log-in still work and nothing syncs to a profile.
  const profile = window.Rux?.profile;
  if (!window.supabase) return;

  // A LOCAL PREVIEW NEVER TOUCHES THE CLOUD, so a `npm run serve` visit does
  // not reach production auth. The cloud preview, `npm run serve -- --cloud`,
  // is the one loopback port that does: a port rather than a flag on the
  // address, so no redirect or link can drop it, and a bookmark keeps it.
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
    && location.port !== '8641';
  if (local) {
    console.info('account: local preview, cloud sync off (the cloud preview is http://localhost:8641/)');
    return;
  }

  const project = window.Rux?.project;
  if (!project) return;
  const scheduler = project.name === 'scheduler';
  const TURNSTILE_SITE_KEY = '0x4AAAAAAEmfPE09UcbC-aRI';
  // The same rule as rux-ui's js/core/staff-username.js: a username is that
  // name on the reserved staff domain, which nobody can own; a full email
  // address is used as typed.
  const STAFF_EMAIL_DOMAIN = 'staff.invalid';
  // The storage key is the one /funnel.js reads, so the two files cannot drift.
  const sb = window.supabase.createClient(project.url, project.key, { auth: { storageKey: project.storageKey } });
  const profiles = () => sb.schema('platform').from('profiles');

  const usernameToEmail = input => {
    const value = String(input ?? '').trim().toLowerCase();
    if (!value) return null;
    if (value.includes('@')) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value : null;
    return /^[a-z0-9._-]{1,40}$/.test(value) ? `${value}@${STAFF_EMAIL_DOMAIN}` : null;
  };

  // One Turnstile token for one log-in attempt, rendered into `host`. A token
  // works once, so each attempt replaces the widget before asking again. Every
  // way the check can end without a token resolves null, so a challenge left
  // unsolved or a dropped network hands the button back instead of holding it.
  let widget = null;
  const captchaToken = host => new Promise(resolve => {
    let tries = 0;
    const attempt = () => {
      if (!window.turnstile) {
        if (++tries > 50) return resolve(null);
        return setTimeout(attempt, 200);
      }
      try {
        if (widget !== null) window.turnstile.remove(widget);
        widget = window.turnstile.render(host, {
          sitekey: TURNSTILE_SITE_KEY,
          appearance: 'interaction-only',
          callback: token => resolve(token),
          'error-callback': () => resolve(null),
          'expired-callback': () => resolve(null),
          'timeout-callback': () => resolve(null),
          'unsupported-callback': () => resolve(null),
        });
      } catch { resolve(null); }
    };
    attempt();
  });

  // The signed-in staff profile, or null for no session, an anonymous one, an
  // account with no linked profile, or a page on ruxio-apps.
  const staffProfile = async () => {
    if (!scheduler) return null;
    const { data: { session } } = await sb.auth.getSession();
    if (!session || session.user.is_anonymous) return null;
    const { data, error } = await sb.rpc('my_staff_profile');
    if (error) throw new Error(error.message);
    return data ?? null;
  };

  // Resolves null for an account with access. One with no owner switch and no
  // ticked apps is logged straight out again, and this resolves the sentence to
  // show. Access is read by window.Rux.access, which /funnel.js defines on
  // every page that uses this.
  const admit = async user => {
    const access = window.Rux.access;
    if (access?.canEnter(access.accessOf(user))) return null;
    await sb.auth.signOut().catch(() => {});
    return "This account can't open any app yet. Ask the owner to give it one.";
  };

  // Makes the account's row in platform.profiles where it has none, named as
  // Google names the person, else as this browser does. The log-in page asks
  // for it before `admit`, so the owner's Access table names who is waiting.
  const startProfile = async user => {
    const here = profile?.get() ?? {};
    await profiles().upsert({
      id: user.id,
      display_name: user.user_metadata?.full_name ?? here.name ?? null,
      theme: here.theme ?? null,
    }, { onConflict: 'id', ignoreDuplicates: true });
  };

  // Leaves for Google, which comes back to `returnTo`, an address the project
  // allows; the client then keeps the log-in it finds there. Resolves a sentence
  // to show if it could not leave.
  const signInWithGoogle = async returnTo => {
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: returnTo } });
    return error ? "Can't log in right now. Try again." : null;
  };

  // A log-in page's form: resolves null once an account with access is
  // logged in, or a sentence to show.
  const signIn = async (username, password, captchaHost) => {
    const email = usernameToEmail(username);
    if (!email) return 'Type your username.';
    if (!password) return 'Type your password.';
    const token = await captchaToken(captchaHost);
    if (!token) return "The security check didn't finish. Try again.";
    const { data, error } = await sb.auth.signInWithPassword({ email, password, options: { captchaToken: token } });
    if (error) {
      return /invalid login/i.test(error.message)
        ? "That username and password don't match."
        : "Can't log in right now. Try again.";
    }
    if (!scheduler) await startProfile(data.user).catch(() => {});
    return admit(data.user);
  };

  /* THE PERSON'S AVATAR is Carbon's user-avatar: their photo when the profile
     has one, otherwise their initials on a colour. A staff account's name,
     photo and colour are its public.profiles row; any other account's name is
     the one the account panel keeps. On ruxio-apps every account has a photo,
     its path in platform.profiles.avatar. */
  const PHOTO_BUCKET = 'profile-photos';
  const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
  // Full class names, never built from parts, so the check can see each one.
  const ORDER_CLASSES = [
    'rux--user-avatar--order-1-cyan', 'rux--user-avatar--order-2-gray', 'rux--user-avatar--order-3-green',
    'rux--user-avatar--order-4-magenta', 'rux--user-avatar--order-5-purple', 'rux--user-avatar--order-6-teal',
    'rux--user-avatar--order-7-cyan', 'rux--user-avatar--order-8-gray', 'rux--user-avatar--order-9-green',
    'rux--user-avatar--order-10-magenta', 'rux--user-avatar--order-11-purple', 'rux--user-avatar--order-12-teal',
  ];
  // rux-ui's colour names as its avatar paints them, cyan as teal. Amber, and
  // orange and yellow, which rux-ui paints amber, have no Carbon order.
  const COLOUR_ORDERS = {
    teal: 'rux--user-avatar--order-6-teal', cyan: 'rux--user-avatar--order-6-teal',
    green: 'rux--user-avatar--order-3-green', purple: 'rux--user-avatar--order-5-purple',
    pink: 'rux--user-avatar--order-4-magenta',
  };
  const PHOTO_SIZES = {
    sm: 'rux--user-avatar__photo--sm', md: 'rux--user-avatar__photo--md',
    lg: 'rux--user-avatar__photo--lg', xl: 'rux--user-avatar__photo--xl',
  };
  // The first letters of the first two words, or the first two of one word.
  const initials = name => {
    const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '?';
    return (words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0]).toUpperCase();
  };
  // A colour no profile names is one of the twelve, stable for the id.
  const hashedOrder = seed => {
    let h = 0;
    for (const ch of String(seed ?? '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return ORDER_CLASSES[h % ORDER_CLASSES.length];
  };
  const photoUrl = path => (path ? sb.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl : null);

  // Who is logged in: { id, name, photoPath, colour, staff, photos }, or null,
  // where `photos` says whether this account can set a photo. Read once.
  let personPromise = null;
  const person = () => (personPromise ??= (async () => {
    const { data: { session } } = await sb.auth.getSession();
    if (!session || session.user.is_anonymous) return null;
    let staff = null;
    try { staff = await staffProfile(); } catch { /* drawn from the account instead */ }
    if (staff) {
      return { id: staff.id, name: staff.display_name, photoPath: staff.photo_path, colour: staff.avatar_color, staff: true, photos: true };
    }
    let photoPath = null;
    if (!scheduler) {
      try {
        const { data: row } = await profiles().select('avatar').eq('id', session.user.id).maybeSingle();
        photoPath = row?.avatar ?? null;
      } catch { /* drawn with initials instead */ }
    }
    return { id: session.user.id, name: profile?.get().name ?? null, photoPath, colour: null, staff: false, photos: !scheduler };
  })());

  // Every avatar on the page, redrawn when the person changes.
  const avatars = new Map();
  const draw = (host, who, size) => {
    host.classList.remove(...ORDER_CLASSES);
    host.classList.add(COLOUR_ORDERS[who.colour] || hashedOrder(who.id));
    host.textContent = initials(who.name);
    const url = photoUrl(who.photoPath);
    if (!url) return;
    const img = document.createElement('img');
    img.className = `rux--user-avatar__photo ${PHOTO_SIZES[size] ?? PHOTO_SIZES.md}`;
    img.alt = '';
    // A photo that will not load leaves the initials showing.
    img.addEventListener('load', () => host.replaceChildren(img), { once: true });
    img.src = url;
  };
  const redraw = who => { for (const [host, size] of avatars) draw(host, who, size); };

  // Draws `host`, a `rux--user-avatar` element, for the logged-in person at
  // `size`. False when nobody is logged in.
  const showAvatar = async (host, size) => {
    const who = await person();
    if (!who) return false;
    avatars.set(host, size);
    draw(host, who, size);
    return true;
  };

  /* The same face for somebody else: the scheduler draws whoever has a trip
     open on that trip's bar. It is not remembered, because nothing about
     another person changes when the signed-in one does. `who` is their staff
     row -- `{ id, name, photoPath, colour }`, the shape `person` returns. */
  const drawAvatar = (host, who, size = 'md') => {
    if (!host || !who) return false;
    draw(host, who, size);
    return true;
  };

  // The person's own photo: `<profile id>/photo-<milliseconds>.<extension>`,
  // a staff member's in public.profiles and anyone's on ruxio-apps in
  // platform.profiles.avatar. Resolves null, or a sentence to show.
  const setPhoto = async file => {
    const who = await person();
    if (!who?.photos) return 'Only a staff account has a photo.';
    if (file && !PHOTO_TYPES.includes(file.type)) return 'Choose a JPEG, PNG, WebP or GIF picture.';
    if (file && file.size > PHOTO_MAX_BYTES) return 'Choose a picture under 5 MB.';
    const bucket = sb.storage.from(PHOTO_BUCKET);
    let path = null;
    if (file) {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      path = `${who.id}/photo-${Date.now()}.${ext}`;
      const { error } = await bucket.upload(path, file, { contentType: file.type, upsert: false });
      if (error) return "The picture didn't upload. Try again.";
    }
    const { error } = who.staff
      ? await sb.from('profiles').update({ photo_path: path }).eq('id', who.id)
      : await profiles().update({ avatar: path }).eq('id', who.id);
    if (error) {
      if (path) bucket.remove([path]).catch(() => {});
      return "The picture wasn't saved. Try again.";
    }
    // The old file is unused now; one that stays is only left behind.
    if (who.photoPath) bucket.remove([who.photoPath]).catch(() => {});
    who.photoPath = path;
    redraw(who);
    return null;
  };

  window.Rux.account = {
    client: sb,
    person,
    showAvatar,
    drawAvatar,
    setPhoto,
    getSession: () => sb.auth.getSession().then(r => r.data.session),
    signOut: () => sb.auth.signOut(),
    signIn,
    signInWithGoogle,
    startProfile,
    admit,
    staffProfile,
  };

  /* THE THEME THIS BROWSER AND AN ACCOUNT'S ROW LAST HAD IN COMMON, kept under
     its own key so it outlives the page, by project and account id: one
     person can have the same id in both projects, and each has its own row. */
  const AGREED_KEY = 'rux.profile.agreed';
  const agreedAll = () => { try { return JSON.parse(localStorage.getItem(AGREED_KEY) || '{}') ?? {}; } catch { return {}; } };
  const agreed = {
    get: uid => agreedAll()[`${project.name}/${uid}`],
    set: (uid, theme) => {
      try { localStorage.setItem(AGREED_KEY, JSON.stringify({ ...agreedAll(), [`${project.name}/${uid}`]: theme ?? null })); } catch { /* storage refused: the next load decides by time */ }
    },
  };
  // Which side's theme stands: 'cloud', 'here', or 'same' when they match.
  const themeFrom = (here, row, was) => {
    if (row.theme == null) return 'here';
    if (here.theme == null) return 'cloud';
    if (row.theme === here.theme) return 'same';
    if (row.theme === was) return 'here';
    if (here.theme === was) return 'cloud';
    return Date.parse(row.updated_at) > Date.parse(here.updated) ? 'cloud' : 'here';
  };

  const panel = document.getElementById('rux-account-panel');
  const panelButton = panel?.querySelector('#rux-profile-sign-in');
  // The one account panel lists its rows. A page not yet moved onto it has the
  // older panel: a stack with a name field, the themes and a button.
  const menu = panel?.querySelector('ul.rux--switcher[aria-label="Account"]');

  // THE ACCOUNT SIDE OF A PAGE, run at load once the login is confirmed, for
  // every account, staff or not: platform.profiles lets any login keep its
  // own row.
  const setupAccount = async session => {
    if (!profile || !session || session.user.is_anonymous) return;

    if (menu) {
      /* THE PANEL SAYS WHOSE ACCOUNT THIS IS, over its rows: their picture
         and their name, as the header's Account action is their picture.
         Profile, the row that opens the Account page, is shown to every
         account. */
      const who = await person();
      const head = document.createElement('div');
      head.className = 'rux--stack-vertical';
      const line = document.createElement('div');
      line.className = 'rux--stack-horizontal rux--stack-scale-4';
      const face = document.createElement('div');
      face.className = 'rux--user-avatar rux--user-avatar--md';
      face.setAttribute('aria-hidden', 'true');
      const name = document.createElement('div');
      name.className = 'rux--type-heading-compact-01';
      // The name is one line beside a taller picture, so it sits at its middle.
      name.style.alignSelf = 'center';
      name.textContent = who?.name ?? '';
      line.append(face, name);
      head.append(line);
      if (await showAvatar(face, 'md')) panel.prepend(head);
      // The panel is the same markup on every page; Profile opens this
      // project's Account page.
      const row = menu.querySelector('#rux-account-profile');
      if (row) {
        row.querySelector('a')?.setAttribute('href', project.account);
        row.hidden = false;
      }
      // A name this browser keeps can change under the panel while it is open.
      if (who && !who.staff) profile.onChange(p => { name.textContent = p.name ?? ''; });
    } else {
      if (panelButton) {
        // The account panel's door into the Account page, which every account
        // with access opens.
        const link = document.createElement('a');
        link.className = 'rux--link rux--link--inline';
        link.href = project.account;
        link.textContent = 'Account settings';
        panelButton.insertAdjacentElement('afterend', link);
      }

      /* THE PANEL SAYS WHOSE ACCOUNT THIS IS. Otherwise only Log out would say
         you were signed in at all, and the field below it asks for a
         "display name" that is this browser's alone -- so the panel offered a
         name that was not the account's and never gave the one that was. The
         photo is left out: the header's Account button is this person's face and
         sits directly above the panel. */
      const stack = panel?.firstElementChild;
      if (stack) {
        const who = await person();
        const line = document.createElement('div');
        const label = document.createElement('div');
        label.className = 'rux--label rux--label--no-margin';
        label.textContent = 'Signed in';
        line.appendChild(label);
        if (who?.name) {
          const name = document.createElement('div');
          name.textContent = who.name;
          line.appendChild(name);
        }
        stack.prepend(line);
        // A name this browser keeps can change under the panel while it is open.
        if (who && !who.staff) profile.onChange(p => {
          const name = line.lastElementChild === label ? null : line.lastElementChild;
          if (p.name && name) name.textContent = p.name;
          else if (p.name) { const n = document.createElement('div'); n.textContent = p.name; line.appendChild(n); }
          else if (name) name.remove();
        });
      }
    }

    // The panel's one button becomes Log out. profile.js reveals it only when
    // something registers a handler.
    profile.onSignIn(async () => {
      await sb.auth.signOut().catch(() => {});
      location.reload();
    });
    if (panelButton) {
      // The one panel's row already says Log out, beside its icon.
      if (menu) panelButton.setAttribute('href', project.login);
      else panelButton.textContent = 'Log out';
    }

    /* THE NAME IS THE CLOUD'S. THE THEME IS WHICHEVER SIDE CHANGED LAST. This
       browser keeps one theme for every app, and each of the two projects
       keeps its own row for the person, so a theme picked on a page of one
       project is news to the other's row: taking the row's theme at every
       load put the old theme back. `agreed` is the theme this browser and
       this account's row last had in common, so a difference says which side
       moved: the row alone, and the browser takes it; the browser alone, and
       the row is given it. With both moved, or nothing agreed yet, the later
       of the two wins, the row's time against the profile's, which is why a
       theme taken from the row keeps the row's time. */
    const uid = session.user.id;
    try {
      const { data: row } = await profiles().select('display_name, theme, updated_at').eq('id', uid).maybeSingle();
      if (!row) {
        await startProfile(session.user);
        agreed.set(uid, profile.get().theme);
      } else {
        const here = profile.get();
        const from = themeFrom(here, row, agreed.get(uid));
        const patch = {};
        if (row.display_name != null && row.display_name !== here.name) patch.name = row.display_name;
        if (from === 'cloud') patch.theme = row.theme;
        if (Object.keys(patch).length) {
          profile.set({ ...patch, updated: from === 'cloud' ? row.updated_at : here.updated ?? row.updated_at });
        }
        if (from === 'here' && here.theme != null) {
          const { error } = await profiles().update({ theme: here.theme }).eq('id', uid);
          if (error) throw error;
        }
        agreed.set(uid, from === 'cloud' ? row.theme : here.theme);
      }
    } catch { /* platform unreachable: the local profile stands */ }

    /* The header's Account action shows the person, at Carbon's 32px
       avatar, in every theme, and says who it is. Another account's name
       follows the panel's. */
    const action = document.querySelector('.rux--header__action[aria-controls="rux-account-panel"]');
    if (action) {
      const avatar = document.createElement('div');
      avatar.className = 'rux--user-avatar rux--user-avatar--md';
      avatar.setAttribute('aria-hidden', 'true');
      if (await showAvatar(avatar, 'md')) {
        action.replaceChildren(avatar);
        const who = await person();
        const label = () => action.setAttribute('aria-label', who.name ? `Account, ${who.name}` : 'Account');
        label();
        if (!who.staff) profile.onChange(p => { who.name = p.name ?? null; label(); redraw(who); });
      }
    }

    let timer;
    profile.onChange(p => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        profiles().update({ display_name: p.name ?? null, theme: p.theme ?? null }).eq('id', uid)
          .then(({ error }) => { if (!error) agreed.set(uid, p.theme); }, () => {});
      }, 500);
    });
  };

  let session;
  try { ({ data: { session } } = await sb.auth.getSession()); } catch { return; }
  // AN ANONYMOUS SESSION LEFT FROM BEFORE LOG-IN WAS STAFF-ONLY ENDS HERE, so
  // nothing syncs to it; this browser keeps its theme locally.
  if (session?.user.is_anonymous) {
    await sb.auth.signOut().catch(() => {});
    session = null;
  }

  /* THE LOGIN IS CONFIRMED once the page is open. /funnel.js opened the page
     from the login this browser keeps; the auth server says whether it still
     stands. A login the server refuses, such as one ended by a changed password
     or a deleted account, goes to the log-in page. A change to the account's
     access is taken into the stored login and applied to this page. A request
     with no answer, as when offline, changes nothing. A login that ends while
     the page is open, as by Log out in another tab, goes to the log-in page
     too. The log-in pages and /scheduler/share/ need no login, so they are
     not checked. */
  const access = window.Rux?.access;
  const path = location.pathname;
  if (access && !access.openPage(path)) {
    const loginAddress = () => access.loginAddress(path + location.search + location.hash);
    const toLogin = async () => {
      await sb.auth.signOut({ scope: 'local' }).catch(() => {});
      location.replace(loginAddress());
    };
    if (!session) { await toLogin(); return; }
    const { data, error } = await sb.auth.getUser().catch(e => ({ data: null, error: e }));
    if (error) {
      if (window.supabase.isAuthApiError?.(error) && error.status >= 400 && error.status < 500) {
        await toLogin();
        return;
      }
    } else if (data?.user) {
      const granted = access.accessOf(data.user);
      if (JSON.stringify(granted) !== JSON.stringify(access.accessOf(session.user))) {
        await sb.auth.refreshSession().catch(() => {});
      }
      if (!access.canEnter(granted)) { await toLogin(); return; }
      if (!access.allows(granted, path)) { location.replace(access.landing(granted)); return; }
    }
    // Only a redirect, because supabase-js must not be called inside its own
    // auth callback.
    sb.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT') location.replace(loginAddress());
    });
  }
  await setupAccount(session);
})();
