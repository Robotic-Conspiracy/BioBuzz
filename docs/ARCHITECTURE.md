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

Hardware names and directions are defined in `StaticData.java`. Pedro Pathing copies of the
drivetrain and odometry names live in `pedro/Constants.java`; keep both in sync with the robot.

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

Drive modes and tuning values are read from and written to `SharedPreferences("biobuzz")`.

## Autonomous state machine

`FullAutoMain` is the base class. `Blue/FullAuto.java` only supplies poses and paths.

```mermaid
stateDiagram-v2
    [*] --> Wait: init() builds Follower, setPose(start)
    Wait --> Moving: 10 s after init, follow(path)
    Moving --> Shooting: at path end, start 3 s shoot timer
    Moving --> Intaking: at path end, intake on
    Shooting --> Moving: next path
    Intaking --> Moving: 3 s elapsed, next path
    Moving --> Parked: ShootToPark, fold intake
    Parked --> [*]
```

Path order is the `Paths` enum: start → shoot → flower → shoot → flower → shoot → park.

While shooting: launcher `setVelocity(1160)`, windmill power 0.5 when launcher within ±20 ticks/s
of 1160. After 5 s: launcher and windmill stop, flower intake goes to extended position, state
returns to `Idle` and the next path starts.

While intaking: intake power 1, flower intake extended, stops after 3 s.

The auto reuses the same launcher controller idea as teleop, but with its own fixed speed and
windmill power values.
