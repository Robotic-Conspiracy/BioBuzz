---
name: FTC Autonomous and Pedro Pathing
description: Build, fix, or tune autonomous OpModes in this repo using Pedro Pathing 3.x (revhub), goBILDA Pinpoint odometry, and the autotuner. Use for path definitions, Follower setup, localization tuning, or auto state machines.
---

# Autonomous and Pedro Pathing

Pedro Pathing `revhub` 3.0.2 + `tuning` 1.0.3. Docs: <https://pedropathing.com/docs/>.

## Current state

- `pedro/Constants.java` builds a working `Follower`:
  `new Follower(new PinpointLocalizer(h, localizerConfig), new Mecanum(h, drivetrainConfig), new Foresight(foresightConfig))`.
  `foresightConfig` is tuned (max velocities/decels set). Do not reset those values without the team.
  `Constants.create()` returns null on a test bot without the drivetrain or Pinpoint. `FullAutoMain`
  disables auto whenever any device is missing and lists what is missing on telemetry.
- `PinpointConfig` offsets are in **inches** (x 3.3159, y -4.5358, y pod `REVERSED`, `MM` no longer used).
- `FullAutoMain` runs the state machine. `Blue/FullAuto.java` supplies blue-side poses/paths only.
- `FullAutoMain.loop()` waits `StaticData.AUTO_START_DELAY_S` (10 s) after START before calling
  `follower.update()`. The timer starts in `start()`, not `init()`. Confirm with the team before
  removing.
- `updateMove()` calls `followOnce(path)`: `follower.follow(path)` runs once per path transition,
  not every loop.
- `FullAutoMain.updateShoot()` uses `StaticData.AUTO_SHOOT_VELOCITY` (1160) and feeds the windmill
  at `AUTO_WINDMILL_POWER` (0.5) while launcher speed is within `AUTO_SHOOT_TOLERANCE` (±20) ticks/s.
  After `AUTO_SHOOT_TIME_S` (5 s) it stops launcher and windmill, sets the flower intake extended,
  and returns to `Idle`. Intake state runs `AUTO_INTAKE_TIME_S` (3 s) at power 1.
- `Paths.getNextPath()` uses `ordinal + 1` clamped at `Done`.

## Coordinates and paths

```java
private final PoseFactory poseFactory = PoseFactory.degrees();
Pose start = poseFactory.of(132.2564, 107.9911, 180);
Path p = Paths.line(start, next).linear(start, next);
Path c = Paths.curve(start, ctrl1, end).linear(start, end);
```

- Inches and degrees in subclass code.
- Start pose must match where the robot is placed.
- Stacked curve/line calls: outer defines the path, `.linear(...)` approximate heading interpolation.
- Do not paste Pedro snippets from another major version; check `:TeamCode:dependencies` if an import
  fails.

## Tuning (robot + browser)

1. Build and deploy (skill `ftc-build-deploy`).
2. Connect laptop to robot Wi-Fi, open `http://192.168.43.1:10158`.
3. Run procedures from `pedro/Tuning.java` / `Constants.tests()`:
   - Mecanum — drivetrain constants
   - Pinpoint — pod directions and offsets
   - Foresight — velocity/deceleration controllers
   - Tests — verify odometry axes
4. Copy tuned values back into `Constants.java`, rebuild, verify.

Autotuning moves the robot. Field clear, human on the controller.

## Checklist

- [ ] `Constants.create()` returns a valid Follower; foresight config kept in sync.
- [ ] `setPose(start)` matches placement; other alliance mirrored.
- [ ] Path changes confined to the alliance subclass.
- [ ] State machine reaches `Done`, no infinite `Moving`/`Shooting`.
- [ ] Compile + tests green; ask before running on the field.
