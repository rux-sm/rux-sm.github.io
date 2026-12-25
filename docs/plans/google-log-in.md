---
type: plan
---

# Plan: Log in with Google

## Goal

Every app of rux's own, Pixels among them, has one way in: Continue with
Google, on `/login/`. Nobody there has a username, a password or a PIN, and
nobody plays as a guest. Someone new presses the button once, rux ticks their
apps on the Account page, and they are in. rux's own account keeps
everything it holds. The other old accounts and the Pixels guests are
deleted. The Scheduler's log-in and accounts do not change.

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
- **The key is Ruxio website, in rux's own Google Cloud project Ruxio,** apart
  from the bus company's. Only rux handles its secret.

The accounts there are:

- **rux's own account stays, on rux's Gmail,** because it holds the Games
  saves, Money, the Paint drawings' owner mark and the Pixels puzzles. Supabase joins a Google log-in to the account with the
  same email, and the owner is a mark on the account and not its email.
- **The other four accounts on `ruxio-apps` are deleted,** and their people
  come back through Google as new accounts. One holds a Sevens table shared
  with the owner, which goes with it, and is linked to a person in Money, who
  stays with no log-in linked. The others hold nothing.
- **Each deletion is confirmed by rux on the day, with its counts,** because it
  cannot be undone.

Pixels:

- **Pixels has no guests.** The door, the PIN, the guest's key and the brakes
  on the door all go, and its pages are locked as every app's are.
- **Pixels opens only to people rux ticks,** as every other app does, so one rule
  covers them all.
- **The eight guest players are deleted with their results.** None has drawn a
  puzzle or a rift.
- **A player is an account, and friends stay.** A friend link still asks before
  it adds, and someone not logged in goes to the log-in first and back to it.
- **A home screen icon carries nothing,** because a guest's key was all it
  carried; an iPhone asks for the log-in once inside the app.
- **The pages change before the guest functions are dropped,** so the live
  pages work throughout.

## Questions

None open.

## Tasks

- [ ] In Google Cloud's Ruxio project, publish the app so that any Google account
      can log in and not only listed testers, and delete the key's first secret,
      which nothing uses.
- [ ] Check the button from an iPhone home screen icon, in the simulator as far
      as it goes.
- [ ] Make sure the owner has a way back in without Google, then remove the
      password form from `/login/`.
- [ ] Take the guest out of Pixels' pages and scripts, `funnel.js`,
      `login/app.js`, `account.js` and `switcher.js`.
- [ ] Delete the eight guests and the four old accounts, on rux's yes to the
      counts.
- [ ] Drop the guest functions, `pixels_player_keys`, `pixels_door_log`, the PIN
      and key columns, the guest half of `pixels_prune` and every grant to
      `anon` on a Pixels function, as a migration shown to rux first.
- [ ] Bring the documents up to date: the feature maps, `docs/database-access.md`,
      `pixels/README.md`, `pixels/docs/profiles.md`, `pixels/docs/home-screen.md`,
      the guest lines in `docs/status.md`, `account-menu.md` and
      `pixels-world-map.md`, and delete `pixels-public.md`, which this replaces.
