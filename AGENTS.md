# AGENTS.md — BioBuzz (FTC TeamCode)

Read this before editing. This code runs a real competition robot. A wrong constant can crash the
robot into a wall or hurt someone. Keep changes small and verify them.

## 0. Start here (every session)

Before editing code or answering robot questions:

1. Load every skill in `.agents/skills/`: `ftc-robot-code`, `ftc-autonomous-pathing`,
   `ftc-build-deploy`, `ftc-git-checkpoints`. They hold the workflows this file only summarizes.
2. Read all docs: this file, `README.md`, `docs/ARCHITECTURE.md`, `logs.md`, `.agents/README.md`
   and `TeamCode/src/main/java/org/firstinspires/ftc/teamcode/readme.md`.
3. Then read the code you are about to change.

## 1. What this repo is

- Team Robotic Conspiracy. Remote: `git@github.com:Robotic-Conspiracy/BioBuzz.git`, branch `master`.
- FTC game **BIOBUZZ (2026–2027)**: shoot **POLLEN** into the **HIVE/CELLS**, pick up from
  **FLOWERS** and the **GARDEN**. 30 s auto + 2 min teleop.
- Robot: goBILDA StarterBot with mecanum wheels, goBILDA **Pinpoint** odometry. Four drive motors,
  intake motor, launcher flywheel, **windmill** CR servo feeder, **flower intake** servo.
- Only `TeamCode/` is ours. `FtcRobotController/` is the vendored FTC SDK — do not edit it.

Libraries (`build.dependencies.gradle`, `TeamCode/build.gradle`):

| Library | Version | Use |
|---|---|---|
| FTC SDK | 12.0.0 | base |
| Pedro Pathing `revhub` | 3.0.2 | autonomous paths, Pinpoint |
| Sloth (`dev.frozenmilk.sinister`) | 0.3.2 + `dev.frozenmilk:Load` 0.3.2 | hot reload loader |

FTC Dashboard, Slothboard dashboard, Road Runner, Panels by Lazar and the Pedro `tuning` web
autotuner are removed. Do not re-add those libraries. The only web UI is our own dashboard in
`TeamCode/.../web/` + `TeamCode/src/main/assets/web/` (served on 8080 by the SDK web server;
see `docs/DASHBOARD.md`, `plan.md`). No external dashboard/server dependency.

Build: Gradle 9.1.0, AGP 8.13.2, `compileSdk 34`, `minSdk 24`, `targetSdk 28`, Java 8 source on JDK 21.

## 2. Ground rules

1. Do not edit `FtcRobotController/`. Override behavior from `TeamCode/`.
2. Never commit `local.properties`, `build/`, `.gradle/`, `.idea/`, APKs.
3. Hardware names, motor directions and Pinpoint offsets must match the physical robot. Ask the team
   before changing them. Source of truth: `StaticData.java` (hardware names/directions; `pedro/Constants.java`
   reads them), Pinpoint offsets in `pedro/Constants.java`.
4. Tunables are `public static` fields in `StaticData` with a `DEF_*` default, a range guard, and a
   prefs restore/save path — not magic numbers inside `loop()`. The web dashboard tuning tab edits
   them through `web/Settings.java` (queued, range-checked, applied on the OpMode loop thread).
   Every new `StaticData` tunable needs a `Settings.Def` entry (`DashboardRegistryTest` enforces).
5. Never raise launcher speed, drive scale or windmill power defaults without the drive team's OK.
   Test on blocks first.
6. Compile and unit tests must pass before commit. Extend the tests when you change covered behavior.
7. Match existing style. Small diffs. No drive-by refactors.
8. Never force-push `master`.
9. Comments like `/* ETHAN DONT CHANGE THIS CHUD */` mark code the team treats as load-bearing.
   Leave them.
