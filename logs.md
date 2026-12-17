# Change log

Plain-language history of every commit and behavior change in this repo. Newest first.
Add an entry for every commit with what changed, why, and what was verified.

## sync skill docs with current auto and test state

- Updated the autonomous skill to match `FullAutoMain`: 10 s delay counts from START, `followOnce`
  per path transition, `StaticData` tunables, `getNextPath()` clamps at `Done`.
- Updated the build/deploy skill test count from 8 to 9 and added the commit hash to the Y drive
  mode log entry.

## 742335f - save drive mode changed with Y

- Pressing Y to cycle drive modes now saves the mode to `SharedPreferences("biobuzz")` like the
  D-pad toggles do, so the chosen mode survives a restart.
- Verified with `:TeamCode:testDebugUnitTest` (9 tests pass).

## 35c9657 - add change log rule and update docs

- Added `logs.md` and made explaining every commit here a rule in `AGENTS.md` (plus skills).
- Added a rule to ask the user through the harness question tool when a request is ambiguous
  or would change major robot behavior, while allowing safe fixes/tests/docs autonomously.
- Updated `AGENTS.md`, `README.md`, `docs/ARCHITECTURE.md`, and skills to match the fixes:
  StaticData holds tunables with `@Configurable`/prefs, `pedro/Constants` reads StaticData
  hardware names, auto follows each path once and stops intake, 9 unit tests.

## bc507d5 - fix auto path crash and restore live tuning

- Fixed `FullAutoMain.Paths.getNextPath()` array-bounds crash. The enum values were broken
  (`FlowerToShootPath1=83`, `ShootToFlowerPath2=84`, `FlowerToShootPath2=85`, `ShootToPark=3`,
  `Done=4`), so advancing off the end of the auto sequence could crash. `getNextPath()` now uses
  the enum ordinal and clamps at `Done`.
- Auto start delay now counts from START (`start()`), not INIT (`init()`). A long Driver Station
  wait no longer eats the 10 s delay.
- Auto follows each path once when it becomes current (`followOnce`) instead of calling
  `follower.follow(path)` every loop, which could restart the path.
- Fixed auto intake staying on: `toFlowerUpdate()` Idle now sets intake power 0 before folding the
  flower intake and switching to `ShootToPark`.
- Moved all shared tuning constants into `StaticData` with `@Configurable` so Panels can edit
  them live. Defaults unchanged (drive scale 1.0, deadzone 0.1, launcher target 1160 ±30,
  reverse -200, windmill power 1.0, auto shoot 1160 ±20, auto windmill 0.5, shoot 5 s,
  intake 3 s, start delay 10 s, PID 600/1.3/1.5/0).
- Restored save/restore persistence for tuning: `restoreTuning` on app start and OpMode init,
  `saveTuning` when teleop sees a live Panels edit or stops.
- Teleop cleanup: removed dead windmill increment code and the old commented Dashboard hookup,
  removed unused tunables (`WINDMILL_180_DEG_MS`, `NOMINAL_VOLTAGE`, `WINDMILL_PAUSE_MS`), fixed
  mojibake text and the telemetry labels that had intake direction backwards (right trigger is
  negative power and pulls in), and added `Feeder power` telemetry that shows the commanded
  windmill power.
- Auto tuning uses `StaticData` fields instead of hardcoded `1160`, ±20, `0.5`, 5 s and 3 s.
- Removed duplicated drivetrain/Pinpoint hardware names and directions from `pedro/Constants.java`;
  it now reads `StaticData`.
- Tests updated for the `StaticData` move; added `FullAutoPathsTest` covering path walking and
  the `Done` clamp.
- Verified: compile clean, 9 unit tests green, debug APK builds. Not tested on the robot.

## e17a945 - consolidate agent files into .agents

- Moved all AI tool files into one `.agents/` folder (skills, commands, OpenCode Gradle plugin).
- Removed duplicate per-tool folders and sync script; root keeps only `CLAUDE.md` and `GEMINI.md`
  shims importing `AGENTS.md`, plus `opencode.json` plugin registration.
- Updated `AGENTS.md` and `.github/CONTRIBUTING.md` to point at the single location.

## 510ec9f - spruce up readme and docs

- Rewrote `README.md` with crow logo, badges, Mermaid diagrams, controls table and repo map.
- Added `docs/ARCHITECTURE.md` (hardware map, teleop flow, auto state machine).
- Shortened `TeamCode/.../readme.md` to link to the main docs.

## c801a51 - agent setup for all harnesses

- Added `AGENTS.md` as the single source of truth for all agents, plus root shims for tools that
  need their own filename.
- Added `.agents/skills` (robot code, build/deploy, autonomous pathing, git checkpoints),
  `/checkpoint` command, OpenCode `gradle` plugin, shared `.run/` Android Studio configs
  (`TeamCode`, `Sloth Load`, `Unit Tests`), `.editorconfig` and PR template.
- Set repo git identity to the team GitHub noreply address and documented no-AI-attribution and
  short behavior-first commit rules.

## b753120 - update readme

- Replaced old FTC starter readme with a short BioBuzz overview.

## a6df62f - add agent setup

- Initial agent setup commit: OpenCode config, Gradle plugin, skills and `AGENTS.md` draft.

## 8a19144 - fix mecanum normalization test

- Fixed the expected right-front sign in `MecanumDriveMathTest`; the old test expected a sign
  that contradicted the real `mecanumDrive()` math. Robot behavior unchanged.

## Initial upstream

- `bb3627d` auto stuff and `d3d37a0` Pedro Pathing updates came from upstream team work.
