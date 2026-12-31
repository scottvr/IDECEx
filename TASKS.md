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

- [x] Never leave the user with a wrong or impossible answer and no explanation. Today solving for f_p with N = 1000 shows 10000 for a fraction, with no message, and clearing a field leaves the old result on screen, also with no message.

  Tests show, in both models, that: a solved value outside its allowed range is still shown, with a message saying that no valid value of that variable fits the others; an empty or invalid field gives a message naming it, and the result field is blank instead of stale; and each message stays until its cause is gone, and then disappears. The page has one message area, not two with the same ID. A field holding a calculated value, such as N = 0.0200 after switching to solve for L, does not get the browser's "nearest valid values" hint, and "Randomize Unlocked!" and the arrows of the fields still work. <!-- workq:wq-430e35c2 -->

## Charts

- [x] Make the charts say what they show. Today the distribution chart's legend reads "undefined" until N has taken two different values, its vertical axis says "Probability" although it counts calculations, and the page records three calculations before the user has done anything.

  Tests show that: the distribution chart has its proper label and axis titles for zero, one and several calculations, and its vertical axis is named for what it counts; opening the page records one calculation; and each edit, reset, randomize, change of what is solved for or change of model adds at most one. Traces still can be started, cleared and switched. <!-- workq:wq-6454108e -->