10. Ask the user through the harness question tool when a request is ambiguous or would change
    major robot behavior (drive feel, shooting, intake, autonomous flow). Small internal fixes,
    tests, docs and cleanup can proceed autonomously. If the user is away, prefer safe fixes and
    explain the question in the final message rather than guessing a behavior change.
11. Every commit and change must be explained in `logs.md` at the repo root. Add an entry for each
    commit: what changed and why. Read `logs.md` to see recent robot behavior changes.

## 3. Build, test, deploy

Java is not on `PATH`. Use the `gradle` tool (`.agents/opencode/plugins/ftc-gradle/`, registered in
`opencode.json`), which finds the Android Studio JDK, or set `JAVA_HOME` yourself:

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
.\gradlew.bat :TeamCode:compileDebugJavaWithJavac --console=plain
.\gradlew.bat :TeamCode:testDebugUnitTest --console=plain
.\gradlew.bat :TeamCode:assembleDebug --console=plain
```

Run one Gradle build at a time. Parallel builds in the same project fail on
`:FtcRobotController:generateDebugBuildConfig`. `gradle.properties` enables parallel tasks, build
caching and the configuration cache, so repeat test/assemble runs take a few seconds. Use
`--no-configuration-cache` to bisect a cache error. `android.nonTransitiveRClass` must stay `false`
because the SDK references other modules' `R` classes.

- APK: `TeamCode/build/outputs/apk/debug/TeamCode-debug.apk`. Deploy from Android Studio Run, or
  `adb install -r` with the hub attached. Ask before deploying to the robot.
- Sloth hot reload: do one full `TeamCode` install, then use the `Sloth Load` run config
  (`.run/Sloth Load.run.xml`, task `:TeamCode:deploySloth`). `TeamCode` runs `removeSlothRemote`
  before installing so the two do not fight. Sloth only reloads `org.firstinspires.ftc.teamcode`
  classes — dependency changes need a full install.
- No CI. Run the build yourself.
- Tests (JUnit 4 + Mockito, 23 tests): `MecanumDriveMathTest` (drive math, deadzone, power scale),
  `DashboardVoltageGuardTest` (`inRangeOrDefault` clamping), `HardwareOptionalTest` (missing
  hardware returns null), `FullAutoPathsTest` (path enum walks to Done and stops, path-end check),
  `FullAutoShootTest` (auto feeder power vs launcher speed) and `DashboardRegistryTest` (tunable
  descriptor coverage, range guards, settings queue/drain, JSON, recorder). Add tests beside them.
- Dashboard (`docs/DASHBOARD.md`): served by the SDK `CoreRobotWebServer` on port 8080 via
  `@WebHandlerRegistrar web/Dashboard.java`. Frontend lives in `TeamCode/src/main/assets/web/` and
  is bundled in the APK — rebuild/reinstall after UI edits. Test on the hub: `adb forward
  tcp:8080 tcp:8080` then `http://127.0.0.1:8080/dashboard/` (app takes ~15 s to start).
  Unlock code is `biobuzz`.

## 4. Repo map

```
TeamCode/src/main/java/org/firstinspires/ftc/teamcode/
├── StaticData.java          hardware names/directions, tunables, prefs, shared pose
├── BioBuzzStarterbotTeleopMecanum.java   main teleop: drive, intake, launcher, windmill, drive modes
├── idk.java                 scratch OpMode for the flower intake servo
├── autos/
│   ├── FullAutoMain.java    abstract auto state machine (paths + shoot/intake timers)
│   ├── LeaveAuto.java       drive backward 0.5 s, no sensors
│   └── Blue/FullAuto.java   blue-side poses and paths
├── pedro/
│   └── Constants.java       drivetrain, Pinpoint and Foresight configs, Follower factory
└── web/                     web dashboard backend
    ├── Dashboard.java       @WebHandlerRegistrar entry, path + asset registration
    ├── WebAssets.java       lists/serves assets/web/** files, MIME types
    ├── Json.java            tiny JSON writer + parser
    ├── DashboardState.java  live snapshot written by OpMode loop, read by web threads
    ├── Settings.java        tunable descriptors, range checks, apply queue/drain on OpMode thread
    ├── Api.java             /dashboard/api/* handlers, unlock token, body parsing
    ├── Recorder.java        loop-sampled recording ring buffer
    └── Profiles.java        hub profile JSON files
TeamCode/src/main/assets/web/  dashboard frontend (index.html, styles/app.css, app/*.js, vendor/three)
TeamCode/src/test/java/...   unit tests
docs/DASHBOARD.md            dashboard usage, API, threading, limits
plan.md                      dashboard build plan, research + resume state
FtcRobotController/          vendored SDK
build.dependencies.gradle    SDK, Pedro versions
TeamCode/build.gradle        TeamCode deps (Sloth, test libs), namespace
logs.md                      plain-language log of every commit/change
```

