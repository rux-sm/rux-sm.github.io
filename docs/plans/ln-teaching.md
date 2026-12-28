---
type: plan
---

# Plan: teach LN from atlas and Notes alone

## Goal

Atlas and Notes are the one place LN is taught. Atlas says for every topic
what it holds, what is tested and what is still unknown, and it grows each
time LN is open. Notes teaches a topic only once it is proven, gives the
learner something to do in LN and not only to read, and sends what the learner
struggled with back to atlas.

TPOP is brought up to this standard first, so every later topic has a model.
[notes-learn.md](notes-learn.md) decides Learn's six steps, and nothing here
changes them.

## Decisions

### Ready to teach

A topic is ready when all of these are true. Each is read from atlas, never
set by hand, so the answer cannot drift from the library.

| It needs | Read from |
| :--- | :--- |
| Every task of its guide walked on the text it has now | the tasks' `walked:` stamps and their walk files |
| A guide that ends at a result the learner can see, such as stock in the warehouse | the guide's last task |
| No open gap about how LN decides | the issues its idea names |
| Infor's help filed for each session it runs | `evidence/help/` |
| A lab | the topic's step 4 |
| What to learn first | the course file |
| One picture | the topic's idea |

- **An agent's walk counts,** as atlas's walk rules already say, so a Claude
  session in rux's logged-in LN can bring a topic to the bar.
- **Atlas's check holds the bar once TPOP passes it,** so the check starts
  with nothing excused. Until then TPOP stays in Learn as it is.
- **A topic below the bar is not exported.** Its row in the coverage report
  says which line it fails.

### The lab

- **The lab is step 4, Guess and run, and stays inside the six steps.** It
  holds up to three cases, each a guess, a run and what happened, chosen so
  the learner sees every outcome. TPOP's are plenty of stock, a need beyond
  the days LN looks ahead, and a need inside them.
- **Building the situation is a task in the guide,** such as making a
  shortage with a production order, because the guide is where steps live and
  another topic can use it.
- **A lab uses the training company's test items and says how to put things
  back,** so a learner's runs do not pile up.

### Questions that ask for a fix

One of a topic's three Return questions is a problem to solve: what the
learner sees, and the question why. Remembering a word and finding a fault are
different skills, and a consultant is paid for the second.

### The course

- **The course is one file in atlas, `maps/course.md`:** the topics in the
  order to learn them, each naming the topics it needs first.
- **Learn lists topics in that order and says "Learn this first" on one whose
  needs are not learned.** It does not lock it, because a reader may know the
  earlier topic already.
- **Atlas's learning plans decide what is studied in each area;** the course
  file only puts the resulting topics in order.

### The coverage report

`tools/build.py` writes `build/course.md`: every topic in the course with one
state, and the first thing it lacks.

| State | Means |
| :--- | :--- |
| No data | Nothing in `evidence/` names it |
| Collected | Evidence is filed and nothing is written |
| Written | An idea and a guide exist |
| Tested | Every task is walked |
| Ready | It meets the bar |
| Taught | Its topic is in Learn |

### The test queue

- **Every open issue a run in LN can settle is a queued test.** `issues.md`
  already marks them, and `tools/build.py` lists them in `build/queue.md` in
  course order, so the next topic's unknowns come first.
- **A session with LN open works from the top of the queue,** records a walk,
  and mines every capture as atlas's loops say.

### What the learner struggled with

- **`tools/sync.py` brings home the owner's Learn rows:** each Not yet mark
  and each Still confused about line, by topic and question, into `inbox/`.
- **A question missed twice, or any confused line, is a reason to rewrite**
  the idea, the guide or the question itself.
- **Only the owner's rows come home,** because another reader's words are
  theirs.

### Mixed review

Once two topics are learned, Learn offers Review: three questions drawn from
every learned topic, once a week, unscored. Old topics fade unless they are
asked again beside new ones.

### Left out

Scores and streaks, an answer from Claude inside Notes, locked topics,
reminders by email or phone, and a topic the reader writes on the page.

## Questions

- **Do the basics become topics before SIC?** The plan's answer is yes:
  checking inventory, shipping from stock, purchase to receipt, a warehouse
  transfer and a production order. TPOP leans on all of them, and their guides
  are already verified, so each needs only its words, lab and questions.
- **Is one picture a topic worth its cost?** The plan's answer is yes, drawn
  the way atlas's maps are drawn, starting with TPOP's two warehouses.

## Tasks

- [ ] TPOP, the amount: run it in company 4100 for a need that is not 300,
      settle how the safety stock enters the quantity, and close OI-394.
- [ ] TPOP, the second half: ship and receive transfer `010000208`, and end
      the guide where the stock has arrived.
- [ ] TPOP, the help: file Infor's help for Generate Orders (TPOP) and the
      Supply tab, and close OI-361.
- [ ] TPOP, the walk: walk both tasks on their present text with a walk file.
- [ ] TPOP, the lab: write the task that makes a shortage, the three cases in
      step 4, the problem question and what it needs first.
- [ ] In atlas, let a topic hold several cases in step 4 and mark one Return
      question a problem, and export both.
- [ ] In Notes, draw the cases, the problem question, and the picture on Why.
- [ ] Write `maps/course.md`, and have `tools/build.py` write the coverage
      report and the test queue.
- [ ] In Notes, order Learn's list by the course and say what to learn first.
- [ ] Have atlas's check hold the bar, once TPOP passes it.
- [ ] Bring the owner's Learn rows home in `tools/sync.py`.
- [ ] Write the next topics in course order, each to the bar.
- [ ] Add Review to Learn.
