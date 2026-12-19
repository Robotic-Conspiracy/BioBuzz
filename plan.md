# Web Dashboard — Working Plan (branch `web-dashboard`)

> **Resume protocol for any AI:** read this whole file first. It is the single source of truth
> for what exists, what is verified, what is next, and every non-obvious fact learned so far.
> Update this file **every ~5 minutes** (and at every checkpoint) with what changed, what was
> verified, exact commands, and the next concrete step. Commit + push `plan.md` each update so
> work survives a usage-limit cut. Keep entries concrete: file paths, symbols, test names,
> command outputs, gotchas.

## Session facts

| Fact | Value |
|---|---|
| Repo root | `C:\Users\2038162\Desktop\robot\BioBuzz` |
| Branch | `web-dashboard` (pushed, tracks `origin/web-dashboard`; PR link printed by GitHub) |
| Base | `master` @ `0b4c8d6`; branch started after `3753073` removed old dashboards |
| Do NOT merge | until the dashboard is complete, on the hub, and reviewed by user |
| Hub | `adb` serial `9e805a5cd64381c7`, Control Hub v1.0 (`rk3328_box`) |
| adb | `$env:LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe` |
| JDK | `C:\Program Files\Android\Android Studio\jbr` (not on PATH) |
| Build | Gradle task tool `tools.gradle({task:...})` or `.\gradlew.bat ...` with `JAVA_HOME`; one Gradle run at a time |
| APK | `TeamCode/build/outputs/apk/debug/TeamCode-debug.apk` |
| App id | `com.qualcomm.ftcrobotcontroller` |
| Robot WiFi | hub AP `192.168.43.1` (DNS on 192.168.43.1:53 confirms AP); web server on `:8080` |
| Bench web test | `adb forward tcp:8080 tcp:8080` then `http://127.0.0.1:8080/dashboard/...` |
| Web server | SDK `CoreRobotWebServer` (NanoHTTPD) already runs on `:8080`; `:8081` is SDK programming mode |
| Git identity | Luke Evanson / `156948079+GoatTech-42@users.noreply.github.com` |
| Style | Caveman voice in chat; code/comments normal; no AI attribution |

## Current state (top of tree)

### Verified working on hub (latest deployed build = checkpoint `dashboard telemetry...`)

- `@WebHandlerRegistrar` is discovered by the SDK **and** Sloth. Log line on hub:
  `I/BioBuzzDashboard: dashboard registered at /dashboard/ (5 files)` at app start.
  The method signature must be
  `public static void register(android.content.Context, com.qualcomm.robotcore.util.WebHandlerManager)`
  (SDK annotation `org.firstinspires.ftc.ftccommon.external.WebHandlerRegistrar`; see the
  `AnnotatedHooksClassFilter` + `WebHandlerRegistrar.java` Javadoc in the FtcCommon sources jar).
- `GET /dashboard/api/ping` → 200 `{"ok":true,"robot":"BioBuzz","time":...}`
- `GET /dashboard/` and `/dashboard` → 200 `index.html`; assets `/dashboard/app/*.js`,
  `/dashboard/styles/*.css` → 200 with correct MIME (`text/javascript`, `text/css`).
- `netstat -ltn` on hub shows only `:53` DNS, `:8080`, `:8081`, adb `:5555` (+ fe80 DNS). No
  other ports opened by our code.
- Re-verify after the API wiring build is installed (not yet reinstalled since `Api` added):
  `/dashboard/api/state`, `/dashboard/api/settings`, `/dashboard/api/unlock`, `/record`, `/profiles`.

### Repo files added on this branch