How it fits together:

- Teleop reads gamepad1, computes wheel powers, writes them once per loop. Intake power is
  `left_trigger - right_trigger` (motor reversed, so right trigger pulls in). Right bumper spins the
  launcher to `LAUNCHER_TARGET_VELOCITY`, left bumper reverses it to `LAUNCHER_REVERSE_VELOCITY`
  (-200), otherwise 0. The windmill runs at `WINDMILL_POWER` (1) while launcher speed is within
  `LAUNCHER_TARGET_TOLERANCE` (±30) ticks/s of target, `-WINDMILL_POWER` while reversing with left
  bumper, else 0. A extends the flower intake.
- Drive modes 0/1/2 (normal, always inverted, inverted while intaking) via D-pad up/down and Y,
  saved in `SharedPreferences("biobuzz")`.
- Tunables live in `StaticData`. Teleop restores them from prefs in `init()` and saves when they
  change (also on `stop()`). `@OnCreate onRobotCreate()` restores them when the Robot Controller
  app starts. Auto restores them in `FullAutoMain.init()`.
- Auto: `FullAutoMain.init()` builds the `Follower`, sets the start pose, and `loop()` runs the
  path/action state machine after `AUTO_START_DELAY_S` (10 s) from START. Each path is followed
  once on transition. Alliance subclasses only define poses and paths.
- Dashboard: teleop and `FullAutoMain` call `Settings.drain()` at the top of `loop()`, publish
  telemetry/pose/events to `web/DashboardState`, and call `Recorder.sample()`. Web handlers only
  read/copy state and queue edits; they never touch hardware. `Settings.queue` validates and a
  `drain()` applies + saves prefs on the OpMode thread. Tuning UI stages edits and confirms risky
  ones. The dashboard does not start/stop OpModes.

## 5. Hardware

| Role | Name | Notes |
|---|---|---|
| Left front drive | `left_front_drive` | REVERSE, BRAKE |
| Right front drive | `right_front_drive` | FORWARD, BRAKE |
| Left back drive | `left_back_drive` | REVERSE, BRAKE |
| Right back drive | `right_back_drive` | FORWARD, BRAKE |
| Intake | `intake` | REVERSE, BRAKE |
| Launcher | `launcher` | DcMotorEx, RUN_USING_ENCODER, BRAKE |
| Windmill | `windmillServo` | CRServo |
| Flower intake | `flower_intake` | Servo, 0 = extended, 0.6 = folded |
| Odometry | `pinpoint` | goBILDA 4-bar pods, offsets in inches |

All hardware names and directions come from `StaticData`. `pedro/Constants.java` reads the drive
train and Pinpoint names/directions from `StaticData` instead of duplicating strings.

Every device is looked up with `Hardware.optional(...)`, which returns null when the device is not
in the robot config, so the same APK runs on a test bot that is missing servos, motors or the
Pinpoint. All uses are null-guarded; on the full robot nothing changes. Teleop runs with whatever
is present (missing parts are skipped). Autonomous is disabled unless every device is detected and
shows what is missing. New code must null-guard hardware the same way; never call `hardwareMap.get`
directly.

