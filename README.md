<p align="center">
  <img src="TeamCode/src/main/assets/dash/crow.jpg" alt="Robotic Conspiracy" width="150">
</p>

<h1 align="center">BioBuzz</h1>

<p align="center">
  FTC 2026&ndash;2027 robot code for team <b>Robotic Conspiracy</b>
</p>

<p align="center">
  <img alt="Game" src="https://img.shields.io/badge/game-BIOBUZZ%202026--27-6f42c1?style=flat-square">
  <img alt="Java" src="https://img.shields.io/badge/Java-8-b07219?style=flat-square&logo=openjdk&logoColor=white">
  <img alt="Pedro Pathing" src="https://img.shields.io/badge/Pedro%20Pathing-3.0.2-00a6a6?style=flat-square">
  <img alt="Sloth" src="https://img.shields.io/badge/Sloth-0.3.2-4b8bbe?style=flat-square">
</p>

Game: **BIOBUZZ**. Shoot **POLLEN** into the **HIVE / CELLS**, collect from **FLOWERS** and the
**GARDEN**. 30 s autonomous + 2 min teleop.

Robot: goBILDA StarterBot with mecanum wheels and a goBILDA Pinpoint odometry computer.

Missing hardware is tolerated for teleop: every device is looked up through `Hardware.optional(...)`,
so the same APK also runs on a test bot without some (or all) of the motors and servos and uses
whatever it detects. Autonomous stays disabled unless every device is detected. The full robot
behaves exactly as before.

## Quick start

Open in Android Studio (Narwhal 3 or later) and press **Run**, or build from a terminal:

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
.\gradlew.bat :TeamCode:compileDebugJavaWithJavac --console=plain
.\gradlew.bat :TeamCode:testDebugUnitTest --console=plain
.\gradlew.bat :TeamCode:assembleDebug --console=plain
```

Run one Gradle build at a time. The APK lands in `TeamCode/build/outputs/apk/debug/`.

In OpenCode, the `gradle` tool finds the JDK and runs the task for you.

## How the code fits together

```mermaid
flowchart LR
    DS["Driver Station / gamepad1"] --> T["BioBuzzStarterbotTeleopMecanum"]
    T --> D["mecanumDrive<br/>deadzone, normalize, power scale"]
    D --> M["4 drive motors<br/>BRAKE"]
    T --> I["intake motor"]
    T --> L["launcher (DcMotorEx)<br/>PIDF velocity control"]
    L -->|"within 30 ticks/s of target"| W["windmill CR servo"]
    T --> F["flower intake servo"]
    T <--> P[("SharedPreferences<br/>drive mode + tuning")]
    A["FullAutoMain<br/>auto state machine"] --> C["pedro/Constants<br/>Follower factory"]
    C --> O["Pinpoint odometry"]
    A --> M
    A --> L
    A --> W
```

More detail, including the auto state machine and hardware map: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## OpModes

| OpMode | Type | What it does |
|---|---|---|
| `BioBuzzStarterbotTeleopMecanum` | TeleOp | Driver control: drive, intake, launcher, windmill |
| `LeaveAuto` | Autonomous | Drives backward 0.5 s |
| `FullAutoBlue` | Autonomous | Blue-side Pedro Pathing auto |
| `idk` | TeleOp | Scratch servo tuner for the flower intake |

### Teleop controls

| Input | Action |
|---|---|
| Left stick | Drive |
| Right stick X | Rotate |
| Triggers | Intake (right = in, left = out) |
| Right bumper | Spin launcher to target speed |
| Left bumper | Reverse launcher |
| A | Extend flower intake |
| D-pad up/down | Toggle drive mode 1 / 2 |
| Y | Cycle drive modes 0 → 1 → 2 |

The windmill feeder runs automatically while the launcher is at target speed.

## Repo map

```
TeamCode/src/main/java/org/firstinspires/ftc/teamcode/
├── StaticData.java                        hardware names, tunables, prefs, launcher PID, servo positions
├── BioBuzzStarterbotTeleopMecanum.java    main teleop
├── idk.java                               flower intake servo test
├── autos/
│   ├── FullAutoMain.java                  auto state machine
│   ├── LeaveAuto.java                     simple leave auto
│   └── Blue/FullAuto.java                 blue auto poses and paths
├── web/                                       dashboard backend on the SDK web server (port 8080)
│   ├── Dashboard.java                         registrar, assets, API routes
│   ├── DashboardState.java / Settings.java    live snapshot, tunables queue (OpMode thread)
│   ├── Api.java / Profiles.java / Recorder.java  API, hub profiles, recording buffer
│   └── WebAssets.java / Json.java             asset listing + JSON
├── pedro/
│   └── Constants.java                         Pedro Pathing configs and Follower factory
TeamCode/src/main/assets/web/                    dashboard frontend (HTML/CSS/JS + vendored Three.js)
TeamCode/src/test/java/...                     JUnit tests (23: drive math, tuning, hardware, auto, dashboard)
FtcRobotController/                              FTC SDK (do not edit)
docs/                                            architecture notes + dashboard guide
.agents/                                         AI skills + tool setup
.run/                                            shared Android Studio run configs
plan.md                                          dashboard build plan and research notes
```

Don't edit `FtcRobotController/` — that is the vendored FTC SDK.

## Web dashboard and tuning

The team dashboard is served by the robot on port 8080: open `http://<hub-ip>:8080/dashboard/`
(default hub IP `192.168.43.1`) or `adb forward tcp:8080 tcp:8080` then
`http://127.0.0.1:8080/dashboard/`. It shows live telemetry, a 3D field + StarterBot, the gamepad,
and an auto timeline, and it records/replays matches. It does **not** start/stop OpModes or drive.

Unlock code for edits: `biobuzz` (the dashboard starts locked; tuning, resets and recording need
the token). Tuning edits are staged, range-checked, confirmed for risky values, then applied on
the OpMode loop thread and saved to `SharedPreferences("biobuzz")`.

Tuned values live in `StaticData` static fields (drive scale, deadzone, launcher PID and target
speeds, feeder power, auto timings); path poses stay in `pedro/Constants.java` and
`autos/Blue/FullAuto.java`. Full guide: [`docs/DASHBOARD.md`](docs/DASHBOARD.md).

## Libraries

- [FTC SDK](https://github.com/FIRST-Tech-Challenge/FtcRobotController) 12.0.0
- [Pedro Pathing](https://pedropathing.com/docs/) 3.0.2 (autonomous paths, Pinpoint)
- [Sloth](https://github.com/frozenmilk/sloth) 0.3.2 (hot reload, loaded)

## Agent and contributor setup

- [`AGENTS.md`](AGENTS.md) — hardware map, build commands, style, safety rules, git workflow.
- `.agents/` — all AI tool setup: skills, commands, OpenCode plugin, and harness notes.
  `CLAUDE.md` and `GEMINI.md` are tiny shims that import `AGENTS.md`; Qwen Code, Codex, Cursor,
  Copilot and others read `AGENTS.md` directly.
- `.run/` — shared Android Studio run configs (`TeamCode`, `Sloth Load`, `Unit Tests`), picked up
  automatically on clone. Local `.idea/` files stay unversioned.
- Checkpoint flow: ask an agent to checkpoint; it verifies build + tests, commits and pushes.
- [`logs.md`](logs.md) explains every commit and behavior change in plain language.

Small changes, test before committing. Short commit messages like `windmill speed 0.33`.
No force-pushing `master`.
