---
description: Verify, commit, and push the current robot changes at a checkpoint
---

Create a checkpoint commit in this FTC robot repo. Follow the `ftc-git-checkpoints` skill.

1. Run `git status --short`, `git diff`, `git log --oneline -5`.
2. Stop and report if changes are incomplete or the build is broken.
3. Build and test with the `gradle` tool: `:TeamCode:compileDebugJavaWithJavac` and `:TeamCode:testDebugUnitTest`. Both must pass.
4. Stage only source/config files. Never stage `build/`, `.gradle/`, `local.properties`, `.idea/`, APKs.
5. Commit message: short, lowercase, behavior first, like `windmill speed 0.33`. No AI attribution.
6. Push only after `git fetch origin`, rebase if needed, rebuild. Never force-push.

User notes (may be empty): $ARGUMENTS
