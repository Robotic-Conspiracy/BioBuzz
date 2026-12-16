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
- `PinpointConfig` offsets are in **inches** (x 3.3159, y -4.5358, y pod `REVERSED`, `MM` no longer used).
- `FullAutoMain` runs the state machine. `Blue/FullAuto.java` supplies blue-side poses/paths only.
- `FullAutoMain.loop()` waits 10 s after init before calling `follower.update()`. It is a deliberate
  delay (init settle) — confirm with the team before removing.
- `updateMove()` calls `follower.follow(path)` every loop. Pedro's `follow` starts the path; consider
  calling it once on transition if paths keep restarting.
- `FullAutoMain.updateShoot()` uses fixed velocity `1160` and feeds the windmill at power 0.5 while
  launcher speed is within ±20 ticks/s of that. After 5 s it stops launcher and windmill, sets the
  flower intake extended, and returns to `Idle`. Intake state runs 3 s at power 1.
- `Paths` enum has jumps in values (`FlowerToShootPath1(83)`, etc.) — `getNextPath()` uses
  `ordinal+1`, so values are legacy noise. Leave unless asked.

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
