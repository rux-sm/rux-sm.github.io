---
type: plan
---

# Check the commit alone

## Goal

The commit hook's checks test exactly what is being committed, so another
session's unfinished files in this checkout never fail someone else's
commit, and no session ever has a reason to skip the hook.

## Decisions

- **The hook checks a copy of the commit.** It writes the staged version of
  every tracked file into a fresh folder in `.git/` with
  `git checkout-index --all --prefix=`, runs `tools/check.mjs` there, and
  deletes the folder. The copy is about 85 MB and takes a quarter of a
  second; the check itself takes about 40.
- **Git inside the check sees the same commit.** The check runs with
  `GIT_WORK_TREE` set to the copy and the real `.git` and index, so a check
  that compares files with git, as Notes' `check-build.mjs` does, compares
  the copy with what is staged.
- **What lives outside the tree is pointed to, not copied.** `ATLAS` is set
  to the atlas beside this checkout, and `design/node_modules` is linked
  into the copy, because neither is tracked.
- **The names sweep stays as it is.** It already reads the staged bytes.
- **CI does not change.** It checks a clean clone, which is already the
  commit alone.

## Questions

- Does any check write into the tree it checks, such as a build step that
  regenerates a page? A write into the copy is harmless, but a check that
  then compares with the working folder would be reading the wrong one.
- Are there checks that find the repository by walking up from their own
  file rather than from the current folder, and so would check this
  checkout instead of the copy?

## Tasks

- [ ] List every check `tools/check.mjs` runs and how each finds its files
      and git, and answer the two questions.
- [ ] Write the copy step into `.githooks/pre-commit`, with the copy's
      folder removed on every exit.
- [ ] Prove it: with another file left unfinished and unstaged, a clean
      commit passes; with the fault staged, the commit fails as before.
- [ ] Time a commit before and after, and say the difference in the commit
      message.
- [ ] Change `README.md`'s commit hook line and `AGENTS.md`'s "The four
      commands" paragraph to say the hook checks the commit alone.