| File | What it does |
|---|---|
| `plan.md` | this file |
| `TeamCode/.../web/Dashboard.java` | `@WebHandlerRegistrar` entry; reads `index.html`, registers `/dashboard`, `/dashboard/`, `/dashboard/api/ping`, calls `Api.init(app)` + `Api.register(manager)`, then registers every `assets/web/**` file at `/dashboard/<relpath>` with `Cache-Control: no-store`; helpers `registerApi(manager, path, ApiHandler)` returns 200 `application/json`, catches `RuntimeException` → 500 `{"error":...}` |
| `TeamCode/.../web/WebAssets.java` | recursively lists `assets/web`, reads asset bytes, MIME map (html/js/css/json/svg/png/jpg/webp/ico/woff2/woff/ttf); `WebAssets.list()` sorted |
| `TeamCode/.../web/Json.java` | tiny JSON writer (`Json.object()`, `put(String/String|double|int|long|boolean)`, `putRaw(key, rawJson)`, `putNull`, `escape`, `finite`) + recursive parser (`parse`, `parseObject`) returning Map/List/String/Double/Boolean/null. `finite()` strips NaN/Inf to 0 and rounds to 3 decimals; whole numbers printed as integers |
| `TeamCode/.../web/DashboardState.java` | singleton `DashboardState.INSTANCE`; volatile telemetry/session/auto/gamepad fields; pose + trail ring buffer `TRAIL_MAX=900` (x,y,headingDeg,t); auto events ring `EVENT_MAX=200`; methods `begin(name, kind)`, `end()`, `tick()`, `publishPose(x,y,headingDeg)`, `clearTrail()`, `event(text)`, `autoStatus(path,state,ready)`, `trailJson(out)`, `eventsJson(out)` |
| `TeamCode/.../web/Settings.java` | 16 tunable descriptors (`DEFS`) with key/label/category/unit/min/max/step/risky/integer; defaults read reflectively from `StaticData.DEF_<KEY>`; `value(key)`, `queue(Map)` validates unknown/non-number/range (returns error or null; rounds integers), `drain()` applies pending on OpMode thread via reflection and saves `StaticData.saveTuning(prefs("biobuzz"))`, `toJson(includeDescriptors)`, `tunableFields()` (public static non-final double/int fields of StaticData — used by coverage test) |
| `TeamCode/.../web/Api.java` | registers `/state`, `/settings` (GET list; POST `{token, values}` apply → returns `{ok, settings:[...]}`), `/settings/reset` (`{token, key?}` → reset one/all to default), `/unlock` (`{code:"biobuzz"}` → token), `/lock`, `/record/start`, `/record/stop`, `/record`, `/profiles` (GET list / POST `{token,name,data}` / DELETE `{token,id}`). `stateJson()` builds the full snapshot. `authorized(body)` compares body token with in-memory `writeToken`; empty token = locked. `body(session)` parses NanoHTTPD `parseBody` `postData` (with content-length fallback). `appContext()` used by Profiles |
| `TeamCode/.../web/Recorder.java` | 18000-sample ring arrays (t,x,y,heading,launcherVel,launcherTarget,batteryV,lf,rf,lb,rb,intake,windmill); `start/stop/isRecording/count`; `sample()` cheap no-op unless recording; `toJson()` emits `keys` + `samples` as arrays |
| `TeamCode/.../web/Profiles.java` | hub storage `files/dashboard/profiles/<slug>-<hash>.json`; `list()` returns `{"profiles":[{"id","data"}]}` sorted; `save(body)` requires name+data, re-serializes via tiny writer; `delete(body)` by id; `idOf(name)` slug `[a-z0-9_-]` max 48 + lowercase hashCode hex |
| `TeamCode/src/main/assets/web/index.html` | placeholder page (title `BioBuzz Dashboard`, links `/dashboard/styles/app.css`, module `/dashboard/app/main.js`) |
| `TeamCode/src/main/assets/web/styles/app.css` | placeholder dark tokens (`--bg #0b0c0e`, `--panel #141518`, `--line #24262b`, `--text #e8e9ec`, `--muted #8b8f98`, `--accent #6e8bff`) |
| `TeamCode/src/main/assets/web/app/main.js` | placeholder: fetch `/dashboard/api/ping`, show online/offline |
| `TeamCode/src/test/java/.../DashboardRegistryTest.java` | 7 tests: `everyTunableHasADescriptor`, `descriptorsStayInsideStaticDataRange`, `queueRejectsUnknownKeyAndOutOfRange`, `queueAppliesValidChangeAndRestores`, `settingsJsonHasEveryKeyAndCurrentValue`, `recorderRoundTripAndCsvShape`, `jsonEscapesAndParsesNested` |

### Robot code edits on this branch

