# Web Dashboard — build plan (branch `web-dashboard`)

Living document for this feature. **Read this first when resuming.** Update the checkboxes and the
"State / next step" section as work lands, and commit `plan.md` with each milestone.

- Branch: `web-dashboard` (do **not** merge to `master` until the whole feature is done, tested on
  the robot, and reviewed by the user).
- Repo: `C:\Users\2038162\Desktop\robot\BioBuzz` (FTC BIOBUZZ 2026-2027, team Robotic Conspiracy).
- Target robot: goBILDA **FTC StarterBot with Mecanum Wheels (2026-2027)**, part `3200-2627-0004`.
- Connected hub (bench): `adb` serial `9e805a5cd64381c7` (Control Hub v1.0).
- `adb` path: `%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe`.
- Java is not on `PATH`. Use the `gradle` tool from Code Mode, or
  `$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"` + `.\gradlew.bat …`.
- One Gradle invocation at a time. Configuration cache + build cache are enabled.

## State / next step

| Item | State |
|---|---|
| Branch created | done (`web-dashboard` off `master` @ `0b4c8d6`) |
| Research: SDK web server hook | done (details below) |
| Research: G304 starting rules | done (details below) |
| Research: field geometry + assets | partly (manual HTML + field CAD downloaded to temp; need element coordinates) |
| Milestone 0 spike (8080 on hub) | **done** — SDK server on 8080 found `teamcode.web.Dashboard.register` (logged `dashboard registered at /dashboard/ (5 files)`), ping/index/assets all 200 over `adb forward` |
| Java telemetry core | done: `DashboardState` (pose, trail, telemetry, gamepad, auto status, events), `Recorder` (loop-sampled ring buffer), `Profiles` (hub files), wired into teleop + `FullAutoMain` |
| Settings registry | done: `web/Settings.java` reflection defaults, 16 descriptors, validated queue + `drain()` on OpMode thread, prefs save; `DashboardRegistryTest` (7 tests) passes |
| Frontend shell | placeholder only (index + ping); real UI next |
| Field 3D | not started |
| Tuning UI | not started |
| Recorder/replay | not started |
| Extras (alerts, gamepad, timeline, palette, layouts) | not started |
| Docs + tests + robot verification | not started |

## Goal

A complete, self-hosted web dashboard on the robot at **port 8080**, Linear-style UI, that:

- shows every telemetry value with visual widgets (tiles, gauges, sparklines, charts, tables),
- makes **every robot setting** editable (all `StaticData` tunables), with unlock + confirm + reset,
- saves and loads named layout profiles (browser **and** on the hub),
- renders a **live 3D BIOBUZZ field** with the goBILDA StarterBot (mecanum) model, live pose,
  heading, path trail, and legal starting-position presets,
- records a match and replays it with a scrubber, plus CSV/JSON export,
- shows robot health alerts, a gamepad visualizer, the auto state timeline and waypoints,
- has a Cmd/Ctrl-K command palette and keyboard shortcuts,
- works with no internet at runtime (all assets vendored into the APK).

## Decisions taken (user answers)

| Question | Answer |
|---|---|
| Control | Telemetry + live tuning. **No** OpMode start/stop from the browser. |
| Profiles | Saved in the browser **and** on the hub (shared JSON). |
| Field | Full 3D field + 3D robot, with a 2D top-down toggle. |
| Extras | Recorder + replay, alerts/health, gamepad visualizer, command palette, auto timeline, fixed tabs. |
| Safety | Dashboard starts locked; unlock to edit; confirm risky values; reset-to-default. |

Additional user note: the field map must be driven by a **starting position** the user picks, since
Pedro localizes relative to the start pose; provide every starting position the manual allows and
validate the chosen pose.

## Research notes

### SDK web server (verified from the 12.0.0 jars)

- `org.firstinspires.ftc.robotserver.internal.webserver.CoreRobotWebServer` (module `RobotServer`)
  implements `com.qualcomm.robotcore.util.WebServer`, is a **NanoHTTPD**, and has
  `private static final int DEFAULT_PORT = 8080`. The 1-arg constructor delegates to
  `this(8080, networkType)`.
- It is created in `FtcRobotControllerService.onCreate` and `start()`ed from the service when the
  network connection starts (`WebServer.start()` → `NetworkConnection.enable()` → NanoHTTPD start).
  `stop()` is called in `onDestroy`.
