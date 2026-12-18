# Change log

Plain-language history of every commit and behavior change in this repo. Newest first.
Add an entry for every commit with what changed, why, and what was verified.

## dashboard frontend, field view, recorder, profiles and docs

- Added the complete dashboard web UI under `TeamCode/src/main/assets/web/` (`index.html`,
  `styles/app.css`, `app/*.js`, vendored Three.js r169): Overview tiles/charts/alerts, Tuning
  page with staged edits and risky confirms, Field page with 3D StarterBot + 2D map + start-pose
  picker, Recorder/replay page, Gamepad SVG, Logs, Settings (hub + browser profiles, layout,
  export/import), command palette, hotkeys and unlock modal.
- Fixed hub API delete: NanoHTTPD cannot read `DELETE` bodies, so profile delete is now
  `POST /dashboard/api/profiles/delete`; `Profiles.delete` validates slugs directly and keeps
  6-decimal profile numbers.
- Added `docs/DASHBOARD.md` and updated `AGENTS.md`, `README.md`, `docs/ARCHITECTURE.md`.
- Verified on hub: compile, 23 unit tests and assemble pass; installed and checked state/settings/
  profiles/record/unlock/lock via curl, and all seven tabs in the browser with zero console errors.

## 76b64ba - plan: detailed resume state and architecture

- Expanded `plan.md` with field/path research, API reference, file map and resume notes so work
  can continue from the plan alone.

## 4f63c49 - dashboard telemetry, settings registry, recorder and profiles

- Added `web/DashboardState`, `Settings`, `Api`, `Recorder`, `Profiles`; teleop and `FullAutoMain`
  now publish telemetry/pose/events and call `Settings.drain()` and `Recorder.sample()` each loop.
- Added `DashboardRegistryTest` (7 tests) covering tunable descriptor coverage, range checks,
  queue/drain and recorder round-trip. Compile + tests pass.

## fc15f43 - dashboard web server skeleton on port 8080

- Added `@WebHandlerRegistrar` `Dashboard`, `WebAssets` and `Json` so the SDK web server serves
  `/dashboard/` assets and `/dashboard/api/*`; smoke-tested on hub.

## f403465 - add web dashboard plan

- Added `plan.md` with the dashboard scope, field research and implementation plan.

## 3753073 - remove web dashboards and tuner UI

- Removed the last graphical web interfaces: `com.bylazar:fullpanels` (Panels by Lazar, HTTP 8001 +
  WebSocket 8002) and `com.pedropathing:tuning` (Pedro autotuner UI on 10158), plus the old unused
  `/dash` web assets that Slothboard shipped. Deleted `pedro/Tuning.java` and `pedro/procedures/`.
- `StaticData` is no longer `@Configurable`; teleop and auto use normal Driver Station telemetry
  (`telemetry.addData`/`update`). Auto still updates telemetry while shooting.
- Removed the bylazar Maven repo. Robot now exposes no web dashboard; compile + 16 tests pass.
  Not tested on the robot yet.

## 0d11931 - build performance: configuration cache

- `gradle.properties` now enables Gradle's configuration cache (`org.gradle.configuration-cache=true`)
  alongside build caching, file-system watching and parallel sync. Repeat `testDebugUnitTest` and
  `assembleDebug` runs reuse the configuration phase: no-op test run dropped from ~5-9 s to ~3 s,
  no-op assemble to ~4 s.
- Kept `android.nonTransitiveRClass=false`; setting it true breaks `FtcRobotController` (SDK uses
  `R` from another module).
- Cleared stale `*.mtpmgr.tmp` files on the test bot and removed the Sloth stage; stale MTP temp
  files had crashed OpMode start with `ClassNotFoundException: <uuid>.mtpmgr.tmp`.
- Verified: compile, unit tests (16) and assemble pass with the configuration cache;
  `removeSlothRemote` also works cached. Test bot ran `Mec BioBuzz StarterBot Teleop` clean
  (INIT + RUNNING, no exceptions).
- Docs: build skill build-time note + stale adb / Sloth troubleshooting rows.

## 31d075d - disable auto when hardware is missing

- Auto is now disabled on a partial test bot: `FullAutoMain` checks every device during init and
  returns without moving if any is missing, showing what is missing on telemetry. `LeaveAuto`
  needs all four drive motors. Teleop still runs with whatever hardware is present.
- Removed the timer-only auto fallback.
- Verified: `:TeamCode:compileDebugJavaWithJavac` and `:TeamCode:testDebugUnitTest` (16 tests)
  pass. Not tested on the robot.

## 5678262 - agents load all skills and read all docs first

- `AGENTS.md` opens with a "Start here" rule: load every skill in `.agents/skills/` and read all
  docs before editing. It also says a finished, verified task is a checkpoint: commit and push in
  the same session.
- Updated the robot-code and autonomous skills to use `Hardware.optional(...)` and the nullable
  `Constants.create()`.

## 5678262 - run without missing hardware (test bot)

- Every OpMode now looks hardware up through `Hardware.optional(...)`, which returns null when a
  motor, servo, launcher or the Pinpoint is not in the robot config, and every use is null-guarded.
  The same APK runs on a test bot with only some hardware attached; on the full robot nothing
  changes.
- `pedro/Constants.create()` returns null when the drivetrain or Pinpoint is missing. Auto then
  skips path following and treats each path as finished, so the shoot and intake timers still run.
  Teleop shows the launcher as not connected, and `batteryV` is omitted when there is no voltage
  sensor. Pedro autotuners (`Tuning`) still need the real hardware; they are tuning tools, not
  match OpModes.
- Added `HardwareOptionalTest` (4 tests) and a `pathFinished` test (16 total).
- Verified: `:TeamCode:compileDebugJavaWithJavac` and `:TeamCode:testDebugUnitTest` (16 tests)
  pass. Not tested on the robot.

## fix auto intake direction and feeder stop

- Auto now sets the intake motor direction from `StaticData.INTAKE_DIRECTION` in `init_intake()`,
  matching teleop and the robot wiring; previously auto used the motor's default direction.
- Auto feeder now commands windmill power 0 whenever the launcher drifts outside
  `AUTO_SHOOT_TOLERANCE`, not only after a >150 tick/s velocity drop. Extracted
  `FullAutoMain.feederPower()` and added `FullAutoShootTest` (2 tests, 11 total).
- Verified: `:TeamCode:compileDebugJavaWithJavac` and `:TeamCode:testDebugUnitTest` (11 tests)
  pass. Not tested on the robot.

## use shared hardware config in leave auto

- `LeaveAuto` now reads drive hardware names, directions, deadzone and power scale from
  `StaticData` (made `inRangeOrDefault` public) instead of hardcoding them, and its mecanum
  formula matches teleop. Behavior unchanged (still drives backward 0.5 s).
- Verified: `:TeamCode:compileDebugJavaWithJavac` and `:TeamCode:testDebugUnitTest` (11 tests)
  pass. Not tested on the robot.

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
