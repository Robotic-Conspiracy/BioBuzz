# Architecture

Robot code lives in `TeamCode/src/main/java/org/firstinspires/ftc/teamcode/`.

## Hardware map

| Role | HardwareMap name | Type | Setup |
|---|---|---|---|
| Left front drive | `left_front_drive` | DcMotor | REVERSE, BRAKE |
| Right front drive | `right_front_drive` | DcMotor | FORWARD, BRAKE |
| Left back drive | `left_back_drive` | DcMotor | REVERSE, BRAKE |
| Right back drive | `right_back_drive` | DcMotor | FORWARD, BRAKE |
| Intake | `intake` | DcMotor | REVERSE, BRAKE |
| Launcher | `launcher` | DcMotorEx | RUN_USING_ENCODER, BRAKE |
| Windmill | `windmillServo` | CRServo | power 1 while launcher at speed |
| Flower intake | `flower_intake` | Servo | 0 extended, 0.6 folded |
| Odometry | `pinpoint` | goBILDA Pinpoint | 4-bar pods, offsets in inches |

Hardware names and directions are defined in `StaticData.java`. `pedro/Constants.java` reads the
drivetrain and Pinpoint names/directions from `StaticData`; keep the Pinpoint offsets in
`pedro/Constants.java` in sync with the robot.

Devices are optional. Every OpMode looks hardware up through `Hardware.optional(...)`, which
returns null when the device is not in the robot config, so the same APK runs on a test bot with
only some motors or servos attached. Teleop runs with whatever is present and skips missing parts;
on the full robot nothing changes. Autonomous (`FullAutoMain`, `LeaveAuto`) is disabled unless
every device it needs is detected, and shows what is missing during init. `Constants.create()`
returns null when the drivetrain or Pinpoint is missing.

## Teleop loop

```mermaid
flowchart TD
    S([loop]) --> G[read gamepad1]
    G --> MODE{drive mode}
    MODE -->|0| DRIVE[mecanumDrive]
    MODE -->|1| INV[invert stick inputs] --> DRIVE
    MODE -->|2| INT{intaking?}
    INT -->|yes| INV
    INT -->|no| DRIVE
    DRIVE --> N[deadzone -> normalize -> DRIVE_POWER_SCALE]
    N --> PW[set 4 wheel powers once]
    G --> INTAKE[left trigger - right trigger] --> IM[set intake power]
    G --> BUMP{right / left bumper}
    BUMP -->|right| LSP[launcher target speed]
    BUMP -->|left| LSR[launcher reverse]
    BUMP -->|none| LS0[launcher 0]
    LSP --> WIND[windmill +1 while near target]
    G --> AKEY{A held} --> FL[flower intake 0 / 0.6]
    PW --> TEL[telemetry.update]
    IM --> TEL
    WIND --> TEL
    FL --> TEL
```

Drive modes are saved to `SharedPreferences("biobuzz")`. Tunables in `StaticData` are restored
from prefs at startup and saved on change. At the top of every loop the OpMode calls
`Settings.drain()` and publishes telemetry/gamepad to `DashboardState` (and samples `Recorder`);
web server threads only read that snapshot. See [`DASHBOARD.md`](DASHBOARD.md).

## Autonomous state machine

`FullAutoMain` is the base class. `Blue/FullAuto.java` only supplies poses and paths.

```mermaid
stateDiagram-v2
    [*] --> Wait: init() builds Follower, setPose(start)
    Wait --> Moving: AUTO_START_DELAY_S (10 s) after START, follow(path)
    Moving --> Shooting: at path end, start 5 s shoot timer
    Moving --> Intaking: next path, intake on for 3 s
    Shooting --> Moving: timer done, next path
    Intaking --> Moving: 3 s elapsed, intake off, switch to park
    Moving --> Parked: ShootToPark, fold intake
    Parked --> [*]
```

Path order is the `Paths` enum: start, shoot, flower, shoot, flower, shoot, park, done.

While shooting: launcher `setVelocity(AUTO_SHOOT_VELOCITY)` (1160), windmill power
`AUTO_WINDMILL_POWER` (0.5) when launcher is within `AUTO_SHOOT_TOLERANCE` (±20) ticks/s of 1160.
After `AUTO_SHOOT_TIME_S` (5 s): launcher and windmill stop, flower intake goes to extended
position, state returns to `Idle` and the next path starts.

While intaking: intake power 1, flower intake extended, stops after `AUTO_INTAKE_TIME_S` (3 s).
All auto constants are tunable in `StaticData`.

## Web dashboard

`web/Dashboard.java` registers `/dashboard/` and every file in `assets/web/` (plus
`/dashboard/api/*`) on the SDK's `CoreRobotWebServer` (NanoHTTPD, port 8080) through
`@WebHandlerRegistrar`.

```
Teleop / FullAutoMain loop thread          SDK web server thread(s)
  Settings.drain()  <-- edits queued <-----  POST /api/settings (range checked, token)
  write DashboardState (volatile) ------->  GET  /api/state (JSON copy, ring buffers)
  Recorder.sample()                         POST /api/record/start|stop (flag only)
```

- Telemetry is published by `BioBuzzStarterbotTeleopMecanum.loop()`; `FullAutoMain.loop()` adds
  auto path/state, Pinpoint pose, trail points and path events.
- No hardware is touched from a web thread. `Settings.queue` only stores pending values;
  `drain()` runs on the OpMode loop.
- Frontend is plain ES modules + CSS + vendored Three.js r169; no Node build step, no internet on
  the hub. Assets are bundled in the APK.
- Field/start pose rules and limits are in [`DASHBOARD.md`](DASHBOARD.md).
