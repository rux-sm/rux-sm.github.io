---
type: plan
---

# Plan: Ask, a question answered from the library

## Goal

Type a question in Notes in your own words and get a short answer from the
library, with links to the pages it came from. In the middle of a guide, ask
about the step you are on. When the library does not know, Notes says so, and
the question goes home to atlas as something to find out.

## Decisions

### What it is for

- **Its one job is to find and explain what atlas already holds.** Atlas is
  large and careful, so what a reader lacks is the way in, not more text.
- **Search already takes a plain question, and costs nothing.** It finds the
  right page for most; Ask is for the rest, and for saying what the page means.
- **Ask comes in this order:** a question on the Search page, a question on a
  step, then what the library could not answer sent to atlas.

### What the reader sees

- **There is one box.** Results show as you type, as now, and an **Ask**
  button beside them sends the question. Nothing is sent while typing, because
  each answer costs money.
- **The answer sits above the results:** at most three short sentences, or
  short numbered steps, then up to three links to its pages. More comes only
  when asked for.
- **Guided's Stuck? fold ends with Ask about this step.** The function is told
  the task and the step, so the reader does not have to explain where they are.
- **An answer from a page nobody has walked in LN says so,** in the words the
  page uses.
- **A follow-up question is allowed,** and the last three exchanges go with it.
- **While it works the page says Looking in the library,** and a failure says
  plainly what happened and keeps the question in the box.

### What it may say

- **It answers only from atlas,** never from general knowledge of LN or of
  another ERP, which is atlas's own rule.
- **Every link is a citation Claude returned, never an address it wrote.**
  Pages go to Claude as `search_result` blocks, which the API cites by itself.
- **An answer with no citation is not shown.** The page says the library has
  nothing on it yet, and offers the nearest pages.
- **It changes nothing.** It has no tool that writes, so words inside a page
  cannot make it act.

### How it is built

- **It copies the shape of `scheduler/chat/`:** an Edge Function, `notes-ask`,
  in the `ruxio-apps` project, with its rules in a `handler.ts` a check runs
  against a stand-in Claude, and its connections in an `index.ts`.
- **The loop stays ours, on the Messages API,** as the Scheduler's is. Managed
  Agents do not return citations in their answers, and citations are what keeps
  this honest.
- **It has two tools, search and read a page.** The function searches with the
  reader's question before Claude is called, so most answers take one round,
  and a loop stops after four.
- **The function ranks with `notes/rank.js`, as the page does,** so the two
  never disagree.
- **It reads the pages the site already publishes,** `notes/search.json` and
  `notes/data/atlas/`, so an answer matches the page and nothing is copied into
  the database.
- **The private shelf is read with the asker's own log-in,** so
  `platform.ln_private`'s rule decides who sees it. It is searched by heading
  and sent one section at a time, because its longest page is about 70,000
  characters.
- **The model is `claude-opus-5-6` at `medium` effort, with fallbacks on,** and
  a cheaper one is chosen only if the test questions show no loss.

### Who, and what it costs

- **The owner alone can ask at first,** and the function checks it. Opening it
  to a Notes account needs a daily limit for each account first.
- **The owner links a Claude key on the Account page,** in a Claude part only
  the owner sees, as the Scheduler's Settings does: pasted once, checked with
  Claude before it is kept, shown afterwards by its last four characters, and
  removed with a button. Notes has no settings page, and Account is already
  where the owner's settings for these apps are.
- **The key is kept in `platform.claude_keys`, which no account can read;** only
  the function reaches it.
- **It may be the same key the Scheduler uses,** pasted again here, because the
  two projects share nothing. A second key from the same Console account is
  better: it costs nothing, and either can be turned off alone.
- **The function keeps the monthly limit itself,** by adding up what its own
  answers cost and refusing the next one at the limit, so it holds even when
  the key is shared. The Account page shows what is spent this month.
- **Each question is a row in one new table, `platform.ln_questions`:** the
  question, the page and step, the answer, its links, whether it was found,
  and its cost. An account reads only its own rows; the function writes them.

### What goes back to atlas

- **`tools/sync.py` brings home the owner's questions that found nothing, and
  those marked Not right,** into atlas's `inbox/`, as it does confirmations.
- **A question is a lead, not a fact.** An atlas session decides whether it is
  a new issue, a page to write, or a word search should know.

### How we know it works

- **The questions are `notes/tools/search-questions.json`,** each with the pages
  that answer it. Those with no page have no answer in the library, and must
  get the not-in-the-library reply.
- **A free check of the handler runs on every commit,** beside Search's own.
- **The paid run asks Claude all 30,** only when rux says yes, and reports what
  was right, wrong and spent.

### Later, once Ask is used

- **Learn's Explain step compared by Claude,** in place of Copy for Claude, once
  rux has finished one topic and wants it.
- **A screenshot of LN, answered with which screen it is and what comes next,**
  once Ask is trusted.

### Left out

- Answers while typing, a chat bubble on every page, and summaries nobody asked
  for, because each adds something to look at.
- Writing or changing a guide from Notes, because atlas's checks and walks are
  what make a guide true.
- Doing things in LN, and searching the web.
- A connector for the Claude app, though the two tools are kept in a file of
  their own so one could be added.

## Questions

1. [notes-learn.md](notes-learn.md) and [ln-teaching.md](ln-teaching.md) both
   leave out answers from Claude inside Notes, for the cost and the secret key.
   Does this plan replace that?
2. What is the most it may spend in a month? $10 is suggested.
3. May it read the private shelf for the owner? That text rests on Infor's
   help, it would go to the Claude API, and this model keeps it for 30 days.
   Without it, Ask knows the guides but not what each field means.

## Tasks

- [ ] Change the lines in notes-learn.md and ln-teaching.md that question 1
      names, and keep Learn's own rules there.
- [ ] Add `platform.ln_questions` and `platform.claude_keys`, their SQL shown to
      rux first, and add them to `docs/database-access.md`.
- [ ] Run atlas's `tools/sync.py`, so the shelf holds every session and idea.
- [ ] Build `notes-ask` with its check, and deploy it.
- [ ] Put the Claude part on the Account page, with Link, Remove and this
      month's spending, and rux links a key.
- [ ] Put Ask on the Search page, with its answer, links and Not right.
- [ ] Make a paid run of about 30 of the questions on rux's yes, and settle the model
      and effort.
- [ ] Put Ask about this step in Guided's Stuck? fold.
- [ ] Bring unanswered and Not right questions home in `tools/sync.py`.