- `BioBuzzStarterbotTeleopMecanum.java`: imports `web.DashboardState`, `web.Recorder`,
  `web.Settings`; `start()` calls `DashboardState.begin("Mec BioBuzz StarterBot Teleop","teleop")`
  and fills `missingHardware` (names of null devices); `loop()` starts with `Settings.drain()`,
  ends by writing all telemetry/gamepad fields into `DashboardState` + `Recorder.sample()`;
  `stop()` calls `DashboardState.INSTANCE.end()`.
- `FullAutoMain.java`: imports `web.*`; `init()` sets `state.missingHardware`, `autoStatus("", "init", ready)`;
  `start()` begins state `"auto"`, sets `autoStartAtMs`, clears trail, publishes start pose
  (heading via `Math.toDegrees`); `loop()` starts with `Settings.drain()`, ticks dash, if not ready
  `autoStatus("", "disabled", false)` + return; else publishes `autoStatus(currentPath.name(), state.name(), true)`,
  after delay publishes follower pose, launcher/feeder/intake/servo/pid fields, `Recorder.sample()`;
  `stop()` ends state; `followOnce()` emits event `"follow <path>"`.
- `idk.java`, `StaticData.java`, `pedro/Constants.java`: unchanged on this branch so far.

### Facts about the robot code that matter to the dashboard

- `StaticData` tunables (all public static, non-final; registry covers all 16):
  `P,D,I,F` (double), `LAUNCHER_TARGET_VELOCITY`, `LAUNCHER_REVERSE_VELOCITY`,
  `LAUNCHER_TARGET_TOLERANCE` (int), `WINDMILL_POWER` (double), `AUTO_SHOOT_VELOCITY`,
  `AUTO_SHOOT_TOLERANCE` (int), `AUTO_WINDMILL_POWER`, `AUTO_SHOOT_TIME_S`, `AUTO_INTAKE_TIME_S`,
  `AUTO_START_DELAY_S`, `DRIVE_POWER_SCALE`, `DRIVE_DEADZONE` (double).
  Ranges in `Settings` mirror `StaticData.restoreTuning` guards (P 0..2000, I/D 0..100,
  F -100..100, launcher target 1..6000, reverse -6000..6000, tolerance 0..500, windmill -1..1,
  drive scale 0..1, deadzone 0..0.9, auto shoot speed 1..6000, auto tolerance 0..500,
  auto windmill -1..1, auto times 0..30).
  **If you add a `StaticData` tunable you must add a `Settings.Def` entry** (test enforces).
- `StaticData.currentPose` is written by auto only. `pedro/Constants.java` builds the Follower
  from `StaticData` names/directions; `Constants.create()` returns null when hardware missing.
- `Blue/FullAuto.java` uses `PoseFactory.degrees()` and poses like start `(132.2564, 107.9911, 180°)`,
  shoot `(83.5, 129, 90°)`, flower `(124.6754, 90.0854, 0°)`. `Pose.heading()` is **radians**
  internally (factory converts), so dashboard publishes `Math.toDegrees(pose.heading())`.
  **Frame:** Pedro/field inches, origin at a corner, blue wall at high X (~144), red at X~0.
  Confirm with real Pinpoint telemetry when the hub has a battery/Pinpoint.
- Teleop has no Pinpoint/Pose publish (poseValid stays false unless auto ran). Overview must
  handle `pose.valid == false` ("no pose yet — run autonomous or check Pinpoint").
- `FullAutoMain` waits `AUTO_START_DELAY_S` (10 s) after START before moving; auto states enum
  `Intaking/Shooting/Moving/Idle`; path enum order `StartToShootPath, ShootToFlowerPath1,
  FlowerToShootPath1, ShootToFlowerPath2, FlowerToShootPath2, ShootToPark, Done`.
- Sloth is installed (hot reload). Stale `/sdcard/FIRST/**/*.mtpmgr.tmp` files crash OpMode start
  (`ClassNotFoundException: <uuid>.mtpmgr.tmp`) — delete before reinstall if seen; run
  `:TeamCode:removeSlothRemote` if Sloth stage misbehaves.

## Decisions (user answers — do not re-ask)

