---
name: Git Checkpoints and Pushes
description: Commit and push this robot repo safely at checkpoints. Use whenever work reaches a verified milestone, before risky changes, before competitions, or when asked to commit/push/save progress.
---

# Git Checkpoints (BioBuzz)

Remote: `origin` → `git@github.com:Robotic-Conspiracy/BioBuzz.git`. Default/deploy branch: `master`.
SSH auth only — if `git push` hangs or asks for a password, SSH keys are missing; stop and tell the user.

## When to commit

Commit **only at a verified checkpoint**, never mid-edit:

| Checkpoint | Action |
|---|---|
| A coherent change compiles + tests pass | `commit` (one logical change) |
| A requested task/feature is finished | `commit` + `push` |
| Before a risky refactor / big experiment | `commit` current good state first ("checkpoint" commit) |
| After live tuning values are finalized in code | `commit` (message states the new value) |
| Before a competition / practice field session | `commit` + `tag` + `push` |
| End of a work session with uncommitted work | commit only if it builds; otherwise stash and tell the user |
| Broken code / half-finished experiment | **do not commit** — stash or leave uncommitted and report |

Do not commit: `build/`, `.gradle/`, `local.properties`, `.idea/`, generated APK/keystore files.
They are git-ignored; if one shows up in `git status`, investigate before staging.

## Message format (match the team's voice)

Short, lowercase, imperative, behavior-focused. The history is the style guide
(`double flywheel speed`, `windmill speed 0.33`, `fix launcher speed getting reset`):

```
windmill speed 0.33
```

Body only if it adds something: what was verified, what was not tested on the robot.

```
launcher 2450 -> 2600 ticks/s

build + tests green, not tested on robot
```

Rules:
- Subject ≤ 72 chars, no trailing period, no emoji.
- One logical change per commit. Do not mix formatting/refactors with behavior changes.
- Mention concrete values when tuning.
- State verification honestly: `build + tests green`, `not tested on robot`, `tested on blocks`.
- **No AI attribution of any kind** — no `Co-authored-by`, no "generated with", no assistant names.
- Never commit secrets. `libs/ftc.debug.keystore` is the shared debug key — leave it alone.
- Every commit needs a plain-language entry in `logs.md` at the repo root: what changed and why.
  Add it in the same commit when possible.

## Standard flow

```bash
git status --short                # see exactly what changed
git diff                          # review unstaged changes
git diff --cached                 # review staged changes
git add <specific files>          # stage deliberately, avoid `git add -A` with stray files
git commit -m "subject" -m "body"
git push origin master            # only when the checkpoint is worth publishing
```

Verify first (see `ftc-build-deploy`): `:TeamCode:compileDebugJavaWithJavac` and
`:TeamCode:testDebugUnitTest` must be `BUILD SUCCESSFUL`.

## Push policy

- **Push at meaningful checkpoints**, not after every commit: finished feature, fixed robot bug,
  tuned + verified values, pre-competition freeze.
- Always `git fetch origin` first; if `master` moved, `git pull --rebase origin master`, re-run the
  build, then push.
- **Never** `git push --force` (or `--force-with-lease`) to `master` or any shared branch.
- Never rewrite published history, never `git reset --hard` on shared branches, never delete a
  remote branch without the user's explicit OK.
- If a push is rejected: fetch + rebase + rebuild + push. If conflicts touch robot code, stop and
  ask — someone else may be mid-change on the robot.

## Branching

- `master` = what runs on the robot. Keep it deployable at all times.
- Risky/experimental work → feature branch (`sloth`, `auto-red`, `tune/launcher`), push it, open a PR.
- `origin/Sloth-Setup` is an existing experimental branch; don't delete or force-push it.
- Rebase feature branches onto `master` (`git rebase origin/master`) instead of merging `master` in.

## Tags for known-good robot states

Before/after competitions, tag the exact code that ran:

```bash
git tag -a pre-comp-2026-12-16 -m "Code deployed at <event>; launcher 2600, windmill 0.33"
git push origin pre-comp-2026-12-16
```

Use `git tag -l` / `git describe --tags` to find the last good state when recovering.

## Recovering

| Situation | Fix |
|---|---|
| Committed to `master` by mistake (not pushed) | `git reset --soft HEAD~1`, restage correctly, recommit. Ask before resetting anything already pushed. |
| Pushed a bad commit | `git revert <sha>` and push the revert. Never rewrite `master`. |
| Need to park work quickly | `git stash push -m "wip: <topic>"`; restore with `git stash pop`. |
| Accidentally staged build output | `git restore --staged <path>` and check `.gitignore`. |
| Diverged from `origin/master` | `git fetch origin && git rebase origin/master`, resolve, rebuild, push. |

## Report back

After any commit/push, tell the user: the commit subject + SHA, whether it was pushed, what was
verified, anything left uncommitted (and why), and confirm the `logs.md` entry was added.