## 6. Code style

- Write for beginners. Short methods, clear names, straight-line logic. Someone must be able to
  change it at 2 AM at a competition.
- Sparse comments. Explain the non-obvious why only. No banners, no restating code, no dead code.
- No AI attribution in code, commits or PRs.
- New OpModes: `@TeleOp(name=…, group=…)` or `@Autonomous(name=…, group=…)`, `@Disabled` while WIP.
- Telemetry: drivers read the Driver Station. Keep the numeric keys (`launcherVel`,
  `launcherTarget`, `batteryV`) for graphs.
- Do not set the same motor or servo power twice in one loop.
- Avoid `Thread.sleep` in `init()`/`loop()`; use `ElapsedTime` or timestamps.

## 7. Known traps

- `FullAutoMain` follows each path once on transition (`followOnce`). If you change path
  transitions, check `atParametricEnd()` / `distanceToEndpoint()` behavior.
- Auto is disabled on a partial test bot. `FullAutoMain.autoReady` is false if any device is
  missing and `loop()` returns without moving; `LeaveAuto` needs all four drive motors. Teleop is
  the mode that runs with partial hardware. `Constants.create()` returns null on a test bot.
- `FullAutoMain` waits `StaticData.AUTO_START_DELAY_S` (10 s) after START before it starts moving.
  That is intentional for now. The timer starts in `start()`, not `init()`.
- `FullAutoMain.updateShoot()` uses `StaticData.AUTO_SHOOT_VELOCITY` (1160) and feeds the windmill
  at `AUTO_WINDMILL_POWER` (0.5) while within `AUTO_SHOOT_TOLERANCE` (±20) ticks/s. After
  `AUTO_SHOOT_TIME_S` (5 s) it stops launcher and windmill, extends the flower intake, and returns
  to `Idle`. Intake state runs `AUTO_INTAKE_TIME_S` (3 s) at power 1, then `toFlowerUpdate()` Idle
  zeroes intake and folds the servo.
- `FullAutoMain` only calls `telemetry.update()` while shooting (`updateShoot()`). Add display
  lines there if you need auto telemetry.
- Launcher PID lives in `StaticData` (`P=600, I=1.3, D=1.5, F=0`) and is live-tunable. Both teleop
  and auto use it.
- `Blue/FullAuto.java` has several path overrides that all return the same path. That is work in
  progress, not a bug to "clean up" unasked.
- `idk.java` is a scratch servo tuner.
- `StaticData.currentPose` is written by auto only. Teleop does not publish a Pinpoint pose, so
  `DashboardState.poseValid` is false until an autonomous run; the Overview/Field tabs handle it.
- Dashboard traps: every URL must be registered exactly (`WebAssets.list()` auto-registers assets
  under `assets/web/`); DELETE bodies are unreadable in NanoHTTPD, so profile delete is
  `POST /profiles/delete`; telemetry numbers round to 3 decimals in `Json.finite` (profiles keep 6
  in `Profiles.write`); the hub logs `dashboard registered at /dashboard/ (N files)`; the app
  needs ~15 s after `am start` before `:8080` answers; `fielddata.js` coordinates are approximate;
  UI edits need an APK rebuild/reinstall.
- `gradle.properties` enables parallel builds and caching. Keep one Gradle invocation at a time.

## 8. Resources

- Dashboard guide: `docs/DASHBOARD.md`
- Game manual: <https://ftc-resources.firstinspires.org/ftc/game/manual?season=biobuzz>
- FTC docs: <https://ftc-docs.firstinspires.org/>
- FTC SDK: <https://github.com/FIRST-Tech-Challenge/FtcRobotController>
- goBILDA StarterBot guide: <https://www.gobilda.com/ftc-starterbot-with-mecanum-wheels-resource-guide-2026-2027/>
- goBILDA Pinpoint: <https://docs.gobilda.com/pinpoint-odometry-computer/>
- Pedro Pathing: <https://pedropathing.com/docs/>
- Sloth: <https://github.com/frozenmilk/sloth>

