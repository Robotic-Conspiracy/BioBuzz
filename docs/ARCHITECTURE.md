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
    G --> BKEY{B pressed} --> HS[HiveShooter: closest spot for RED_TEAM -> align -> shoot]
    HS -->|B again| ABORT[abort: stop drive, launcher/windmill 0]
    HS --> TEL[telemetry.update]
    PW --> TEL
    IM --> TEL
    WIND --> TEL
    FL --> TEL
```

Drive modes are saved to `SharedPreferences("biobuzz")`. Tunables in `StaticData` are restored
from prefs at startup and saved on change. There is no live web dashboard.

### Teleop hive shot (B)

`StaticData.RED_TEAM` (`false` = blue default, `true` = red) picks the alliance for the B shot.
`HiveShooter` owns drive, launcher, windmill and flower intake while active, so the normal
teleop writes are skipped for those devices that loop. Pressing B starts a sequence from the
current Pinpoint pose (`Constants.create()` builds the `Follower`; the localizer is updated each
idle teleop loop). It picks the closest of that team's two shooting spots in `HiveShooter.java`
(blue top/bottom; red is mirrored across field x = 72), follows a Pedro linear path to it, then
stops the drive and runs the launcher at `AUTO_SHOOT_VELOCITY` with the windmill feeder at
`AUTO_WINDMILL_POWER` while within `AUTO_SHOOT_TOLERANCE`, for `AUTO_SHOOT_TIME_S`. Pressing B
again before it finishes aborts: drive stops, launcher and windmill go to 0, flower intake folds.
On a bot without the drivetrain or Pinpoint the sequence is unavailable (shows it on telemetry).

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
