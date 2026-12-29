---
type: reference
---

# Who may read the database

The database has no repository, so this is the contract it is held to. It is
two Supabase projects, and a change to either is SQL shown to rux and applied
on a yes as a named migration:

- **`ruxio-scheduler`**, `udnmqhayzhrbltxzzhjw`, holds the Scheduler, its
  staff and its link pages.
- **`ruxio-apps`**, `ulhnzeebufqkeldmdxty`, holds Home, Account, Pixels,
  Sevens, Money, Games, Paint and Notes, and has no staff.

Each project keeps its own `is_owner()`, `can_open_app()`,
`platform.profiles` and `profile-photos`, because two projects share nothing.
`ruxio-scheduler` still holds the moved apps' old tables and buckets, which
no page reads, until [apps-database.md](plans/apps-database.md) removes them.

## The rule

**A table is closed unless a signed-in account passes `is_staff()`.** Almost
every table carries one rule, `staff_all`, which says exactly that. Where a
table needs finer grain it says so in the name: `staff_read`, `staff_add`,
`staff_remove`, `staff_update_own`, `staff_own`, `staff_join_lobby`,
`staff_leave_lobby`.
`trip_drafts` has `author_all`, because a draft belongs to whoever wrote it.
`chat_messages` shows a row that names a person in `private_to` to that
person alone, an owner not excepted, because it is their own thread with Rux.
The Sevens tables ask `sevens_is_player()` instead, in `player_read` and
`player_chat`, because a game is its players' and a friend given only Sevens
is not staff; a waiting table is also readable by anyone `can_open_app('sevens')`
allows, so they can join it.
The Money tables ask `coins_is_member()` in `member_all` and `member_read`:
the account can open Money and is linked to a person in that household, so no
staff member reaches a household's money. Only the owner adds a household or a
person, in `owner_all`, because linking a login is what grants access.
The Notes tables, `platform.ln_private` and `platform.ln_confirmations`,
ask `is_owner()` in `owner_read` and `owner_all`, and so does their private
bucket `ln-confirmations`: a screen's whole text rests on Infor's help, so no
other account reads it. What a reader writes in Learn, `platform.ln_learning`,
asks in `own_all` that the row is the reader's and that
`can_open_app('notes')` lets the account in. What the owner asked in Ask,
`platform.ln_questions`, is read by its asker in `own_read` and written only by
the `notes-ask` function, which alone reads the Claude keys in
`platform.claude_keys`, a table with no rule and no grant to any account.

Games' own rows, in `emu_saves`, `emu_macs`, `emu_cards`, `emu_playlists`,
`emu_pokemon_banks` and `emu_files`, carry the account they belong to and ask, in `own_all`, that it is the
reader's and that `emu_is_member()` lets the reader in, which asks
`can_open_app('games')`, so an account the owner ticks Games for on the Account
page keeps its own saves; `owner_add` lets the owner add a row for any
account. A playlist's games, in `emu_playlist_games`, ask in `own_all` that
their playlist is the reader's, and a bank's Pokémon, in `emu_pokemon`, that
their bank is. The shared rows, `emu_files` with no account, every BIOS, installer
and picture, and the tables `emu_games`, `emu_info`, `emu_notes`,
`emu_scan`, `emu_prefs` and `emu_controllers`, are read by every member in
`member_read` and changed by the owner alone in `owner_all`.
`emu_files_now` is a view that asks as its reader. On the `emu-collection`
bucket a member reads bytes only that a row it may read names, adds and
replaces them, and deletes them only when `emu_sha1_used()`, which sees
every account's rows, says no row names them. On the `emu-backups` bucket
a member reads and writes only the folder named for its own id, where its
Macs' gathered saves are.

Paint has no table: every rule on its `sprites-library` bucket asks
`is_owner()`, because the drawings are the owner's until another account is
given Paint.

The Pixels tables ask `is_owner()` in `owner_all`: only the owner makes
puzzles and sees the players. A player is an account with Pixels, and reaches
them only through the functions `pixels/README.md` lists, which find the
player first, from the log-in. Which rifts a player is sent is `pixels_sees`,
which no role may run by itself.

**No rule may name `anon` or `public`.** Each project's publishable key, in
`funnel.js`, is not a secret and belongs to the `anon` role, so a rule naming
it is a rule open to the internet. `anon` holds no table grants either.

**A page that works without a log-in calls a function, not a table.** The
driver share and the maintenance share each call a `SECURITY DEFINER`
function with a token, which runs as its owner and never
consults these rules; a trip document goes through the `trip-document-link`
Edge Function, and the maintenance link's bus status through
`maintenance-status`, each checking its link before reading with the service
role. Copy that pattern; never grant a table to `anon`.

**The key can call only those functions.** Every other function is revoked
from `anon` and `public`, and one a staff page calls checks for staff first.
The list the key may call is in `scheduler/docs/database-inventory.md` §1; a
new link-page function is granted to `anon` by name, and nothing else is.

**Some tables carry no rule and no grant on purpose,** and
`scheduler/docs/database-inventory.md` §1 names each: the share tables, the
driver statuses and confirmations and the two histories among them. Only a
definer function reaches them, which is the tightest arrangement there is.

