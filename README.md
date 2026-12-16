# BioBuzz

FTC 2026–2027 robot code for team **Robotic Conspiracy**.

Game: **BIOBUZZ**. Shoot **POLLEN** into the **HIVE / CELLS**, collect from **FLOWERS** and
the **GARDEN**. 30 s autonomous + 2 min teleop.

Robot: goBILDA StarterBot with mecanum wheels and a goBILDA Pinpoint odometry computer.

## First time here

Read [`AGENTS.md`](AGENTS.md). It covers the hardware map, repo layout, build commands, code style
and git rules. It is written for AI agents and humans alike.

## Build and test

- Open the project in Android Studio (Narwhal 3 or later) and press Run.
- From a terminal (set `JAVA_HOME` to Android Studio's `jbr` folder first):

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
.\gradlew.bat :TeamCode:compileDebugJavaWithJavac --console=plain
.\gradlew.bat :TeamCode:testDebugUnitTest --console=plain
.\gradlew.bat :TeamCode:assembleDebug --console=plain
```

Run one Gradle build at a time. The APK lands in `TeamCode/build/outputs/apk/debug/`.

In OpenCode, the `gradle` tool does the same thing and finds the JDK for you.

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

## Code map

```
TeamCode/src/main/java/org/firstinspires/ftc/teamcode/
├── StaticData.java                        hardware names, directions, launcher PID, servo positions
├── BioBuzzStarterbotTeleopMecanum.java    main teleop
├── idk.java                               flower intake servo test
├── autos/
│   ├── FullAutoMain.java                  auto state machine
│   ├── LeaveAuto.java                     simple leave auto
│   └── Blue/FullAuto.java                 blue auto poses and paths
└── pedro/
    ├── Constants.java                     Pedro Pathing configs and Follower factory
    ├── Tuning.java                        autotuner procedures
    └── procedures/                        Mecanum, Pinpoint, Foresight and other tuners
```

Don't edit `FtcRobotController/` — that is the FTC SDK.

## Libraries

- [FTC SDK](https://github.com/FIRST-Tech-Challenge/FtcRobotController) 12.0.0
- [Pedro Pathing](https://pedropathing.com/docs/) 3.0.2 (autonomous paths, Pinpoint, tuning)
- [Panels by Lazar](https://panels.bylazar.com/docs/) 1.0.20 (telemetry)
- [Sloth](https://github.com/frozenmilk/sloth) 0.3.2 (loaded, not used by robot code yet)

Tuner UI: `http://192.168.43.1:10158` while connected to the robot Wi-Fi.

## Contributing

Small changes, build and test before committing. Short commit messages like `windmill speed 0.33`.
No force-pushing `master`. Details in [`AGENTS.md`](AGENTS.md).