- Team code hooks in with `org.firstinspires.ftc.ftccommon.external.WebHandlerRegistrar`
  (`@Target(METHOD)`, `@Retention(RUNTIME)`): a **public static** method whose parameter is
  `com.qualcomm.robotcore.util.WebHandlerManager`. Sloth ships a type-safe wrapper
  (`dev.frozenmilk.sinister.sdk.apphooks.WebHandlerRegistrar`) that works the same way; the SDK
  annotation is enough and adds no dependency.
- `WebHandlerManager` API:
  - `void register(String path, WebHandler handler)`
  - `WebHandler getRegistered(String path)`
  - `void registerObserver(String path, WebObserver observer)`
  - `WebServer getWebServer()`
- **Matching is an exact `Map.get(uri)`** in `RobotWebHandlerManager.serve` — there is **no prefix
  or wildcard matching**. Unmatched URIs fall through to the SDK's own `serveAsset` handler.
  Consequence: every dashboard URL must be registered explicitly. Plan: at bootstrap, recursively
  list `assets/web/` with `AssetManager.list()` and register one handler per file, plus the JSON
  endpoints. Keep the file list small and flat-ish, or register a single handler for a fixed set of
  known paths.
- `WebHandler` signature: `NanoHTTPD.Response getResponse(NanoHTTPD.IHTTPSession session) throws IOException, ResponseException`.
  Build responses with `NanoHTTPD.newFixedLengthResponse(status, mime, bodyOrStream)`.
- `RobotWebHandlerManager` has helpers: `OK_RESPONSE`, `INTERNAL_ERROR_RESPONSE`,
  `internalErrorResponse(...)`, `clientBadRequestError(...)`.
- `RobotWebHandlerManager.serve` first calls `SessionCookie.ensureInSession(session)` and runs every
  registered `WebObserver` — no auth gate of its own, so our endpoints are reachable by anyone on
  the robot network. Safety therefore lives in our own unlock token + validation, not in the SDK.
- `CoreRobotWebServer` also exposes `getWebSocketManager()` (`WebSocketManager`:
  `registerNamespaceHandler`, `registerNamespaceAsBroadcastOnly`, `broadcastToNamespace`,
  `webSocketIsSubscribedToNamespace`). **SSE/HTTP polling is simpler and good enough**; only
  consider websockets if polling proves too slow.
- Fallback if the SDK server is not listening: `fi.iki.elonen.NanoHTTPD` classes ship inside the SDK
  jars (visible from TeamCode), so we can start our own `NanoHTTPD` bound to 8080 from the registrar.
  Prefer the SDK server (no port fights, already started by the app).
- NanoHTTPD `Response` API available for streaming: `setChunkedTransfer(true)`, `setData(InputStream)`,
  `setMimeType(String)`, `addHeader(k, v)`, `setGzipEncoding(boolean)`.

### Field and starting positions (Competition Manual TU13, BIOBUZZ)

Source used: `https://ftc-resources.firstinspires.org/ftc/archive/2027/game/cm-html/BIOBUZZ%20Competition%20Manual%20-%20TU13.htm`
(saved at `%TEMP%\biobuzz_cm.html`).

- Field ≈ **144 in × 144 in** (365.75 cm) inside the perimeter walls, TILES floor, six FIELD
  **columns A–F**: red owns A/B/C, blue owns D/E/F (Figure 9-4).
- Scoring elements/zones to draw: **POLLEN**, **NECTAR**, **HIVE / CELLS** (hive tips),
  **FLOWERS** (scoring volumes), **GARDEN**, **LOADING ZONE**, alliance walls (audience + rear).
- **G304** (robot setup) — a legal start must be:
  - **A.** fully contained on its own alliance side (columns A/B/C red, D/E/F blue),
  - **B.** not attached to, entangled with, or suspended from any field element,
  - **C.** **touching the FIELD perimeter wall**,
  - **D.** not contacting or inside the scoring volume of a FLOWER,
  - **E.** **not in the LOADING ZONE**,
  - **F.** confined to STARTING CONFIGURATION (18 in cube, R102/R103),
  - **G.** in contact with exactly 4 pre-load POLLEN on its own alliance side,
  - **H.** fully motionless after INIT.
  Violation: match will not start until fixed; DISABLED/removed if not a quick remedy.