**Live channels are closed the same way.** The scheduler's presence channel is
private, so joining it is a read of `realtime.messages`, which carries the same
`staff_all` rule as a table, and sending on it, as Settings' reload of every open page does, a write to it under the same rule. A channel that is not private is joinable by
anyone holding the publishable key, whatever the tables say, because no rule is
consulted at all.

**TRUNCATE, TRIGGER and REFERENCES are revoked from `anon` and
`authenticated`.** Row security cannot filter them, so a rule cannot stop them;
only a revoke can. A new table in `public` no longer gets them, nor anything
for `anon`: the defaults give a signed-in account select, insert, update and
delete, which its rules govern, and a new function runs for signed-in accounts
only. Those defaults hold for objects the `postgres` user makes, which every
migration does.

## Files

**`ruxio-apps` has six buckets,** Paint's, Games' two, Notes' two and
`profile-photos`; **`ruxio-scheduler` has the Scheduler's four and its own
`profile-photos`.** Paint's one is the owner's, and Games' two its members', as above. Notes' `ln-confirmations` is private and its rules ask
for the owner. Its `ln-screens` is private and its one rule lets any account
`can_open_app('notes')` allows read it, because every Notes reader sees a task's
screenshot; atlas writes it with the secret key, so no account does. `notes-tile-files` and `notes-walk-shots` are private and carry
no rule, so no account reaches them.
`trip-documents`, `driver-photos`, `driver-forms` and `company-documents` are private: staff
read them through links signed for ten minutes, and the link pages reach a
trip document through the `trip-document-link` Edge Function, which signs one
for a document's id. Only staff may upload, replace or delete in any of the
four scheduler buckets.

**`profile-photos` is the one exception to the rule above.** It is public, so
it serves a person's face to anyone holding the address, but no rule lets a
stranger look an address up. On `ruxio-scheduler` staff alone list and change
the photos, and any of them may, because Rux's picture belongs to no log-in. On
`ruxio-apps` an account lists and changes only the folder named for its own id,
and uploads only once it has an app, because anyone with a Google account can
make an account there.

## Logging in

**Both projects take a username and a password, or Google.** In `ruxio-apps`
that needs the Email provider on, with Confirm email on, so nobody can use an
address they do not own, and the Turnstile captcha on, so passwords cannot be
guessed by a script.

- **A username is an account whose email is that name at `staff.invalid`,** made
  under Authentication, Users in the dashboard with Auto Confirm User on. It is
  a new account, apart from the same person's Google one, and it opens nothing
  until the owner ticks an app. The page has no way to change or reset a
  password, so that is done in the dashboard too.
- **`ruxio-scheduler` makes no account from a log-in,** because its sign-ups
  are off. Google opens a staff account only when the account's email is that
  Google address, and the owner's is the one that is.
- **Each project has its own key in rux's Google Cloud project Ruxio:** Ruxio
  website for `ruxio-apps` and Scheduler website for `ruxio-scheduler`. Only
  rux handles their secrets. Each asks for the name, email and picture alone,
  because anything more can need Google's review.
- **Google shows the name Ruxio because rux proved to own ruxio.net,** through
  the `google-site-verification` record at Cloudflare, which has to stay.
- **Google holds the addresses of `/login/about.html` and
  `/login/privacy.html`,** because it asks for a public page about the app and
  one about privacy, so neither moves without changing it there.
- **The way back in without Google is the Supabase dashboard,** which has its
  own log-in: the account's email is changed by SQL to another Google address,
  and Supabase joins that address to the same account.

## The check

Run this against the project after any change to it. **Every number is
meant to be zero.** A number above zero names something to look at, not
necessarily something broken — read the rule above it and decide.

```sql
select
  (select count(*) from pg_policies where schemaname='public'
     and (roles::text like '%anon%' or roles::text like '%public%'))
     as rules_naming_strangers,
  (select count(distinct table_name) from information_schema.role_table_grants
     where table_schema='public' and grantee='anon')
     as tables_the_key_can_touch,
  (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
     where n.nspname='public' and c.relkind='r' and not c.relrowsecurity)
     as tables_with_row_security_off,
  (select count(*) from information_schema.role_table_grants
     where table_schema='public' and grantee in ('anon','authenticated')
       and privilege_type in ('TRUNCATE','TRIGGER','REFERENCES'))
     as ungovernable_grants;
```

To see which table a number is pointing at, drop the `count(*)` and select the
table name from the same `where`. For live channels, the same question is asked
of `pg_policies` where `schemaname='realtime'`: no rule there may name
strangers either. For files, it is asked of
`pg_policies` where `schemaname='storage'`: a rule there that names everyone,
as the three for `driver-forms` do, must ask `is_staff()`.
For functions, list the ones `anon` can run —
`has_function_privilege('anon', oid, 'EXECUTE')` over
`pg_proc` in `public` — and compare them with the inventory's list.

**What the check cannot tell you.** It reads names and grants, not meaning. A
rule called `staff_all` that asks the wrong question still passes. The only
proof that a table is closed is asking for it from outside with the
publishable key and getting `401 permission denied`.
