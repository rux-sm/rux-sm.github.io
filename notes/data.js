/* ==========================================================================
   data.js — Notes' reads and writes
   --------------------------------------------------------------------------
   What lives in the database and not on the page. Row security says who may
   read each, and this file only asks. The first two are the owner's alone.

   THE PRIVATE SHELF, platform.ln_private: a screen's or an idea's whole text
   as atlas holds it. It rests on Infor's help, so it is never built into this
   public page. Atlas writes it with its own tool, and a card reads one row
   when the owner opens it.

   WHAT WAS CONFIRMED, platform.ln_confirmations: one row each time the owner
   says a step matched LN or was different, with a line and a screenshot in
   the private bucket ln-confirmations where it differed. Atlas brings the
   rows home as evidence; nothing here changes a step.

   THE SCREENSHOTS, the private bucket ln-screens: one picture a task, which
   every account that can open Notes reads. Atlas sends them; a page asks
   for links that last ten minutes and draws them.

   WHAT WAS ASKED, the function notes-ask: the owner's question goes to it and
   its answer comes back from the library through Claude, with the pages it
   cites. The function keeps the key, the monthly limit and each question.

   WHAT A READER STUDIES, platform.ln_learning: one row for each account and
   topic on the Learn page, holding what they wrote and where they are. Every
   account that can open Notes reads and changes its own rows and no others.

   The client is the account's, from /account.js. Without a log-in, as in a
   local preview, there is no client and every page works as it is built.
   ========================================================================== */
(() => {
  'use strict';

  const account = window.Rux?.account ?? null;
  const client = account?.client ?? null;
  const fail = (error) => { if (error) throw error; };
  const db = () => client.schema('platform');

  const data = client && {
    // Whether this account is the owner, which is who the database answers.
    async owner() {
      const session = await account.getSession();
      return Boolean(session?.user && !session.user.is_anonymous
        && window.Rux?.access?.accessOf(session.user).owner);
    },

    // Whether this account can open Notes, which is who reads the screenshots.
    async reader() {
      const session = await account.getSession();
      if (!session?.user || session.user.is_anonymous) return false;
      const granted = window.Rux?.access?.accessOf(session.user);
      return Boolean(granted && (granted.owner || granted.apps.includes('notes')));
    },

    // A link to each screenshot named, good for ten minutes, as {path: url}.
    async shots(paths) {
      const { data: rows, error } = await client.storage.from('ln-screens').createSignedUrls(paths, 600);
      fail(error);
      return Object.fromEntries(rows.filter((r) => r.signedUrl).map((r) => [r.path, r.signedUrl]));
    },

    // One screen's or idea's whole text, or null where the shelf has none.
    async detail(id) {
      const { data: row, error } = await db().from('ln_private').select('body').eq('id', id).maybeSingle();
      fail(error);
      return row?.body ?? null;
    },

    // What the function answers, or {error} with its word for what went wrong.
    async ask(body) {
      try {
        const { data: answer, error } = await client.functions.invoke('notes-ask', { body });
        if (!error) return answer;
        const said = await error.context?.json?.().catch(() => null);
        return { error: said?.error || 'unavailable' };
      } catch { return { error: 'unavailable' }; }
    },

    // Every topic this account has started on the Learn page.
    async learning() {
      const { data: rows, error } = await db().from('ln_learning')
        .select('topic, answers, progress, due, learned_on, updated_at').order('updated_at', { ascending: false });
      fail(error);
      return rows;
    },

    // Save one topic whole, or clear it to start again.
    async learn({ topic, answers, progress, due, learned_on }) {
      fail((await db().from('ln_learning').upsert(
        { topic, answers, progress, due, learned_on, updated_at: new Date().toISOString() },
        { onConflict: 'user_id,topic' })).error);
    },
    async unlearn(topic) {
      fail((await db().from('ln_learning').delete().eq('topic', topic)).error);
    },

    // Every answer this account gave, oldest first, so the last one wins.
    async said() {
      const { data: rows, error } = await db().from('ln_confirmations')
        .select('scenario, step, outcome').order('created_at');
      fail(error);
      return rows;
    },

    // Save one answer. A screenshot goes up first, so a row never names a
    // file that is not there.
    async say({ scenario, step, outcome, note, file, commit }) {
      let path = null;
      if (file) {
        const session = await account.getSession();
        const ext = /png$/i.test(file.type) ? 'png' : 'jpg';
        path = `${session.user.id}/${crypto.randomUUID()}.${ext}`;
        fail((await client.storage.from('ln-confirmations').upload(path, file, { contentType: file.type })).error);
      }
      fail((await db().from('ln_confirmations').insert({
        scenario, step, outcome, note: note || null, shot_path: path, atlas_commit: commit,
      })).error);
    },
  };

  window.Rux = Object.assign(window.Rux || {}, { ln: data });
})();
