# AGENTS.md — BioBuzz (FTC TeamCode)

Read this before editing. This code runs a real competition robot. A wrong constant can crash the
robot into a wall or hurt someone. Keep changes small and verify them.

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
| Pedro Pathing `revhub` / `tuning` | 3.0.2 / 1.0.3 | autonomous paths, Pinpoint, autotuner |
| Panels by Lazar `fullpanels` | 1.0.20 | telemetry + `@Configurable` tuning |
| Sloth (`dev.frozenmilk.sinister`) | 0.3.2 + `dev.frozenmilk:Load` 0.3.2 | loaded, no robot code uses it yet |

FTC Dashboard and Road Runner were removed. Do not re-add them.

Build: Gradle 9.1.0, AGP 8.13.2, `compileSdk 34`, `minSdk 24`, `targetSdk 28`, Java 8 source on JDK 21.

## 2. Ground rules

1. Do not edit `FtcRobotController/`. Override behavior from `TeamCode/`.
2. Never commit `local.properties`, `build/`, `.gradle/`, `.idea/`, APKs.
3. Hardware names, motor directions and Pinpoint offsets must match the physical robot. Ask the team
   before changing them. Source of truth: `StaticData.java`, `pedro/Constants.java`.
4. Tunables are `public static` fields with a `DEF_*` default, a range guard, and a prefs restore —
   not magic numbers inside `loop()`.
5. Never raise launcher speed, drive scale or windmill power defaults without the drive team's OK.
   Test on blocks first.
6. Compile and unit tests must pass before commit. Extend the tests when you change covered behavior.
7. Match existing style. Small diffs. No drive-by refactors.
8. Never force-push `master`.
9. Comments like `/* ETHAN DONT CHANGE THIS CHUD */` mark code the team treats as load-bearing.
   Leave them.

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
`:FtcRobotController:generateDebugBuildConfig`.

- APK: `TeamCode/build/outputs/apk/debug/TeamCode-debug.apk`. Deploy from Android Studio Run, or
  `adb install -r` with the hub attached. Ask before deploying to the robot.
- Sloth hot reload: do one full `TeamCode` install, then use the `Sloth Load` run config
  (`.run/Sloth Load.run.xml`, task `:TeamCode:deploySloth`). `TeamCode` runs `removeSlothRemote`
  before installing so the two do not fight. Sloth only reloads `org.firstinspires.ftc.teamcode`
  classes — dependency changes need a full install.
- No CI. Run the build yourself.
- Tests (JUnit 4 + Mockito, 8 tests): `MecanumDriveMathTest` (drive math, deadzone, power scale) and
  `DashboardVoltageGuardTest` (`inRangeOrDefault` clamping). Add tests beside them.

## 4. Repo map

```
TeamCode/src/main/java/org/firstinspires/ftc/teamcode/
├── StaticData.java          hardware names/directions, launcher PID, servo positions, shared pose
├── BioBuzzStarterbotTeleopMecanum.java   main teleop: drive, intake, launcher, windmill, drive modes
├── idk.java                 scratch OpMode for the flower intake servo
├── autos/
│   ├── FullAutoMain.java    abstract auto state machine (paths + shoot/intake timers)
│   ├── LeaveAuto.java       drive backward 0.5 s, no sensors
│   └── Blue/FullAuto.java   blue-side poses and paths
└── pedro/
    ├── Constants.java       drivetrain, Pinpoint and Foresight configs, Follower factory
    ├── Tuning.java          @Tuner procedures, UI at http://192.168.43.1:10158
    └── procedures/          autotuners (Mecanum, Pinpoint, Foresight, OTOS, wheel, tests)
TeamCode/src/test/java/...   unit tests
FtcRobotController/          vendored SDK
build.dependencies.gradle    SDK, Pedro, Panels versions
TeamCode/build.gradle        TeamCode deps (Sloth, test libs), namespace
```

How it fits together:

- Teleop reads gamepad1, computes wheel powers, writes them once per loop. Intake power is
  `left_trigger - right_trigger` (motor reversed, so right trigger pulls in). Right bumper spins the
  launcher to `LAUNCHER_TARGET_VELOCITY`, left bumper reverses it to -200, otherwise 0. The windmill
  runs at power 1 while launcher speed is within ±30 ticks/s of target, -1 while reversing with
  left bumper, else 0. A extends the flower intake.
