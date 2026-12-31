# Tasks

Unchecked boxes are work this project wants. A box is checked by the pull request that does the work, and counts once that is merged. Workers pick an available box at random. If a task depends on others, start each of those with a name in parentheses, such as `(reader)`, and give the task a line of its own that lists them, such as `Needs: reader, fixtures`. It waits until they are merged. Every other task must be workable on its own, in any order. Boxes nested in another box are the steps of one task, which one worker does from top to bottom.

Write the outcome, and how a reviewer can tell it was achieved. Leave a blank line between tasks. To reword a task somebody has already claimed, talk to them first.

Replace the example below with your own headings and boxes. Workers ignore it, because it is in a code block.

```markdown
## Parser

- [ ] Accept CRLF input. LF and CRLF fixtures should produce identical records.

- [ ] Preserve empty fields at the end of a record. A fixture with two of them reads and writes back unchanged.
```

## Calculator

- [x] (tests) Make the calculator testable from the command line. `node --test` at the repo root passes on Node 22 with no packages to install, and covers solving for every variable in both the Drake and Rare Earth models. The page still loads in a browser without a build step and behaves as before. A short `AGENTS.md` says how to run the tests and how to serve `web/` locally. <!-- workq:wq-667d9fab -->

- [x] Make "Randomize Unlocked!" work whatever is being solved for, and produce values the inputs accept (issue #5). Today it throws a TypeError when solving for anything but N, because N has no random range.
  Needs: tests

  Tests show that, for every solve-for choice in both models, randomizing does not throw, leaves locked values alone, and gives each other input a value that is within its allowed range and on its field's step, so the browser shows no "nearest valid values" hint. <!-- workq:wq-9299cdea -->

- [x] Keep small results accurate. Today N is rounded to 4 decimals and then read back, so with L = 1, f_i = 0.0001 and the other defaults, N shows as 0.0000 and solving for L gives 0 instead of 1.
  Needs: tests

  Tests show that changing what is solved for, without editing a value, leaves every variable the same to within floating-point error. A nonzero result is never displayed as zero. A value the user types is used as typed. <!-- workq:wq-aeac7c58 -->