- So starts are a **region along each alliance's perimeter wall**, not fixed points. Dashboard
  offers named presets (audience-wall and rear-wall segments, left/centre/right of the legal span,
  mirrored red/blue) plus free x/y/heading entry, and validates: inside own columns, touching wall,
  outside loading zone, outside flower volumes, inside 18 in cube.
- Note from match flow: robots start contacting 4 pre-load POLLEN; alliance walls are the audience
  wall (red side) and rear wall (blue side) per the field layout — confirm against the field
  diagram images before hard-coding.

### Robot model

- Confirmed by the user: we run the **mecanum** StarterBot, goBILDA `3200-2627-0004`
  (Sketchfab "3200-2627-0004 Starter Bot", 34,492,948 faces — unusable in a browser).
- Official STEP downloaded to `%TEMP%\gobilda_cad\x\3200-2627-0004.step` (419,530,591 bytes).
  There is **no CAD converter on this machine** (no node, no python, no Blender, no assimp).
- Decision: **procedural Three.js model** to StarterBot proportions: Strafer chassis, 4 mecanum
  wheels with visible rollers, GripForce Gecko intake, launcher flywheel + windmill feeder,
  control hub, battery, flower-intake servo arm. Colour-code mechanisms so telemetry animates them
  (wheel spin from drive power, intake spin, launcher wheel speed, windmill rotation, servo angle).
- Field is procedural too (boxes/planes from manual dimensions), so no 35 MB STEP dependency.

### Assets already fetched (temp, not in repo)

| Asset | Path | Notes |
|---|---|---|
| BIOBUZZ manual HTML (TU13) | `%TEMP%\biobuzz_cm.html` | text + `…_files/imageNNN.png/jpg` refs |
| Field CAD STEP | `%TEMP%\field_cad\field-cad-step.step` | 35,206,208 bytes, from `…/field/field-cad-step` |
| StarterBot STEP | `%TEMP%\gobilda_cad\x\3200-2627-0004.step` | 419 MB, reference only |
| Field CAD zip | `%TEMP%\field_cad.zip` | 6,607,131 bytes |

Manual image URLs are relative (`BIOBUZZ%20Competition%20Manual%20-%20TU13_files/imageNNN.*`) to
`https://ftc-resources.firstinspires.org/ftc/archive/2027/game/cm-html/`. Download the field
diagrams (Figure 9-4 columns, field isometric, scoring elements) to `docs/` or the dashboard assets
only if we need them as textures; prefer drawn geometry.

Useful links:

- Manual: <https://ftc-resources.firstinspires.org/ftc/game/manual?season=biobuzz>
- Field page: <https://ftc-resources.firstinspires.org/ftc/archive/2027/field>
- Field CAD: <https://ftc-resources.firstinspires.org/ftc/archive/2027/field/field-cad-step>
- Onshape field: <https://cad.onshape.com/documents/a355e772e3d24813de7852ee/w/f106353168f1f92100b81259/e/95d1e1e442b4138cccaf2d73>
- StarterBot (mecanum) guide: <https://gobilda.com/ftc-starterbot-with-mecanum-wheels-resource-guide-2026-2027/>

### No build step

No Node/npm on this machine. Frontend is **hand-written ES modules + CSS**, vendored into
`TeamCode/src/main/assets/web/`, served from the APK. Three.js is vendored as one module file
(download once with `Invoke-WebRequest`, commit it). No bundler, no CDN at runtime.

## Architecture

```
TeamCode/src/main/java/org/firstinspires/ftc/teamcode/web/
├── Dashboard.java          registrar entry point, path table, bootstrap, unlock token
├── DashboardState.java     volatile snapshot: telemetry, health, pose, gamepad, auto timeline
├── SettingsRegistry.java   reflection over StaticData -> descriptors (label, unit, min, max, default, risky)
├── SettingsApply.java      validated apply queue, drained on the OpMode thread, persists via StaticData
├── Profiles.java           named layout/tuning profiles on the hub (/sdcard/FIRST/biobuzz/dashboard/)
├── Recorder.java           ring buffer of samples, JSON/CSV export
├── Json.java               tiny writer/parser (no gson dependency in TeamCode)
└── handlers/               one small class per endpoint group

TeamCode/src/main/assets/web/
├── index.html
├── app/                    ES modules: api, store, router, widgets, field3d, robot3d, palette, charts
├── styles/                 Linear-like theme (dark, hairlines, dense type, keyboard-first)
└── vendor/three.module.js
```

