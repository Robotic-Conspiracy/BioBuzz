# BioBuzz Web Dashboard

Live web dashboard served by the Control Hub on port 8080. It shows telemetry from the OpMode
loop, visualises the field and robot, lets the team tune every `StaticData` value, and records /
replays matches. It does **not** start, stop, or drive an OpMode — the Driver Station still does
that.

## Open it

1. Connect a laptop or phone to the robot's WiFi (Control Hub AP, default `192.168.43.1`).
2. Browse to <http://192.168.43.1:8080/dashboard/>.
3. On the bench, forward the port over USB instead:

```powershell
adb forward tcp:8080 tcp:8080
# then open http://127.0.0.1:8080/dashboard/
```

The app takes ~15 s to start after `am start`; the page works before that and reconnects when
the server is up. The SDK's own web server (`CoreRobotWebServer`) serves everything; no extra
port is opened.

## Lock and unlock

The dashboard starts **locked (read-only)**. Tuning edits, resets, recording, and deleting hub
profiles need the team unlock code:

```
biobuzz
```

The unlock code lives in `Api.java` (`UNLOCK_CODE`). Unlocking gives this browser a token kept in
`localStorage`; the Lock button (`L`) clears it on the hub. The token is not real security — it
only keeps accidental taps from changing a match-critical robot. Anyone with the code can edit.

## Tabs

| Tab | Hotkey | What it does |
|---|---|---|
| **Overview** | `1` | Session, launcher, battery, drive mode and pose tiles; launcher velocity-vs-target chart; battery chart; drive/intake/feeder/flower meters; auto state card; gamepad card; alerts & health |
| **Tuning** | `2` | All 16 `StaticData` tunables grouped by category with search, sliders + number inputs, default reset, staged edits, risky-change confirmation |
| **Field** | `3` | 3D field + 3D goBILDA mecanum StarterBot (Three.js), 2D map toggle, camera presets, trail, waypoints, start-pose picker with G304 checklist |
| **Recorder** | `4` | Start/stop hub recording, load latest, download JSON/CSV, replay with scrubber, play/pause/speed, synced charts and 2D replay map |
| **Gamepad** | `5` | Live SVG gamepad1 (sticks, triggers, bumpers, face buttons, D-pad), raw values, teleop mapping notes |
| **Logs** | `6` | Auto events (path transitions) and session diagnostics |
| **Settings** | `7` | Profiles on hub + in browser (save/load/delete), overview widget visibility, export/import JSON, robot & field info |

Other shortcuts: `Ctrl/Cmd+K` opens the command palette (jump to tabs, lock/unlock, start/stop
recording, reset layout, toggle 2D/3D, set any start preset); `L` locks/unlocks; `R` toggles
recording; `/` focuses the Tuning search; `Esc` closes modals/palette.

## Tuning safety

- Tunables are the `public static` fields in `StaticData` (PID, launcher speeds, feeder, drive
  scale/deadzone, auto timings). Keep `Settings.java` descriptors in sync when adding a tunable;
  `DashboardRegistryTest` checks coverage.
- Web requests only **queue** values (`Settings.queue`). `Settings.drain()` runs at the top of the
  teleop/auto loop on the OpMode thread, writes the fields, and saves `SharedPreferences("biobuzz")`.
  Hardware is never touched from a web server thread.
- Values are range-checked against the same limits as `StaticData.restoreTuning` before queueing.
- Setting the same value in the browser is a no-op; staged changes show as dirty until Apply.
- `/settings/reset` resets one key (`{"key":"P"}`) or all keys to their `DEF_*` defaults.

## Recorder + replay

- The hub keeps a ring buffer of up to 18,000 loop samples (`Recorder.java`, ~6 min at 50 Hz) with
  `t, x, y, heading, launcherVel, launcherTarget, batteryV, lf, rf, lb, rb, intake, windmill`.
- Recording starts/stops from the Recorder tab (unlocked) or `R`; the top bar shows a `REC` pill.
- Replay plays the loaded buffer back on the Recorder tab; scrub, speed (0.25x–4x), synced charts
  and 2D map with the chosen start pose and trail.
- Downloads (`JSON`/`CSV`) happen in the browser; nothing extra is stored on the hub.

## Field, start poses, and G304

- Field frame used everywhere: Pedro/Pinpoint pose in inches, origin at the red corner,
  `x = 0` red alliance wall, `x = 144` blue alliance wall, `y = 0` audience wall, `y = 144` far
  wall. Robot heading is degrees CCW from +x.
- Pedro localizes relative to the start pose set with `follower.setPose(...)`. The chosen start
  pose (`biobuzz.dashboard.startPose` in `localStorage`) is only the map overlay; it does **not**
  change the autonomous start pose in `Blue/FullAuto.java`. Pick the preset matching the real
  robot placement so the trail/replay lines up.
- `START_PRESETS` in `app/fielddata.js` are 8 blue-wall presets mirrored to red (16 total), plus
  the exact `FullAutoBlue` start pose `(132.2564, 107.9911, 180°)` as `TEAM_AUTO_START`.
- `validateStart(pose)` checks the G304 summary: inside the field, on own alliance third
  (A–C red / D–F blue), touching the perimeter wall (within one half-robot), not in the LOADING
  ZONE, not inside a FLOWER scoring volume, and fitting the 18 in starting cube. It is a helper,
  not a rules replacement — always confirm against the current game manual.
- **Known approximation:** exact HIVE/CELLS, FLOWERS, GARDEN, LOADING ZONE and column geometry is
  drawn from the public rule text and team paths, not measured CAD. Refine coordinates in one
  place: `TeamCode/src/main/assets/web/app/fielddata.js`.
