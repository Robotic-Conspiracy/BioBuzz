---
description: Verify, commit, and push the current robot changes at a checkpoint
---

You are creating a checkpoint commit in this FTC robot repository. Follow the `ftc-git-checkpoints`
skill exactly.

1. Inspect the work: `git status --short`, `git diff`, `git log --oneline -5`.
2. If changes are incomplete or the build is broken, STOP and report instead of committing.
3. Verify with the `gradle` tool: `:TeamCode:compileDebugJavaWithJavac` and `:TeamCode:testDebugUnitTest`.
   Both must be BUILD SUCCESSFUL.
4. Stage only the intended source/config files (never `build/`, `.gradle/`, `local.properties`, `.idea/`).
5. Write a short imperative, lowercase, behavior-focused subject (match team history) plus a body with
   why, what you verified, and what was NOT tested on the robot.
6. Commit. Then decide with the user whether to push: `git fetch origin`, rebase if needed, rebuild,
   `git push origin master`. Never force-push.

Extra context from the user (may be empty): $ARGUMENTS