### HTTP API (all under `/dashboard`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/dashboard/` | app shell (`index.html`) |
| GET | `/dashboard/app/*`, `/dashboard/styles/*`, `/dashboard/vendor/*` | static assets (each path registered explicitly) |
| GET | `/dashboard/api/state` | full snapshot (telemetry, pose, health, gamepad, auto state) |
| GET | `/dashboard/api/stream` | Server-Sent Events, ~20 Hz snapshots |
| GET | `/dashboard/api/settings` | descriptors for every tunable + current values |
| POST | `/dashboard/api/settings` | `{values:{key:value}}` validated apply, persists to prefs |
| POST | `/dashboard/api/settings/reset` | reset one/all to `DEF_*` |
| POST | `/dashboard/api/unlock` | exchange the on-screen code for a write token |
| GET/POST/DELETE | `/dashboard/api/profiles` | hub-side named layout + tuning profiles |
| POST | `/dashboard/api/record/start`, `…/stop` | recorder control |
| GET | `/dashboard/api/record` | recorded samples |
| GET | `/dashboard/api/log` | recent match-log lines |

Writes are rejected unless the request carries the unlock token; the token only exists while the
dashboard is unlocked in the UI. Every write is echoed into the robot log.

### Threading rules (hard requirements)

- The OpMode loop thread only **writes** a `DashboardState` snapshot: plain field assignments on a
  mutable object, no locks, no allocation in the hot path.
- The web server thread only **reads** it and serialises JSON.
- **No hardware calls from web threads.** Setting changes are queued and applied by
  `SettingsApply.drain()` at the top of the OpMode loop.
- Never block the OpMode thread on HTTP, file I/O or profile saves.

### Safety rules (robot code)

- All hardware access stays null-guarded (`Hardware.optional(...)`); the dashboard must work on the
  partial test bot and simply report missing devices.
- No new motor/servo writes from the dashboard beyond applying `StaticData` tunables that existing
  code already reads.
- No OpMode start/stop, no drive control, no autonomous triggers from the browser.
- Dashboard defaults to locked; risky settings (launcher speed, drive scale, windmill power,
  launcher PID) need an explicit confirm.

## Milestones

### 0. Spike — confirm 8080 works (do first) — DONE
- [x] `web/Dashboard.java` with `@WebHandlerRegistrar public static void register(Context, WebHandlerManager)`
      registering `/dashboard`, `/dashboard/`, `/dashboard/api/ping` and every `assets/web/**` file.
- [x] Verified on hub (app restarted): log `BioBuzzDashboard: dashboard registered at /dashboard/ (5 files)`,
      `GET /dashboard/api/ping` → 200 `{"ok":true,"robot":"BioBuzz",...}`, `/dashboard/` 200, assets 200
      with correct MIME types. SDK server on `:8080` already running (`netstat` shows 8080 + 8081 SDK).
      No fallback server needed.
- [x] Still to re-check after OpModes are wired: server survives init/start/stop.
- Decision recorded: use the SDK `CoreRobotWebServer` via `@WebHandlerRegistrar`; exact-path
  registration from `WebAssets.list()`; `Json` is a tiny in-repo writer/parser.

### 1. Java telemetry core
- [ ] `DashboardState`: pose (x, y, heading, Pinpoint frame), drivetrain powers, launcher
      velocity/target/PID, intake, windmill, flower servo, battery voltage, loop time, OpMode
      name/state, hardware presence map, gamepad snapshot, auto state + waypoints.
- [ ] Publish from teleop (`BioBuzzStarterbotTeleopMecanum.loop()`) and `FullAutoMain`.
- [ ] Auto timeline events (`path`, `shoot`, `intake`, `idle`) + waypoint list from the path defs.
- [ ] Health evaluation: missing hardware, low battery, launcher not reaching target, stale loop,
      no OpMode running.

### 2. Settings registry
- [ ] Reflection over `StaticData` public static fields → descriptor: key, label, unit, min, max,
      default, category, risky, step.
- [ ] Validate + apply on the OpMode thread; persist with `StaticData.saveTuning`.
- [ ] Unit tests: every public static tunable has a descriptor; clamping; unknown key rejected;
      reset-to-default; JSON escaping.

### 3. Frontend shell
- [ ] Router + tabs: Overview, Tuning, Field, Recorder, Logs, Settings.
- [ ] Design tokens (Linear-like: dark, hairline borders, dense tables, focus rings).
- [ ] Store on SSE with reconnect + connection/latency indicator.
- [ ] Widgets: numeric tile, gauge, sparkline, multi-series chart, bar meter, status pill, table.

