---
type: plan
---

# Plan: Log in with Google

## Goal

Every app of rux's own, Pixels among them, has one way in: Continue with
Google, on `/login/`. Nobody there has a username, a password or a PIN, and
nobody plays as a guest. Someone new presses the button once, rux ticks their
apps on the Account page, and they are in. rux's own account keeps
everything it holds. The Scheduler's log-in and accounts do not change.

## Decisions

The way in:

- **Google is the only way in for now,** because it needs no password and no
  email-sending service. A code sent by email is the next way to add, for
  someone with no Google account, and nothing here stands in its way.
- **Only `ruxio-apps` changes.** The Scheduler is its own project with its own
  accounts, and its staff keep their usernames and passwords.
- **The two log-in pages keep sharing `login/app.js` and `account.js`.** Each
  page's own markup says which way in it has, the button or the form, so
  neither script asks which project it is on.
- **Anyone with a Google account can make an account, and it opens nothing**
  until rux ticks an app, because every app's data already asks for that tick.
  This spares rux from making accounts in the dashboard.
- **A photo needs an app.** Uploading to `profile-photos` asks for at least one
  ticked app, because that bucket is public and a stranger could fill it.
- **A new account takes its display name from Google,** so rux can tell who is
  waiting on the Account page.
- **Google is asked for the name, email and picture only,** the basic three,
  because anything more can need Google's review.
- **The privacy page is `/login/privacy.html`,** because Google asks for a public
  one before anyone but a tester may log in. It promises that rux deletes an
  account when its person asks.
- **The home page Google is given is `/login/about.html`,** because its name check
  wants a public page that says what the app does, and `/` is behind the log-in.
- **The key is Ruxio website, in rux's own Google Cloud project Ruxio,** apart
  from the bus company's. Only rux handles its secret.

The account there is:

- **rux's own account stays, on rux's Gmail,** because it holds the Games
  saves, Money, the Paint drawings' owner mark and the Pixels puzzles. Supabase
  joins a Google log-in to the account with the same email, and the owner is a
  mark on the account and not its email.
- **The person in Money whose old account is gone keeps their records,** with no
  log-in linked until they come back through Google and rux links it.

Pixels:

- **Pixels opens only to people rux ticks,** as every other app does, so one rule
  covers them all.
- **A player is an account, and friends stay.** A friend link still asks before
  it adds, and someone not logged in goes to the log-in first and back to it.
- **The guest functions are dropped only once the pages without them are live,**
  so the live pages work throughout.

## Questions

None open.

## Tasks

- [ ] Get the name Ruxio verified, so Google shows it in place of the
      project's Supabase address: prove rux owns ruxio.net in Google Search
      Console, give Google `/login/about.html` as the home page, then send the
      branding for checking.
- [ ] Delete the key's first secret in Google Cloud's Ruxio project, which nothing
      uses.
- [ ] Check the button from an iPhone home screen icon, in the simulator as far
      as it goes. A guest's key was why an iPhone is given no `manifest.json`, so
      give it one if the log-in works as well with it.
- [ ] Make sure the owner has a way back in without Google, then remove the
      password form from `/login/`.
- [ ] Drop what the guests left in the database, as a migration shown to rux
      first: `pixels_door`, `pixels_join`, `pixels_login`, `pixels_set_pin`,
      `pixels_leave`, `pixels_befriend`, `pixels_caller`, `pixels_weak_pin`,
      `pixels_prune` and its nightly job; `pixels_player_keys`,
      `pixels_door_log` and `pixels_settings`; the PIN and key columns; and
      every grant to `anon` on a Pixels function. `p_key` goes from every
      function that takes it, and `ask` in `pixels/data.js` with it.
- [ ] With that migration, bring what describes the database up to date:
      `docs/database-access.md` and the Data part of `pixels/README.md`.
