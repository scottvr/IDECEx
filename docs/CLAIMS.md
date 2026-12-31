# Claims

The exact format and rules for claims, for anyone writing a worker or acting as one by hand. The reasoning is in the [v0 brief](https://github.com/scottvr/workq/blob/main/workq-v0.md).

`TASKS.md` on the [target branch](#the-target-branch), which is the default branch unless a sprint is open, says what the project wants and what it has accepted. The `work-queue` branch says who is working on what. It holds one JSON file per task that has ever been claimed, at `.workq/claims/<task>.json`.

## The record

```json
{
  "task": "wq-3f9a1c2e",
  "state": "claimed",
  "heading": ["Parser"],
  "text": "Accept CRLF input. LF and CRLF fixtures should produce identical records.",
  "base": "<full commit SHA of the target branch when claimed>",
  "worker": "alice-laptop",
  "attempt": "at-91be04d7",
  "branch": "workq/wq-3f9a1c2e/at-91be04d7",
  "expires_at": "2026-12-29T18:30:00Z",
  "deadline": "2026-12-29T21:30:00Z",
  "pr": null,
  "reason": null,
  "target": "main",
  "worker_version": "0.2.0+85d1a6d",
  "version_attempt": "at-91be04d7"
}
```

Write it as JSON with two-space indentation, the fields in this order, and a final newline.

- **task**: `wq-` and 8 random hex digits. Kept for the life of the task. In `TASKS.md` it appears as `<!-- workq:wq-3f9a1c2e -->`, normally at the end of the task's own text. It counts anywhere in the task outside code and outside its [steps](#tasks-and-steps).
- **heading**, **text**, **base**: the locator. `heading` is the list of headings above the box, outermost first, leaving out level-1 (`#`) headings. `text` is the whole list item, including any indented paragraphs and plain bullets beneath it, without its box or ID comment, with each run of whitespace, including line breaks, as one space. [Steps](#tasks-and-steps) are part of it, each where it stands, with its bullet or number and its box always written `[ ]`, even when it is checked.
- **attempt**: `at-` and 8 random hex digits, new for every claim. The result branch is `workq/<task>/<attempt>`.
- **expires_at**: when the lease runs out unless renewed, in UTC. It shows that the worker is alive. The default lease is 60 minutes. Never later than `deadline`.
- **deadline**: when the attempt can no longer renew, in UTC. It limits a worker that is alive but not finishing. Set once, when the task is claimed, by default 4 hours later. Records written before this field existed lack it. They have no deadline, and none is added until the task is claimed again.
- **pr**: the pull request number once submitted.
- **reason**: why a task was paused or released.
- **target**: the branch the task was read from, `base` belongs to, and the pull request goes to. Set once, when the task is claimed. Records written before this field existed lack it. Their target is the default branch, and none is added until the task is claimed again.
- **worker_version**, **version_attempt**: the output of `workq --version` when a worker changes its own claim, and the attempt that version belongs to. A maintainer changing a record leaves them alone. Records written before these fields existed lack them; a version whose `version_attempt` is a different attempt counts as unknown, as does text that is not a version label. "Behind main" is only as fresh as the last `git fetch` or `git pull` in the clone, because workq's own fetches do not move `origin/main` (or `origin/HEAD`).

A record may have fields that are not listed here, written by a newer version. Keep them, after the listed ones, whenever you change the record.

Generate the hex digits with `openssl rand -hex 4`, or `secrets.token_hex(4)` in Python. Never make them up. If a new task ID already has a record, generate another.

| state | meaning | who may take the task |
|---|---|---|
| `claimed` | an attempt is running | nobody until `expires_at`, then see [Choosing a task](#choosing-a-task) |
| `submitted` | a PR awaits review | nobody |
| `paused` | an attempt failed or ran out of budget | nobody until the maintainer releases it |
| `released` | the task is free again | anyone |

## Tasks and steps

A task is a box with no other box around it. Boxes nested in it are its steps, and one worker does all of them. This is two tasks, and the first has three steps:

```markdown
## Import

- [ ] Support CSV input. `import data.csv` gives the same records as the JSON fixture.
  - [ ] Read the format, with quoted fields and CRLF line endings.
  - [ ] Add the `import` command, using the reader.
  - [ ] Document the command.

- [ ] Speed up startup. `--help` answers in under 100 ms.
```

**What counts as nested.** Nesting is Markdown list nesting, as GitHub displays it.

- A box needs a list marker: `-`, `*`, `+` or a number. Without one, GitHub shows plain text, and it is not a task or a step.
- A box is nested if it is indented at least to where its parent's text starts: two spaces under `- `, three under `1. `. One space makes a sibling. Four or more spaces past that point make it part of the parent's text and not a box. The way to write steps is with `-` and two spaces.
- Headings and plain bullets do not count as parents. A box under a plain bullet is a task, unless there is a box further out. Then it is a step of that one.
- Steps go one level deep. A box nested in a step is not supported, because it is unclear whether it is a part of the step or has to come before it.
- Leave a blank line between tasks, including after the last step of one, because different workers change them. Between steps it is optional, because only one worker does.
- There is no limit on the number of steps.

**How a task with steps is worked on.**

- One claim, attempt, branch and pull request cover the whole task. Only the outer box gets an ID.
- Steps are done from top to bottom. The worker checks a step's box when it is done, commits and pushes, and then starts the next. A step that is already checked is skipped.
- The outer box is checked last, when every step is. `workq submit` refuses before that. A worker that cannot finish pauses the task, as for any other.
- The record's `text` covers the steps, so rewording, adding, removing or reordering them changes the task. Checking one does not. The text of the first task above is ``Support CSV input. `import data.csv` gives the same records as the JSON fixture. - [ ] Read the format, with quoted fields and CRLF line endings. - [ ] Add the `import` command, using the reader. - [ ] Document the command.``
- A worker's pull request changes only its own task in `TASKS.md`: the box, the boxes of its steps, and the ID. It never adds a task. Ideas for more work go in the pull request's description, and the lead decides whether to publish them.

`workq status` shows how many steps are finished on the result branch.

## Tasks that need other tasks

A task can have a name, and can list the tasks it needs:

```markdown
- [ ] (reader) Read the CSV format.

- [ ] (fixtures) Add sample files.

- [ ] Add the import command.
  Needs: reader, fixtures
```

Different workers can do the first two at the same time, unlike steps, which one worker does in order. The third is eligible when both are finished, whoever did them. Until then it waits.

- **A name** is in parentheses at the very start of the task's text, and made of letters, digits and hyphens. Capitals matter. Only a task that others need has to have one. A name that nobody needs has no effect.
- **`Needs:`** starts a line of its own in the task, after any indentation, with a capital N. After it come names or IDs, separated by commas, all on that line. A task can have several such lines, and needs everything on them. It does not count behind the box itself or behind a bullet, or in code or a comment.
- **An ID** such as `wq-3f9a1c2e` works in place of a name. It is the one in the box's comment or, if the box has none yet, in its record.
- **In a task with [steps](#tasks-and-steps)**, only the task itself can have a name. A `Needs:` line in a step counts for the whole task, because one claim covers all of it.
- Both are part of the task's `text`, so changing either changes the task.

A needed task is **finished** when its box and those of all its steps are checked on the target branch, or it is in [`COMPLETED.md`](#finished-tasks) there. A pull request in review is not enough, because the new attempt starts from the target branch and must find the work in it. If the pull request is rejected, the task goes on waiting until another one is merged.

A name means the task in `TASKS.md` that has it, finished or not. If none does, it means the latest entry in `COMPLETED.md` that has it. So a name can be used again once the earlier task has moved there.

Needs matter only when a task is claimed. Whoever holds a task keeps it, and may renew and submit it, whatever happens to the tasks it needed.

## Holds

A maintainer can reserve an unclaimed task for a worker without claiming it. `workq hold TASK
--for NAME` holds it for the worker IDs `NAME` and `NAME-` followed by anything, for 24 hours or for
as long as `--minutes` says. While it is held, a random `workq claim` skips it for everyone else
and gives that as the reason, while the worker it is held for gets it before any other task.
Naming the task with `workq claim TASK` also respects the hold. The task can be named for a hold by
its ID, its name in parentheses, or its text, and it need not have an ID yet.

The hold ends when the task is claimed, when its time is up, or with `workq hold TASK --end`.
`workq hold` lists the holds, and `workq status` shows them. Holding a task that is claimed,
finished, or already held is refused.

Holds live in a `holds` field of `.workq/config.json`, not in claim records, so an older copy of
workq can still read the queue, although it does not respect holds. Opening, closing, and ending a
sprint keep them, and closing a sprint does not wait for them. Worker IDs are not checked against
GitHub: a hold is an agreement between workers following these rules, not a lock.

## The target branch

New work comes from one branch, the target. `.workq/config.json` on `work-queue` names it:

```json
{"target": "sprint/first"}
```

- Without that file, the target is the remote's default branch.
- A `target` of `null` offers no work. Claim nothing. `workq sprint close` sets it to `null`, and `workq sprint end` makes the default branch the target again once that sprint has been delivered.
- `closing` names the last sprint once `workq sprint close` has set the target to `null`, so that running it again carries on. It does not affect claiming. While it is set, `workq claim` and `workq sprint close` mention `workq sprint end`. That command refuses while a sprint is open or the last one has not been delivered, and running it again changes nothing.
- The file may have other fields, including `holds` (see [Holds](#holds)). Keep them when you change it.
- If the file cannot be read, has no `target`, or names a branch that does not exist, claim nothing and report it.

Read the file from the same commit of `work-queue` as the records. It decides only what can be claimed. An attempt keeps the `target` in its record, so it can still be renewed, submitted, paused or released after the file changes, and its pull request goes to the branch it started from.

## Changing a record

Every change is one commit touching one record, pushed to `work-queue` without force. The push is what makes it true.

If the push is rejected, somebody else changed the queue first. Discard your commit, fetch, and decide again from the new state. Never rebase or merge a claim and push it. When the change was to a task you already hold, deciding again means confirming that you still hold it and then making the change again.

Before renewing, submitting, pausing or releasing, fetch and confirm that the record is still `claimed` and still carries your `attempt`. If not, you have lost the task: change nothing and stop work on it. If it does, you may renew even after the lease has expired, but not once the deadline has passed.

Renewing sets `expires_at` to one lease from now or to `deadline`, whichever is earlier, and never changes `deadline`. Once `expires_at` equals `deadline`, there is nothing left to renew. After the deadline the task can be taken over like any other expired claim. Until that happens you still hold it, and may submit, pause or release it.

A new attempt on an existing record replaces `heading`, `text`, `base` and `target` with current values and sets a new `deadline`.

The maintainer may change any record.

## Choosing a task

A worker holds one task at a time. Before choosing, look for a record that is `claimed` and names your worker ID, on any target and whether or not its lease has expired. If there is one, you still hold that task, perhaps from before a crash. Do not claim another:

- Before its deadline, renew it and carry on with the same attempt. If its result branch already has a pull request, all that is left is to submit it.
- After its deadline, it cannot be renewed. Submit, pause or release it before claiming again.

`workq claim` does this for you: it renews the claim if it can, prints that record, and says that you already held it. If another worker has retaken the task, the record names them, you hold nothing, and you choose as usual. This is why a worker ID must be unique: two workers sharing one would be given the same attempt.

`workq claim` applies these rules. Read `TASKS.md` from the latest target branch, never from a pull request. Find every eligible box, then pick one at random, so that workers starting together rarely want the same one. By hand, number the eligible boxes from 1 and run `python3 -c "import secrets; print(secrets.randbelow(COUNT) + 1)"` with their count. Do not choose by preference. If your push is rejected and your task is still free, claim the same one again.

`workq claim TASK` claims one particular task instead of choosing at random. `TASK` can be a task's ID, its name in parentheses, or its whole text. If exactly one unchecked box on the target branch matches it that way, that box is the one, even when another task's text starts with `TASK`. Otherwise `TASK` can also be the start of a task's text, as long as exactly one unchecked box matches; two boxes with the same whole text are still refused. If none matches, several match, or the matching task is not eligible, the command gives the reason, claims nothing else, and exits as it does when nothing is eligible. After a lost race it tries that task again only if it is still free. The same rule chooses the task a worker already holds when it names one; if it holds a different task, the command says which one and changes nothing. A lead can use this with `--worker` to reserve a task for somebody.

When `workq claim` picks at random, it skips a task if this worker ID paused it or was rejected on an earlier attempt at it, and lists that as the reason instead. Another worker can still take it, and this worker can still get it by naming it with `workq claim TASK`, as when the maintainer has changed something and wants it tried again. An earlier attempt that only expired does not count. This is read from the history of the claim record; it stores nothing new.

`workq claim --wait MINUTES`, with or without `TASK`, applies the same rules again every 10 minutes, or as often as `--every MINUTES` says, until it has claimed a task or the time is up. While it waits, it also keeps trying if the remote or GitHub cannot be reached. It stops at once if waiting cannot help: the remote refuses the push, a record cannot be read, or the worker holds a different task than `TASK`. After Ctrl-C it prints the record if it had just claimed a task, and the worker then holds that task.

Every eligible task can be worked on by itself, in any order. A task that depends on another says so, as described under [Tasks that need other tasks](#tasks-that-need-other-tasks), and is not eligible until that one is finished. A box is any list item GitHub would show with a checkbox. The boxes to choose from are those of tasks, never [steps](#tasks-and-steps). Ignore boxes inside code, HTML comments and block quotes.

1. A checked box is finished.
2. Find the box's record by its ID comment. If the box has no ID comment, find the record whose `heading` and `text` match exactly.
3. No record, or `released`: eligible, unless step 6 says otherwise. Reuse the ID if there is one.
4. `submitted`, `paused`, or `claimed` with time left: not eligible.
5. `claimed` and expired: look for a pull request from any `workq/<task>/` branch. An open one reserves the task. Otherwise it is eligible as a new attempt under the same ID, unless step 6 says otherwise.
6. Look for `Needs:` lines in the task. Look up each name or ID on them, in `TASKS.md` and then in `COMPLETED.md`, both from the same commit of the target branch. If any of those tasks is not finished, this one is waiting: not eligible.

Some situations need the maintainer. Report them and do not guess:

- **Two untagged boxes with the same heading and text.** Neither is eligible.
- **Several records matching one untagged box.** The box is not eligible.
- **Several boxes for one record.** Boxes that carry the same ID are not eligible. Nor is an untagged box whose matching record belongs to a box that carries its ID.
- **A checked box with an unchecked step.** The task is not finished, and cannot be claimed either.
- **A step that carries an ID, or has a claim record of its own.** The task is not eligible. A record is the step's own if its `heading` and `text` match the step as if it were a task, unless its ID is on another box or in `COMPLETED.md`.
- **A box nested in a step.** The task is not eligible.
- **Text in a task that looks like a box but is indented too far to be one.** The task is not eligible, because a step may be missing. This does not apply to fenced code blocks, so put examples in those.
- **A task that needs something unclear.** It needs a name or ID that no task has, or that several boxes in `TASKS.md` share, checked or not, or its `Needs:` line is not a list of names and IDs. The task is not eligible. The boxes that share the name are not affected.
- **Tasks that need each other in a circle**, or a task that needs itself. None of those in the circle is eligible.
- **A record that cannot be read.** Claim nothing until it is fixed.
- **A record that has lost its box.** It is `claimed`, `submitted` or `paused`, no box on its own target or the current one carries its ID or matches its locator, it is not a step's own record as above, its pull request has not been merged, and its ID is not in [`COMPLETED.md`](#finished-tasks) on the current target (or on the default branch, if the target is `null`). Someone probably edited the task. Until that is settled, claim only boxes that have an ID or an existing matching record.

## Finishing

Merging the pull request checks the box and puts the ID in `TASKS.md`. The record can stay as it is. When a pull request is closed without merging, the maintainer sets the record to `released`, or to `paused` if nobody should retry yet. The attempt never opens a second one, even if the first was closed before it was recorded.

`workq reject PR --reason WHY` does this for the maintainer: it puts the reason on the pull request, closes it, and releases the task, or pauses it with `--pause`. If the pull request was never recorded, it is recorded first, so that nobody takes an expired claim halfway through. It can be run again after a failure.

`workq submit`, run in the attempt's checkout, does everything from checking the box to recording the pull request. It can be run again after a failure.

## Finished tasks

Checked boxes move from `TASKS.md` to `COMPLETED.md`, so that workers do not have to read them. `workq sprint close` moves them in the sprint's pull request. In a repo without an open sprint, `workq tidy` opens a pull request that does only that. Nothing else writes `COMPLETED.md`. Workers leave it alone.

A box moves if it is checked, carries an ID, and its record's latest attempt has a merged pull request. Any other checked box stays in `TASKS.md` and is reported, as is one that:

- has an unchecked step
- shares its ID with another box
- has an ID that is already in `COMPLETED.md`
- cannot be removed without changing how another task reads

A task and its steps move together, as one entry. Everything else in `TASKS.md` stays as it was, except that where the blank lines above and below a moved box meet, only the one next to each neighbor is kept. A gap therefore never grows past two blank lines, and one can be left at the start or end of the file.

So a result in review that checks the box above or below still merges cleanly, as long as a blank line separates the boxes. The exception is a box that already had two or more blank lines above it, perhaps because the one before it moved earlier. Git cannot tell which of them stayed, and a result that checks the box below conflicts. Settle that by keeping the moved box out of `TASKS.md`.

The record on `work-queue` stays. The task is finished whether its box is in `TASKS.md` or `COMPLETED.md`.

An entry in `COMPLETED.md` looks like this:

```markdown
## sprint/first

### wq-3f9a1c2e: PR 12, 2026-12-29, alice-laptop

Section: Parser / Files

- [x] Accept CRLF input. LF and CRLF fixtures should produce identical records. <!-- workq:wq-3f9a1c2e -->
```

- The level-2 heading is the target the task was claimed from: a sprint, or the default branch. New entries go at the end of the file, under a new heading unless the last one is the same, so a target can appear more than once.
- The level-3 heading has the task ID, the number of the merged pull request, the UTC date it was merged, and the worker ID. The worker ID is everything after the date's comma, and may contain commas itself.
- `Section:` lists the headings the task was under, as in a record's `heading`, joined by ` / `. It is left out if there were none.
- The box is the whole list item as it was in `TASKS.md`, with every paragraph, its steps and its ID comment, less its own indentation. Read as `TASKS.md` is, it gives the same text and ID.