## 9. Definition of done

- [ ] Compile clean, unit tests pass.
- [ ] Hardware names, directions, safety limits unchanged unless approved.
- [ ] New tunables have a default, a range guard and a restore/save path.
- [ ] Telemetry still shows what changed.
- [ ] Short commit message describing the behavior change. No build output.
- [ ] `logs.md` explains what changed and why, with the commit hash.

## 10. Git

Commit only at a verified checkpoint, one logical change per commit. Short, lowercase, behavior
first: `windmill speed 0.33`, `fix launcher speed getting reset`. No AI attribution.

A finished task counts as a checkpoint: once compile and unit tests pass, commit and push it in the
same session. Do not leave verified work uncommitted, and do not wait for the user to ask.

Every commit gets an entry in `logs.md` with a plain-language explanation of what changed and why.
Update `logs.md` in the same commit when possible, or in the immediately following docs commit.

Push when a feature or fix is done, after `git fetch` + rebase + rebuild. Never force-push.
Tag known-good competition code: `git tag -a pre-comp-YYYY-MM-DD -m "..."`.

Full playbook: skill `ftc-git-checkpoints`. Shortcut: `/checkpoint`.

## 11. AI harness support

Everything AI-tool related lives in `.agents/` (see `.agents/README.md`). `AGENTS.md` is the one
source of truth; do not add more root dot-folders.

- Skills: `.agents/skills/<name>/SKILL.md`. Every supported tool reads that folder directly — no copies.
- Commands: `.agents/commands/checkpoint.md`.
- OpenCode plugin: `.agents/opencode/plugins/ftc-gradle/`, registered in `opencode.json`.
- Root shims only where a tool needs its own name: `CLAUDE.md` and `GEMINI.md` import `AGENTS.md`.
  Qwen Code, Codex, Cursor, Copilot, Windsurf, Cline, Roo, Kilo read `AGENTS.md` natively.

## 12. Keep the local Android Studio project current

The repo and the local IDE state must both stay fresh.

- `.run/` is versioned and holds the shared run configs (`TeamCode`, `Sloth Load`, `Unit Tests`).
  Android Studio picks them up automatically. Add new shared configs there, not only in the IDE.
- `.idea/`, `.gradle/`, `local.properties` are local only (git-ignored). Never commit them and
  never hand-edit them to fix a teammate's setup — fix `.run/`, Gradle files or the wrapper instead.
- After pulling changes to `*.gradle`, `settings.gradle`, `gradle/wrapper/`, a new module or
  `.run/`: run a Gradle build (`gradlew.bat :TeamCode:compileDebugJavaWithJavac`) so the project
  model refreshes, then in Android Studio do **File → Sync Project with Gradle Files** if the
  run-config dropdown or dependencies look stale.
- After a dependency change, let Studio sync, then compile and test. Confirm the new library
  resolves before committing `build.gradle`.
- After SDK / Gradle wrapper updates: sync, full build, unit tests, and check `.run/` configs still
  run. Do not leave the wrapper, AGP and Android Studio out of step.
- If Android Studio shows missing run configs, missing modules, or phantom errors after a pull,
  sync Gradle first; if still broken, **File → Invalidate Caches / Restart** and rebuild.
- Keep the `gradle` tool / `gradlew.bat` working on a clean clone: no local paths or `.idea` state
  should be required for a build, test or deploy.

## 13. Questions and change log

- Use the harness's question tool (OpenCode `question`, or the equivalent in your tool) when you
  need a decision from the user: ambiguous requirements, conflicting instructions, or major robot
  behavior changes. Do not silently pick a behavior change. Still do safe fixes/tests/docs without
  asking.
- Keep `logs.md` current. It is the human-readable history of robot behavior changes; every commit
  should have a short entry saying what changed, why, and what was verified.
