---
type: plan
---

# Plan: Learn, a way to study a topic in Notes

## Goal

One page in Notes that takes a reader through any LN topic the same way every
time, one small step on a screen, and keeps what they wrote. Afterwards they
can explain the topic simply and run it in LN without the guide.

The reader has ADHD and dyslexia, so a step is short, asks for one thing and
shows one obvious next move. A reader can stop after any step and find it
again on another device.

## Decisions

### The six steps

Every topic has the same six steps in the same order, because a routine that
never changes leaves only the topic to learn.

| Step | The page shows | The reader does |
| :--- | :--- | :--- |
| 1. Why | The idea in one paragraph | Finishes "This fixes the problem of" |
| 2. Words | Up to five words, meanings hidden | Says each in their own words, then shows the meaning |
| 3. Look | One LN session and what to find on it | Finds it in LN and changes nothing |
| 4. Guess and run | Up to three cases, each with how to set it up and the guide | Writes a guess, runs the case, writes what LN did, then compares |
| 5. Explain | An empty box | Explains the topic without looking, then compares with a short answer |
| 6. Return | Three questions, one a fault to find, the next day and a week later | Answers each, then shows the answer |

- **The answer stays hidden until the reader has written something,** because
  trying to remember is what makes it stick.
- **The reader judges their own answer,** with two buttons, I had it and Not
  yet. Not yet brings that question back the next day.
- **Nothing is scored.** There are no points, streaks or percentages, as
  [ln-guide.md](ln-guide.md) decides. That plan also leaves out a
  check-yourself at the end of a process, and Learn's questions replace that
  line: they sit on their own page and never inside a guide.
- **The questions come back after a day, then after a week.** A topic is
  Learned when both returns are answered I had it, and can be started again at
  any time.
- **"Still confused about" is on every step,** one line that stays with the
  topic, because a question is easy to lose while reading.

### Where it is

- **Learn is one entry in the side nav, above Sessions,** and opens a list of
  topics: the one in progress first, then the ones due to return, the ones
  not started and the ones learned.
- **Home shows one Learn tile,** and only while a topic is in progress or due,
  naming the topic and its next step. Home keeps its one question.
- **A topic is `notes/learn/<topic>.html`,** drawn like Guided: one step at a
  time with Back and Next at the foot, on every screen size.
- **Step 4 opens the guide that already exists** and comes back to the topic
  after it, so no step of a guide is written twice.
- **My card is a page of its own,** opened from any step, and shows everything
  the reader wrote for the topic. **Copy for Claude** copies it to paste into a
  chat, where Claude says what is missing; an answer inside Notes would cost
  money each time and need a secret key on a server.

### Where the content comes from

- **A topic is written in atlas and generated like every other page.** It is an
  experiment in atlas's `experiments/`, whose format already has answer spaces,
  pass conditions and answer keys, with one section for each step.
- **A topic points at its idea and its guide** and never restates them. It adds
  only the words chosen, what to look for, the guess and the questions.
- **An answer is published only after rux has read it,** which atlas's
  `reviewed:` line already enforces.
- **A topic is listed only when its idea and guide exist.** Asking a Claude
  session to "Learn" something new is how one gets written.

### What the reader writes

- **It is kept in the database, in one new table, `platform.ln_learning`** in
  `ruxio-apps`: one row for each account and topic, holding the step, the
  answers and the next return date.
- **Each account that can open Notes reads and changes only its own rows,**
  and nobody else's answers ever reach a page.
- **It saves on Next and when the reader leaves a box,** and says Saved, or
  says plainly that it could not save and keeps the words on the screen.

### What a topic must be first

[ln-teaching.md](ln-teaching.md) decides when a topic is ready to teach, the
order of topics, and what comes after the first one.

### Left out

Reminders by email or phone, a topic made by the reader on the page, printing,
and sharing a card with another person.

## Questions

None open.

## Tasks

- [ ] rux studies TPOP with it, and the steps are changed by what got in the
      way before a second topic is written.
