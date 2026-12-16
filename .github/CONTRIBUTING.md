# Contributing

Team robot code for Robotic Conspiracy. Read [`AGENTS.md`](../AGENTS.md) first — it has the hardware
map, build commands, style rules and safety notes. The short version:

1. Small change, one thing at a time.
2. Build and test before committing:
   `:TeamCode:compileDebugJavaWithJavac` and `:TeamCode:testDebugUnitTest`.
3. Commit message short and behavior focused: `windmill speed 0.33`.
4. Never edit `FtcRobotController/` (the FTC SDK).
5. Never commit `local.properties`, `build/` or other machine files.
6. Never force-push `master`. Use a branch and a PR for risky experiments.
7. Ask before changing hardware names, motor directions or speed/power defaults.
8. Test on blocks before running on the field.

AI tools: skills live in `.agents/skills/`, tool setup lives in `.agents/`. Every supported tool
reads them from there — don't duplicate into other dot-folders.

This repo is based on the [FTC SDK](https://github.com/FIRST-Tech-Challenge/FtcRobotController).
Upstream SDK contribution guidance is in the FTC SDK repo, not here.
