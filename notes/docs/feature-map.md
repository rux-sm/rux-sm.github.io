---
type: reference
---

# Feature map

Where each Notes feature is on screen, how to reach it, what it needs
first and which files own it, named as the screen names it. How to check
a page without saving is `../../docs/checking-in-a-browser.md`.

**Every page is generated.** `tools/build-views.mjs` writes every page,
`index.html`, `search.html`, `confirm.html` and `search.json` included,
from `data/atlas/`; what a page does in the browser is `app.js`, and what
it reads after log-in is `data.js`. A change to a page is a change to the
generator, or upstream in atlas. Every page needs a log-in with Notes; the
*owner* sees more, as the rows say. Files are in `notes/`.

## Pages

The ☰ side nav holds Home, one item per process, Learn, Sessions and Ideas.
The header's name goes Home. Learn is there once a topic's answers have been
read and marked so in atlas.

| Page | Address | Reached by | Writer |
| :--- | :--- | :--- | :--- |
| Home | `index.html` | the header's name, Home | `home()` |
| A process | `follow/<process>.html` | Start here, the side nav, search | `processPage()` |
| A task | `do/<task>.html` | a process's Summary or Procedure, Start, Next task, search | `task()` |
| Tasks | `do/index.html` | a loose task's Back, a search hit for a side task; not in the nav | `taskIndex()` |
| Learn, a topic, My card | `learn/index.html`, `learn/<topic>.html`, the same with `?card` | Learn; Learn on the topic's process page; Home's tile | `learnIndex()`, `topicPage()` |
| Sessions, a session | `screens/index.html`, `screens/<code>.html` | Sessions; a session named in a step | `screenIndex()`, `screenPage()` |
| Ideas, an idea | `ideas/index.html`, `ideas/<idea>.html` | Ideas; a task's Related | `ideaIndex()`, `ideaPage()`, `overviewPage()` |
| Search | `search.html?q=` | any search box | `searchPage()` |
| Still to confirm | `confirm.html` | the owner's tile on Home | `confirmPage()` |

A task or process reads `?walk=<step>` to open Guided at that step,
`?full` to show the Document on a phone, and `?print` to print on arrival.
`#step-<n>`, `#task-<k>` and `#ref-<n>` land on a row, a task or a
Reference item.

## Home

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Search box, Clear | the top | — | `app.js` |
| Carry on, Forget where I stopped | under the search | a walk left at step 2 or later in this browser | `app.js` |
| Learn | a tile under Carry on, naming the topic and its step or its questions | a topic in progress or due | `learn.js` |
| Start here | one tile per process, with its walked status | — | `build-views.mjs` |
| Still to confirm | a tile counting tasks nobody has walked | the owner | `app.js` |

## A task

A task is one file with two views. A wide screen opens the **Document**;
a phone opens **Guided**, one step at a time.

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Walk it, Print | the Document's top | — | `app.js` |
| Steps table | the Document: Step, Action, You should see, with Example and Write down, a line to write on for each value, or in Rux 100 on a screen their names alone | — | `build-views.mjs` |
| Screenshot | under its step | a log-in with Notes; a signed link for ten minutes | `data.js` |
| If something goes wrong, Variations, Sessions used, Related | the Document, below the steps | Related is screen only | `build-views.mjs` |
| Check the result, Sign-off, the brand block | paper only | Prepared by and Client are filled for the owner | `build-views.mjs`, `app.js` |
| Back, Next | Guided's foot bar; arrow keys and a swipe too | — | `app.js` |
| Write down boxes, Your values | Guided; values carry to later steps | kept in this browser until Start a new run | `app.js` |
| Stuck?, Why LN works this way | Guided's folds | — | `build-views.mjs` |
| Read it to me, Document | under a Guided step | a browser that speaks | `app.js` |
| It matched, It was different | under a step nobody has walked | the owner; Send saves the answer and a screenshot | `app.js`, `data.js` |

A process page has the same Walk it, here Start, and Print, then Summary,
Procedure, What comes next, Reference and Known gaps.

## Learn

A topic is six steps, one screen at a time: Why, Words, Look, Guess and run,
Explain and Return. What is written is saved to the account; without a log-in
it lasts until the page closes. Every row is `learn.js`, over markup from
`build-views.mjs`, and `data.js` saves it.

| Feature | Where | Needs |
| :--- | :--- | :--- |
| Carry on, Back today, Not started, Coming back, Learned | the list's groups, each shown when it holds a topic | — |
| Back, Next | the foot bar | something written, for Next |
| Show the answer, then Not yet or I had it | the foot bar, on a screen with an answer | something written |
| A case: a guess, then I ran it with how to set it up and the guide's button, then what LN did | step 4, once for each case | something written, for the guess and the result |
| Put things back | the last screen of step 4 | — |
| Still confused about | a fold under every screen | — |
| My card, Copy for Claude, Start again | a link under every screen | something written, for the buttons |
| Come back tomorrow, My card, Done | after step 5 and after each return | — |

## Search, sessions and ideas

| Feature | Where | Needs | Files |
| :--- | :--- | :--- | :--- |
| Results as you type, for a question or a name | Search: the best eight first, then the rest as Tasks, Processes, Problems, Sessions, Ideas, ten each with Show all | — | `app.js`, `rank.js` |
| Ask, with its pages and Not right | under the search box; an answer sits above the results, and the next question may follow on from it | the owner, and a Claude key linked on Account settings | `ask.js`, `ask/`, `data.js` |
| Code copy chip | a session's page | — | `build-views.mjs` |
| The full text | a session's or idea's page | the owner | `data.js` |
| The order-to-shipment grid | the first idea on Ideas, its lines drawn in the browser | — | `app.js` |
| An idea's picture | under the explanation on an idea's page and on Why, a topic's step 1: two lanes across, stages down, a numbered tile opening its task | an idea atlas gave a picture | `picture()`, `app.js` |

## Printing

Print on a task or process prints a clean copy in light ink, on Letter,
with the title and date at each page's foot and Page N of M. From the
iPhone home-screen app it hands the page to Safari with `?print`.
`print.css` and `build-views.mjs`'s `paper()` own it, and
`tools/check-paper.mjs` reads the PDFs.

## Settings kept in the browser

`ln-progress` is where Carry on goes; `ln-values` holds the Write down
values of each run. What is written in Learn is in the database,
`platform.ln_learning`, and not here. A test never presses It matched, It was different or
Send: each one saves an answer for the owner.
