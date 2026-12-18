---
name: FTC Robot Code
description: Write or modify FTC OpModes, teleop, autonomous, telemetry and live-tunable constants in this BioBuzz robot repo (Java, TeamCode module). Use for any change to robot behavior.
---

# FTC Robot Code (BioBuzz / TeamCode)

Rules live in `AGENTS.md`. All robot code is in `TeamCode/src/main/java/org/firstinspires/ftc/teamcode/`.
Never edit `FtcRobotController/`.

## Before writing code

1. Read `StaticData.java` — hardware names, directions, launcher PID, servo positions.
2. Read the file you change. `BioBuzzStarterbotTeleopMecanum.java` and `autos/FullAutoMain.java`
   are stateful.
3. Ask the user before changing hardware names, directions, polarity or safety limits.

## OpMode skeleton

```java
@TeleOp(name = "My OpMode", group = "Test")
// @Disabled for WIP
public class MyOpMode extends OpMode {
    private DcMotor leftFrontDrive;

    @Override public void init() {
        leftFrontDrive = hardwareMap.get(DcMotor.class, StaticData.LEFT_FRONT_NAME);
        telemetry.addData("Status", "Initialized");
    }
    @Override public void loop() {
        telemetry.update();
    }
}
```

Use `LinearOpMode` only when blocking order matters. Existing autos use `OpMode` + state machines.

## Hardware access

- Names come from `StaticData`. Add a constant there instead of a string literal.
- Look devices up with `Hardware.optional(...)`; it returns null when the device is not configured,
  so the same code runs on a test bot. Null-guard every use and show "not connected" on telemetry.
- Set direction and `ZeroPowerBehavior` once in `init()`, only when the device is not null.
- No `Thread.sleep()` in `init()` or `loop()`.

## Telemetry

```java
telemetry.addData("Launcher", "%s (goal %d, speed %.0f)", state, target, velocity);
telemetry.addData("launcherVel", velocity);   // numeric copy for graphs
telemetry.addData("batteryV", voltageSensor.getVoltage());
telemetry.update();                           // once per loop
```

Keep existing keys (`launcherVel`, `launcherTarget`, `batteryV`, ...) — graphs use them.
No web dashboards. Telemetry is `telemetry.addData(...)` + `telemetry.update()` on Driver Station.

FTC Dashboard, Slothboard dashboard, Panels and the Pedro tuner web UI are removed; do not add
them back.

## Tunables

All tunables live in `StaticData` as plain static fields:

- `DEF_*` constant + `public static` field.
- `inRangeOrDefault` / `restoreDouble` / `restoreInt` range guards at restore and use sites.
- `restoreTuning(prefs)` in `@OnCreate onRobotCreate()` and at OpMode init brings values back.
- `saveTuning(prefs)` is called when teleop sees a changed snapshot (`tuningSnapshot()`) and on
  `stop()`. If you add a tunable, also add it to `restoreTuning`, `saveTuning` and
  `tuningSnapshot`.

## Gamepad map (teleop)

| Input | Action |
|---|---|
| Left stick | translate (`forward = -left_stick_y`, `strafe = -left_stick_x`) |
| Right stick X | rotate |
| Left trigger − right trigger | intake power (right pulls in) |
| Right bumper | launcher to `LAUNCHER_TARGET_VELOCITY` |
| Left bumper | launcher reverse (`-200`) |
| — | windmill auto-runs at power 1 while launcher within 30 ticks/s of target; `-1` when reversing |
| A | flower intake extended; released = folded |
| D-pad up / down | toggle drive mode 1 / 2, press again to return to 0 |
| Y | cycle drive modes 0 → 1 → 2 |
| B | start `HiveShooter` (closest spot for `StaticData.RED_TEAM`, align, shoot); press again to abort |

Drive modes: 0 normal, 1 always inverted, 2 inverted while intake active. Saved in
`SharedPreferences("biobuzz")`. `mecanumDrive()` applies `DRIVE_DEADZONE`, normalizes, then
multiplies by `DRIVE_POWER_SCALE`. Do not bypass those. While `HiveShooter` is active it owns
drive, launcher, windmill and flower intake; teleop skips its normal writes for them.

## Tests

JUnit 4 + Mockito, real methods with mocked `DcMotor` (reflection sets private fields). Add tests in
`TeamCode/src/test/java/org/firstinspires/ftc/teamcode/` when changing drive math, clamps or
persistence. Run through the `gradle` tool (`:TeamCode:testDebugUnitTest`); one Gradle run at a time.

## Autonomous

See skill `ftc-autonomous-pathing`. `FullAutoMain` owns the state machine; a subclass only supplies
poses and paths.

## Checklist

- [ ] Hardware names and directions unchanged unless approved.
- [ ] Safety defaults not raised silently.
- [ ] Deadzone, normalization and range guards intact.
- [ ] No blocking call in `loop()`; telemetry once per loop.
- [ ] Compile + tests green.
- [ ] `logs.md` updated with what changed and why.
- [ ] Tell the user to test on blocks first.