- Teleop does not publish a Pinpoint pose; `pose.valid` is only true after an autonomous run
  publishes `follower.pose()`.

## API

All routes are under `/dashboard/api/`; request/response bodies are JSON. Served by
`web/Api.java` through NanoHTTPD handlers registered in `web/Dashboard.java`.

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/ping` | — | `{"ok":true,"robot":"BioBuzz","time":ms}` |
| GET | `/state` | — | `{now, session, telemetry, auto, pose, gamepad, recording, recorded, locked, trail, events}` |
| GET | `/settings` | — | `{settings:[{key,label,category,unit,min,max,step,default,risky,integer,pending,value}]}` |
| POST | `/settings` | `{token, values:{KEY:number}}` | `{ok, settings}` or `{ok:false, error}` |
| POST | `/settings/reset` | `{token, key?}` | `{ok, settings}` |
| POST | `/unlock` | `{code}` | `{ok, token}` or `{ok:false, error}` |
| POST | `/lock` | `{}` | `{ok:true}` (clears token) |
| POST | `/record/start` | `{token}` | `{ok, recording}` |
| POST | `/record/stop` | `{token}` | `{ok, recording}` |
| GET | `/record` | — | `{recording, count, durationMs, keys, samples:[[...]]}` |
| GET | `/profiles` | — | `{profiles:[{id, data}]}` |
| POST | `/profiles` | `{token, name, data}` | `{ok, id, name}` |
| POST | `/profiles/delete` | `{token, id}` | `{ok}` |

Note: NanoHTTPD does not give a handler the body of a `DELETE`, so profile deletion is a `POST`.
Profiles are stored on the hub as `files/dashboard/profiles/<id>.json`; browser profiles live in
`localStorage` (`biobuzz.dashboard.profiles`).

## Threading rules

- The OpMode thread (`teleop`/`FullAutoMain`) is the only writer of `DashboardState` fields,
  trail/events ring buffers, and recorder samples. It calls `Settings.drain()` at the top of
  `loop()` so queued tuning changes apply on the same thread that touches motors.
- Web server threads only read volatile fields / copy ring buffers into JSON strings, and only
  queue settings or toggle recording flags.
- Never call hardware (`HardwareMap`, motor/servo getters) from a web request thread.

## Files

```
TeamCode/src/main/java/org/firstinspires/ftc/teamcode/web/
├── Dashboard.java      @WebHandlerRegistrar entry, registers /dashboard + every asset + API
├── WebAssets.java      lists assets/web/** recursively, reads bytes, MIME map
├── Json.java           tiny JSON writer + parser
├── DashboardState.java live snapshot, pose trail ring, event ring
├── Settings.java       tunable descriptors, range checks, queue/drain, prefs save
├── Api.java            API handlers, unlock token, request body parsing
├── Recorder.java       loop-sampled recording ring buffer
└── Profiles.java       hub profile files

TeamCode/src/main/assets/web/
├── index.html
├── styles/app.css
├── app/main.js         boot, router, nav, topbar, alerts, unlock modal, palette, hotkeys
├── app/store.js        API client, 10 Hz polling, history, token
├── app/ui.js           DOM + modal + toast helpers
├── app/charts.js       canvas line chart, sparkline, meters
├── app/alerts.js       alert rules + panel
├── app/gamepad.js      SVG gamepad1 visualizer
├── app/gamepadPage.js  Gamepad tab
├── app/overview.js     Overview tab + widget list
├── app/fielddata.js    field constants, start presets, G304 validation, saved start pose
├── app/field3d.js      Three.js field + StarterBot + camera/trail/animation
├── app/field2d.js      top-down canvas field map
├── app/field.js        Field tab (3D/2D toggle, camera, HUD, start picker)
├── app/startpicker.js  shared start-pose picker
├── app/tuning.js       Tuning tab
├── app/recorder.js     Recorder/replay tab
├── app/logs.js         Logs tab
├── app/settingsPage.js Settings tab (profiles, layout, import/export, info)
└── vendor/three.module.min.js   Three.js r169 (MIT), vendored so the hub needs no internet
```

## Developing / deploying UI changes

- `assets/web/**` is packaged into the APK. After editing HTML/CSS/JS, rebuild and install:
  `:TeamCode:assembleDebug`, then `adb install -r TeamCode/build/outputs/apk/debug/TeamCode-debug.apk`,
  force-stop and start `FtcRobotControllerActivity`, wait for `dashboard registered at /dashboard/`
  in `logcat`.
- Because the web server matches registered paths exactly, every new file under `assets/web/`
  must be in the build and is auto-registered by `WebAssets.list()`.
- Test API quickly after forwarding the port:

```powershell
curl.exe -s http://127.0.0.1:8080/dashboard/api/state
curl.exe -s -X POST http://127.0.0.1:8080/dashboard/api/unlock -H "Content-Type: application/json" -d '{\"code\":\"biobuzz\"}'
```

- Unit tests: `DashboardRegistryTest` covers tunable descriptor coverage, range checks, queue +
  drain, settings JSON, recorder round-trip and JSON escaping.

## Limits

- No OpMode start/stop, no driving, no live servo/motor commands from the browser.
- The 3D field elements and StarterBot are procedural approximations (box/cylinder geometry),
  not official CAD.
- Browser `localStorage` is per-browser; hub profiles sync across laptops only when unlocked.
- Assets are bundled into the APK; there is no hot reload of the dashboard itself.