| Topic | Decision |
|---|---|
| Control | Telemetry + live tuning. **No** OpMode start/stop or drive control from browser |
| Layouts | Named profiles saved in browser **and** on hub (`/dashboard/api/profiles`) |
| Field | Full 3D field + 3D StarterBot, with 2D top-down toggle |
| Extras picked | Match recorder + replay (with starting-position selection), alerts/health, gamepad visualizer, command palette + hotkeys, auto timeline + waypoints, fixed tabs |
| Safety | Start locked; unlock code `biobuzz` gets a token; confirm risky changes; reset-to-default per key and all |
| Robot | goBILDA **FTC StarterBot with Mecanum Wheels 2026-2027**, part `3200-2627-0004` |

User follow-ups:
- Record/replay must let the user choose where the robot starts on the field so pose maps
  correctly to the drawn field (Pedro localizes relative to the start pose). Provide all legal
  starting positions from the BIOBUZZ manual + free pose entry + validation.
- Update `plan.md` every ~5 minutes with full detail and commit+push it as a usage-limit backup.

## Research notes (keep, expensive to redo)

### Web server

- `CoreRobotWebServer` (module `RobotServer`) is a NanoHTTPD with `DEFAULT_PORT = 8080`; created in
  `FtcRobotControllerService.onCreate`, started with network connection, stopped on destroy.
- `RobotWebHandlerManager.serve` does **exact `handlerMap.get(uri)`** then falls back to SDK
  `serveAsset`. No wildcard/prefix — enumerate files (`WebAssets.list`) and register each.
  Hands off to observers (`WebObserver`), then handler. No built-in auth.
- Response helpers available on `fi.iki.elonen.NanoHTTPD`:
  `newFixedLengthResponse(IStatus, mime, String|InputStream, long)`,
  `newChunkedResponse(IStatus, mime, InputStream)`. `Response.addHeader`, `setChunkedTransfer`,
  `setData`, `setMimeType`, `setGzipEncoding`. Status enum `Response.Status.OK / INTERNAL_ERROR /
  BAD_REQUEST / NOT_FOUND ...`.
- WebSocket alternative exists (`WebServer.getWebSocketManager()`) but **SSE/HTTP polling chosen**
  for simplicity. SSE can be added by a handler returning `newChunkedResponse` writing events
  from a `PipedInputStream`/producer thread, or the UI can poll `/state` at 10 Hz (start with
  polling/SSE decision in frontend milestone; no hardware calls from web threads ever).
- Asset dir is `TeamCode/src/main/assets/web/`; APK rebuild needed for asset changes (no hot
  reload of web assets unless we add file-based serving — optional later).

### Field + starting positions (BIOBUZZ manual TU13)

Manual HTML saved at `%TEMP%\biobuzz_cm.html` (from
`https://ftc-resources.firstinspires.org/ftc/archive/2027/game/cm-html/BIOBUZZ%20Competition%20Manual%20-%20TU13.htm`).
Field CAD STEP unzipped at `%TEMP%\field_cad\field-cad-step.step` (35,206,208 B).
StarterBot STEP (reference only, 419 MB) at `%TEMP%\gobilda_cad\x\3200-2627-0004.step`.

- Field ≈ 144 in × 144 in (365.75 cm) inside walls; TILES floor; 6 FIELD columns A–F:
  red = A,B,C; blue = D,E,F.
- Elements: POLLEN, NECTAR, HIVE/CELLS (hive tips), FLOWERS (scoring volumes), GARDEN, LOADING
  ZONE, alliance walls (audience + rear).
- **G304** legal robot setup: (A) fully contained on own alliance's side (columns A/B/C red or
  D/E/F blue); (B) not attached/entangled/suspended; (C) **touching the FIELD perimeter wall**;
  (D) not contacting or inside a FLOWER scoring volume; (E) **not in the LOADING ZONE**;
  (F) inside STARTING CONFIGURATION 18 in cube; (G) contacting exactly 4 pre-load POLLEN on own
  side; (H) motionless after INIT. Violation → match won't start / DISABLED.
- Starts are a **region along the alliance wall**, not fixed points. UI: named presets along
  legal wall segments (audience wall + rear wall, avoiding loading zone and flower volumes,
  mirrored red/blue) + free x/y/heading input + G304 validation hints.