### 4. Field view
- [ ] Field geometry from manual dimensions: walls, tiles, columns A–F, HIVE/CELLS, FLOWERS,
      GARDEN, LOADING ZONE, alliance colours.
- [ ] Procedural StarterBot model with animated mechanisms.
- [ ] Live pose, heading, trail, ghost of the previous run.
- [ ] Starting-position presets (legal wall spans) + free pose entry with G304 validation.
- [ ] 2D top-down toggle, orbit/pan/zoom, camera presets (follow, overhead, driver).

### 5. Tuning UI
- [ ] Grouped settings, search, units, min/max sliders + numeric entry, defaults shown.
- [ ] Unlock gate, confirm for risky values, reset per-setting and per-group.
- [ ] Before/after diff list, save-to-hub action.

### 6. Recorder + replay
- [ ] Ring buffer in Java (configurable length), start/stop from UI, JSON/CSV download.
- [ ] Replay: timeline scrubber, speed control, pose on the 3D field, charts synced to the cursor.

### 7. Extras
- [ ] Alerts panel + toasts.
- [ ] Gamepad visualizer (SVG controller, live sticks/triggers/buttons).
- [ ] Auto timeline + waypoints panel.
- [ ] Command palette (Ctrl/Cmd-K) and hotkeys (`1..6` tabs, `L` lock, `R` record, `F` field).
- [ ] Layout editor: add/remove/resize widgets, named layouts (browser + hub).

### 8. Finish
- [ ] Unit tests for new Java (registry, recorder, profiles, JSON, health rules).
- [ ] Docs: `AGENTS.md`, `README.md`, `docs/ARCHITECTURE.md`, new `docs/DASHBOARD.md`, skills,
      `logs.md` entry per commit.
- [ ] Full build + all tests, deploy to the hub, click through every tab, verify on the robot.
- [ ] Review with the user, then merge to `master` (no force-push).

## Verification checklist

- [ ] `:TeamCode:compileDebugJavaWithJavac`, `:TeamCode:testDebugUnitTest`, `:TeamCode:assembleDebug`.
- [ ] Dashboard reachable at `http://192.168.43.1:8080/dashboard/` and over `adb forward`.
- [ ] Telemetry ≥10 Hz with an OpMode running; no OpMode = idle state, no crash.
- [ ] Editing a setting changes robot behaviour and survives an app restart (prefs).
- [ ] Reset restores `DEF_*`; lock blocks writes.
- [ ] Recorder start/stop/export/replay round-trips.
- [ ] No ports other than 8080 opened by our code.
- [ ] Robot still runs on the partial test bot (missing hardware tolerated).

## Repo rules that apply to this work (from `AGENTS.md`)

- Only `TeamCode/` is ours; never edit `FtcRobotController/`.
- Tunables live in `StaticData` as `public static` fields with `DEF_*` defaults, range guards and a
  prefs restore/save path. New tunables must be added to `restoreTuning`, `saveTuning`,
  `tuningSnapshot` (and now the settings registry).
- Every device lookup uses `Hardware.optional(...)`; null-guard all uses.
- Match existing style, small diffs, beginner-readable code, sparse comments, no AI attribution.
- `logs.md` gets an entry for **every** commit (what changed, why, what was verified, hash).
- Build + unit tests must pass before a commit. Commit and push at each verified checkpoint.
- Ask the user (question tool) before changing major robot behaviour.

## Open questions / risks

- SDK web server availability while an OpMode runs (Milestone 0 decides; fallback = own NanoHTTPD).
- Exact path matching means the asset list must be enumerated at runtime — confirm `AssetManager`
  recursion works from the registrar's context.
- Pinpoint pose frame vs. field frame: the map must use the same origin/units as
  `StaticData.currentPose` and the Pedro start poses; confirm sign conventions before drawing.
- Field element coordinates (HIVE, FLOWERS, GARDEN, LOADING ZONE) still need to be measured from
  the manual figures / field CAD; the map is only as good as those numbers.
- Laptop performance with the 3D field + 20 Hz charts (measure, then throttle updates).
- Hub profile storage path: `/sdcard/FIRST/biobuzz/dashboard/` (app can write under `/sdcard/FIRST`).