- Drive modes 0/1/2 (normal, always inverted, inverted while intaking) via D-pad up/down and Y,
  saved in `SharedPreferences("biobuzz")`.
- Tuned values are restored from prefs in `@OnCreate onRobotCreate()`. Dashboard hookup is gone, so
  `saveTuning()` is currently only called by commented code — check before relying on persistence.
- Auto: `FullAutoMain.init()` builds the `Follower`, sets the start pose, and `loop()` runs the
  path/action state machine. Alliance subclasses only define poses and paths.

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

## 6. Code style

- Write for beginners. Short methods, clear names, straight-line logic. Someone must be able to
  change it at 2 AM at a competition.
- Sparse comments. Explain the non-obvious why only. No banners, no restating code, no dead code.
- No AI attribution in code, commits or PRs.
- New OpModes: `@TeleOp(name=…, group=…)` or `@Autonomous(name=…, group=…)`, `@Disabled` while WIP.
- Telemetry: drivers read the Driver Station, mentors read Panels. Keep the numeric keys
  (`launcherVel`, `launcherTarget`, `batteryV`) so graphs keep working.
- Do not set the same motor or servo power twice in one loop.
- Avoid `Thread.sleep` in `init()`/`loop()`; use `ElapsedTime` or timestamps.

## 7. Known traps

- `FullAutoMain.updateMove()` calls `follower.follow(path)` every loop. Pedro's `follow` starts a
  path, so this may restart it. Check `atParametricEnd()` / `distanceToEndpoint()` before changing.
- `FullAutoMain` waits 10 s after init before it starts moving. That is intentional for now.
- `FullAutoMain.updateShoot()` hardcodes `launcher.setVelocity(1160)` and feeds the windmill at 0.5
  while within ±20 ticks/s. After 5 s it stops launcher and windmill, extends the flower intake,
  and returns to `Idle`. Intake state runs for 3 s at power 1.
- `FullAutoMain` never calls `telemetry.update()` in `loop()`. `panelsTelemetry.update(telemetry)` is
  only called while shooting (`updateShoot()`). Add display lines there if you need auto telemetry.
- Launcher PID lives in `StaticData` (`P=600, I=1.3, D=1.5, F=0`). Both teleop and auto use it.
- `LAUNCHER_MIN_VELOCITY` exists in both `StaticData` (1200) and teleop (1200); the gate is unused.
- `Blue/FullAuto.java` has several path overrides that all return the same path, plus a large
  commented-out block. That is work in progress, not a bug to "clean up" unasked.
- `idk.java` is a scratch servo tuner.
- `StaticData.currentPose` is written by auto only.
- `gradle.properties` enables parallel builds and caching. Keep one Gradle invocation at a time.

## 8. Resources

- Game manual: <https://ftc-resources.firstinspires.org/ftc/game/manual?season=biobuzz>
- FTC docs: <https://ftc-docs.firstinspires.org/>
- FTC SDK: <https://github.com/FIRST-Tech-Challenge/FtcRobotController>
- goBILDA StarterBot guide: <https://www.gobilda.com/ftc-starterbot-with-mecanum-wheels-resource-guide-2026-2027/>
- goBILDA Pinpoint: <https://docs.gobilda.com/pinpoint-odometry-computer/>
- Pedro Pathing: <https://pedropathing.com/docs/> (tuner at `http://192.168.43.1:10158`)
- Panels: <https://panels.bylazar.com/docs/>
- Sloth: <https://github.com/frozenmilk/sloth>

## 9. Definition of done

- [ ] Compile clean, unit tests pass.
- [ ] Hardware names, directions, safety limits unchanged unless approved.
- [ ] New tunables have a default, a range guard and a restore path.
- [ ] Telemetry still shows what changed.
- [ ] Short commit message describing the behavior change. No build output.

## 10. Git

Commit only at a verified checkpoint, one logical change per commit. Short, lowercase, behavior
first: `windmill speed 0.33`, `fix launcher speed getting reset`. No AI attribution.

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