- Manual images are at relative path `BIOBUZZ%20Competition%20Manual%20-%20TU13_files/imageNNN.*`
  under the cm-html directory. Need to download the field diagram figures (to locate HIVE,
  FLOWERS, GARDEN, LOADING ZONE, column boundaries) — TODO next research step. Record exact
  coordinates in a `field.js` data module with source comment.

### Three.js / 3D

- No Node/npm/python/Blender on this machine. Frontend = hand-written ES modules + CSS.
- Trying to fetch `three.module.min.js` from unpkg gave **403**. Options: try other CDNs
  (`cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js`, `esm.sh`, GitHub raw), or
  write our own tiny WebGL/Canvas 3D renderer. If vendoring succeeds, commit
  `assets/web/vendor/three.module.min.js` (~650 KB) and import from `/dashboard/vendor/...`.
  If all CDNs fail, build a compact custom 3D projection renderer (perspective camera, boxes,
  quads, painter's-algorithm sort) — sufficient for the boxy field + robot and much smaller.

### Assets in temp (not committed)

| Asset | Path |
|---|---|
| Manual HTML | `%TEMP%\biobuzz_cm.html` |
| Field CAD STEP | `%TEMP%\field_cad\field-cad-step.step` |
| Field CAD zip | `%TEMP%\field_cad.zip` |
| StarterBot STEP | `%TEMP%\gobilda_cad\x\3200-2627-0004.step` |
| SDK jars extracted | `%TEMP%\ftc_sdks\{FtcCommon,RobotCore,RobotServer}\classes.jar` |

## Architecture (target)

```
TeamCode/src/main/java/org/firstinspires/ftc/teamcode/web/
├── Dashboard.java      registrar, asset + API path registration
├── WebAssets.java      asset list/read/mime
├── Json.java           JSON writer/parser
├── DashboardState.java live snapshot + trail + events
├── Settings.java       tunable descriptors, queue, drain
├── Api.java            endpoints + unlock token
├── Recorder.java       loop-sampled ring buffer
└── Profiles.java       hub profile files

TeamCode/src/main/assets/web/
├── index.html
├── styles/app.css      Linear-like dark theme tokens + components
├── app/main.js         boot, router, hotkeys, palette
├── app/api.js          fetch helpers + state poll/SSE + store
├── app/widgets.js      tile, gauge, sparkline, chart, bar, pill, table renderers
├── app/field.js        field geometry data + G304 start presets + validation
├── app/field3d.js      3D field + StarterBot model, camera, trail, animation
├── app/charts.js       canvas multi-series line chart + scrubbing
├── app/recorder.js     record/replay timeline
├── app/gamepad.js      SVG gamepad visualizer
├── app/settings.js     tuning page logic
└── vendor/three...     (if download works)
```

### API reference (implemented in Java)

| Method | URL | Body / notes |
|---|---|---|
| GET | `/dashboard/api/ping` | `{ok, robot, time}` |
| GET | `/dashboard/api/state` | full snapshot: `{now, session, telemetry, auto, pose, gamepad, recording, recorded, locked, trail:[[x,y,h,t]], events:[{t,text}]}` |
| GET | `/dashboard/api/settings` | `{settings:[{key,label,category,unit,min,max,step,default,risky,integer,pending,value}]}` |
| POST | `/dashboard/api/settings` | `{token, values:{key:number}}` → `{ok, settings:[...]}` or `{ok:false,error}` |
| POST | `/dashboard/api/settings/reset` | `{token, key?}` → `{ok, settings:[...]}` |
| POST | `/dashboard/api/unlock` | `{code:"biobuzz"}` → `{ok:true, token}` (wrong code → error) |
| POST | `/dashboard/api/lock` | `{}` → `{ok:true}`, clears token |
| POST | `/dashboard/api/record/start` | `{token}` |
| POST | `/dashboard/api/record/stop` | `{token}` |
| GET | `/dashboard/api/record` | `{recording,count,durationMs,keys:[...],samples:[[t,x,y,heading,launcherVel,launcherTarget,batteryV,lf,rf,lb,rb,intake,windmill],...]}` |
| GET | `/dashboard/api/profiles` | `{profiles:[{id,data}]}` |
| POST | `/dashboard/api/profiles` | `{token, name, data}` → `{ok,id,name}` |
| POST | `/dashboard/api/profiles/delete` | `{token, id}` → `{ok}` (DELETE bodies unreadable in NanoHTTPD) |

Note: `DELETE` carries a JSON body; NanoHTTPD supports reading body for DELETE via `parseBody`
(verify on hub). If not, switch to POST `/profiles/delete`.

## Milestones / checklist

### 0. Spike — DONE
- [x] Registrar found by SDK, `/dashboard/api/ping` 200, assets 200, only 8080/8081 ports.
- [x] Fallback server not needed.

### 1. Java telemetry core — DONE (hub-verified)
- [x] `DashboardState`, teleop + auto publishing, recorder sampling, profiles.
- [x] `/dashboard/api/state` 200 on hub (777 B idle snapshot), 22 asset files registered/served.

### 2. Settings registry — DONE (7 tests pass)
- [x] 16 descriptors, validation, apply on OpMode thread, prefs save, reset, token lock.

### 3. Frontend shell — DONE
- [x] Vendored Three.js r169 from jsDelivr (unpkg 403): `assets/web/vendor/three.module.min.js` 687,458 B.
- [x] `index.html`: sidebar, top bar (opmode pill, record pill, alert pill, latency, lock button),
      `#view`, `#toasts`, shared modal `#modalRoot`, palette `#palette`.
- [x] `styles/app.css`: full Linear-style dark theme (shell, pills, cards, tiles, charts, meters,
      tiers, tuning rows, field stage, presets, gamepad SVG, recorder, modal, palette, toasts, alerts).
- [x] `app/ui.js` (`$ el clear toast fmt fmtSigned clock relTime`, shared `modal/confirmModal/
      promptModal/closeModal/initModalShell`), `app/store.js` (fetch + 10 Hz polling paused when
      hidden, store.history 600 rows, token, API helpers incl `deleteProfile` -> `/profiles/delete`),
      `app/charts.js` (LineChart, sparkline, meterRow/updateMeterRow).
- [x] `app/overview.js` (+ `WIDGETS`, hidden-widget pref) — verified in browser screenshot.
- [x] `app/fielddata.js`, `field3d.js`, `field2d.js`, `field.js`, `startpicker.js`.
- [x] `app/alerts.js`, `gamepad.js`, `gamepadPage.js`, `logs.js`, `tuning.js`, `recorder.js`,
      `settingsPage.js`, `main.js` (router, nav, hotkeys 1..7/L/R//, Ctrl-K palette, unlock modal).
- [x] Browser check on hub (adb forward): all 7 tabs mount, zero console errors; Field 3D WebGL true,
      2D map toggle, Tuning locked banner rendered.
- [x] Screenshot fixes queued in assets: dynamic-width label canvas, overview camera radius 262,
      2D map padTop/padBottom, alert pill hidden class, wallTouchTolerance 4 in.

### 4. Field view — DONE (v1 verified in browser)
- [x] 3D field + procedural StarterBot, camera presets, orbit/pan/zoom, trail, waypoints, start marker.
- [x] 2D toggle persisted in `biobuzz.dashboard.fieldMode`; start picker (`17` presets + custom +
      G304 checklist) persisted in `biobuzz.dashboard.startPose`.
- [ ] Exact element coordinates still approximate (manual figure images 403; CAD not converted).
- [ ] Verify with live pose/trail from real robot run.

### 5. Tuning UI — DONE (code; API curl-verified)
- [x] Grouped cards, search, staged draft map, dirty highlight, slider+number, risky badge, pending
      pill, reset per key, reset all confirm, locked banner + unlock CTA, apply with risky confirm.
- [x] Curl verified: wrong/right unlock code, out-of-range rejected with message, valid change read
      back 9.5, per-key reset back to 10, locked POST rejected `dashboard is locked`.

### 6. Recorder + replay — DONE (code; record start/stop curl-verified)
- [x] Start/Stop, stats, load latest, JSON/CSV download, play/pause/speed, scrub, synced charts,
      2D replay map with trail + chosen start pose, events list.
- [x] Bug fixed in Java: `DELETE /profiles` body is empty in NanoHTTPD → `POST /profiles/delete`
      endpoint; `Profiles.delete` validates slug id directly; `Profiles.write` keeps 6 decimals.
      (Needs rebuild/install/curl re-verify after this checkpoint.)

### 7. Extras — DONE (code)
- [x] Alerts/health panel + toasts + topbar alert pill (hidden when 0 after class fix).
- [x] Gamepad visualizer page + raw values + mapping notes.
- [x] Auto timeline in Overview card, waypoints on maps, Logs events table.
- [x] Command palette (tabs, lock/unlock, record, reset layout, 2D/3D toggle, all start presets),
      hotkeys `1..7`, `L`, `R`, `/`, `Esc`.
- [x] Settings: hub + browser profiles save/load/delete, layout show/hide + reset, export/import JSON,
      robot & field info + G304 validity.

### 8. Finish — IN PROGRESS
- [x] Rebuild + install after `Api.java`/`Profiles.java` fixes; `/profiles/delete` and precision
      verified on hub; hub profile files cleaned (list empty).
- [x] `docs/DASHBOARD.md` written.
- [x] Docs: `docs/DASHBOARD.md`; AGENTS.md (web section, repo map, tests, traps, resources);
      README; docs/ARCHITECTURE.md; skills (dashboard note, 23 tests); `logs.md` entries.
- [x] Final build/tests after docs (23 tests, `BUILD SUCCESSFUL`); commit `6c6b097`
      "dashboard frontend, field, recorder and docs" pushed to `origin/web-dashboard`.
- [ ] Robot run with live telemetry/gamepad/pose if robot is available; refine field element
      coordinates from manual/CAD when images are reachable.
- [ ] Review with user, merge to master (no force push).

## Exact verification commands

```powershell
# compile
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
.\gradlew.bat :TeamCode:compileDebugJavaWithJavac --console=plain
# unit tests
.\gradlew.bat :TeamCode:testDebugUnitTest --console=plain
# build + install on hub
.\gradlew.bat :TeamCode:assembleDebug --console=plain
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb install -r "TeamCode\build\outputs\apk\debug\TeamCode-debug.apk"
$adb shell am force-stop com.qualcomm.ftcrobotcontroller
$adb shell am start -n com.qualcomm.ftcrobotcontroller/org.firstinspires.ftc.robotcontroller.internal.FtcRobotControllerActivity
# test API from bench
& $adb forward tcp:8080 tcp:8080
Invoke-WebRequest http://127.0.0.1:8080/dashboard/api/ping
Invoke-WebRequest http://127.0.0.1:8080/dashboard/api/state
curl.exe -X POST http://127.0.0.1:8080/dashboard/api/unlock -H "Content-Type: application/json" -d '{\"code\":\"biobuzz\"}'
# check untouched SDK no edits, clean ports
& $adb shell "netstat -ltn 2>/dev/null | grep LISTEN"
```

## Open questions / risks

- Field element exact coordinates still approximate (manual figure images 403 from FTC resources).
- Pinpoint pose sign/zero conventions unconfirmed on real hardware; teleop does not publish pose.
- Hub app takes ~16 s from `am start` to display Activity before `:8080` answers.
- `Json.finite` rounds to 3 decimals (telemetry ok; profiles keep 6 in `Profiles.write`).
- Web assets are APK assets (rebuild + reinstall for UI changes).

## Update log (append every ~5 min)

### 2026-12-19 — checkpoint: idle, awaiting review
- No code changes since `5ed6892`; tree clean at `5ed6892`, in sync with `origin/web-dashboard`.
- Next: user review + optional robot run, then merge to `master` (no force push).
- Risks: approximate field element coords; no teleop Pinpoint pose; UI changes need APK reinstall.

### 2026-12-17 — checkpoint: all dashboard work committed
- `6c6b097` pushed to `origin/web-dashboard`: frontend assets + vendored Three.js, `Api.java`/
  `Profiles.java` fixes, docs (`DASHBOARD.md`, `AGENTS.md`, `README.md`, `ARCHITECTURE.md`,
  skills), `logs.md` entries, `plan.md`.
- Verified after docs: `:TeamCode:testDebugUnitTest` `BUILD SUCCESSFUL` (23 tests, 0 failures);
  hub install + curl + all-tab browser checks done before commit.
- Working tree clean. Waiting on user review / optional robot run before merge to `master`.
- Risks unchanged: approximate field element coordinates; teleop publishes no Pinpoint pose;
  UI assets require APK rebuild/reinstall.

### 2026-12-17 — checkpoint: docs done, ready to commit
- Updated `AGENTS.md` (web section, repo map, 23 tests, dashboard traps, resources), `README.md`
  (web dashboard + tuning section, repo map), `docs/ARCHITECTURE.md` (dashboard threading,
  web dashboard section), skills (`ftc-robot-code` dashboard note, `ftc-build-deploy` 23 tests).
- Added `logs.md` entries for all dashboard commits (`f403465`, `fc15f43`, `4f63c49`, `76b64ba`)
  plus current frontend/fix/docs commit.
- Next: verify build+tests, commit all, push; robot run if available; user review; merge to master.

### 2026-12-17 — checkpoint: fixes rebuilt + verified; docs started
- Rebuilt (`testDebugUnitTest` + `assembleDebug` pass), installed on hub, waited 22 s, ping 200,
  log `dashboard registered at /dashboard/ (22 files)`.
- Curl re-test: `/profiles/delete` deletes `test-profile-b81b`, `smoke-test-f8a3`,
  `precision-test-1ef4` (`{"ok":true}`, list empty each time); profile round-trip keeps
  `x:132.2564, y:107.9911` exactly; lock afterwards.
- Browser re-test after reinstall: Field 3D labels no longer clipped, overview camera framing
  good; 2D map padded clear of overlay/HUD. Topbar alert pill hidden at 0 alerts. Unlock modal:
  wrong/right flow works (`Locked` → `Unlocked`, token stored, lock banner disappears, 16 tuning
  rows enabled), `Ctrl+K` palette opens with 28 items, Lock button returns to `Locked`.
- Wrote `docs/DASHBOARD.md` (usage, tabs, lock/code, tuning safety, recorder, field frame/G304,
  API table, threading rules, file map, dev/deploy, limits).
- Remaining for finish: AGENTS.md/README/ARCHITECTURE/skills mentions, logs.md entries for all
  dashboard commits, commit + push, plan final polish, optional robot-run test with live telemetry.

### 2026-12-17 — checkpoint: frontend complete + hub browser test
- Completed `startpicker.js`, `field.js`, `field3d.js`, `field2d.js`, `tuning.js`, `recorder.js`,
  `logs.js`, `gamepadPage.js`, `settingsPage.js`, `main.js`; built + installed on hub.
- Log: `I/BioBuzzDashboard: dashboard registered at /dashboard/ (22 files)`; ping/state/settings/
  assets all 200 over adb forward. In-app browser: 7 tabs mount, zero console errors; Field 3D
  WebGL true, 2D map, Tuning locked view screenshots reviewed.
- Curl: unlock wrong/right, range reject, valid change 9.5 readback, reset to 10, profile save/list,
  record start/stop, lock rejects edits — all pass.
- Found: DELETE body unreadable → added `POST /profiles/delete`; `Profiles.delete` slug bug fixed;
  profile number precision raised to 6 decimals (uncommitted until rebuild+re-verify).
- Screenshot fixes queued in assets: dynamic label width, overview camera radius 262, 2D padding,
  alert pill hidden class, wall tolerance 4 in.
- Uncommitted at checkpoint: frontend assets + `Api.java`/`Profiles.java`. This commit: `plan.md` only.
- Next: rebuild, install, re-verify delete/UI, clean hub test profiles, commit all + `logs.md`, docs.

### 2026-12-17 — checkpoint: Java core
- Implemented & compiled `DashboardState`, `Settings`, `Api`, `Recorder`, `Profiles`, wired
  teleop + `FullAutoMain`. Tests: `DashboardRegistryTest` 7 pass (`BUILD SUCCESSFUL in 9s`).
- Branch commits: `f403465 add web dashboard plan`, `fc15f43 dashboard web server skeleton on
  port 8080`, next commit `dashboard telemetry, settings registry, recorder and profiles`.
- Next: frontend shell + three.js vendoring attempt, then field research/images.
