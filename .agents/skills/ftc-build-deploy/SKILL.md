---
name: FTC Build and Deploy
description: Build, test, and deploy this FTC Android project on Windows (Gradle, JAVA_HOME, adb, Driver Station). Use when compiling, running unit tests, packaging the APK, or troubleshooting a build/deploy failure.
---

# FTC Build, Test, Deploy

Project: Android Studio FTC SDK app. Modules: `FtcRobotController` (SDK, do not edit) and
`TeamCode` (our robot code). Gradle 9.1.0, AGP 8.13.2, `compileSdk 34`, `minSdk 24`, `targetSdk 28`.

## Fastest path: the `gradle` tool

The workspace plugin registers a `gradle` tool that resolves `JAVA_HOME` (Android Studio JBR)
automatically and returns the output tail + exit code. Call it from Code Mode:

```js
await tools.gradle({ task: ":TeamCode:compileDebugJavaWithJavac" })
await tools.gradle({ task: ":TeamCode:testDebugUnitTest" })
await tools.gradle({ task: ":TeamCode:testDebugUnitTest", args: ["--tests=org.firstinspires.ftc.teamcode.MecanumDriveMathTest"] })
await tools.gradle({ task: ":TeamCode:assembleDebug" })
```

Task names must match `[A-Za-z0-9_:.-]+`; args must be plain flags/values.

Run **one Gradle build at a time**. Two concurrent invocations fail in the same project
(`:FtcRobotController:generateDebugBuildConfig`). `gradle.properties` enables parallel tasks,
build caching, file-system watching and the Gradle configuration cache, so repeat builds reuse
the configuration phase (no-op test/assemble ~3 s). If a task ever fails with a
configuration-cache error, rerun once with `--no-configuration-cache` to confirm, then fix the task.

## Manual path (PowerShell)

`java` is **not** on PATH. Android Studio's JBR is at
`C:\Program Files\Android\Android Studio\jbr`.

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
.\gradlew.bat :TeamCode:compileDebugJavaWithJavac --console=plain   # ~35 s warm
.\gradlew.bat :TeamCode:testDebugUnitTest --console=plain
.\gradlew.bat :TeamCode:assembleDebug --console=plain
```

Useful extras: `--stacktrace`, `--info`, `:TeamCode:tasks --all`, `--refresh-dependencies`.

Artifacts:
- APK: `TeamCode/build/outputs/apk/debug/TeamCode-debug.apk`
- Unit test report: `TeamCode/build/reports/tests/testDebugUnitTest/index.html`
- JUnit XML (machine-readable): `TeamCode/build/test-results/testDebugUnitTest/*.xml`
- Manifest merge report: `TeamCode/build/outputs/logs/manifest-merger-debug-report.txt`

## Deploy to the robot

Two Android Studio run configs:

- **`TeamCode`** — full app build + install. Runs `removeSlothRemote` first.
- **`Sloth Load`** — fast hot reload of `org.firstinspires.ftc.teamcode` classes
  (`:TeamCode:deploySloth`, defined in `.run/Sloth Load.run.xml`). Use after one full `TeamCode`
  install. Dependency or library changes still need a full install.

Preferred: Android Studio **Run ▶** (selects module `TeamCode`, builds + installs over ADB/Wi-Fi).

CLI alternative:

```powershell
$env:ANDROID_HOME = "C:\Users\2038162\AppData\Local\Android\Sdk"
& "$env:ANDROID_HOME\platform-tools\adb.exe" devices
& "$env:ANDROID_HOME\platform-tools\adb.exe" install -r TeamCode\build\outputs\apk\debug\TeamCode-debug.apk
& "$env:ANDROID_HOME\platform-tools\adb.exe" logcat -s "BioBuzz" "RobotCore" "AndroidRuntime"
```

- The APK installs as `com.qualcomm.ftcrobotcontroller`. Existing app data (including the
  `SharedPreferences("biobuzz")` tuning) survives `install -r`; uninstalling wipes tuned values.
- **Always ask the team before deploying** — a robot on the field may be mid-match.
- After deploy: INIT the OpMode and watch `logcat`/Driver Station telemetry before pressing START.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `JAVA_HOME is not set and no 'java' command could be found` | Set `JAVA_HOME` to Android Studio's `jbr`, or use the `gradle` tool. |
| `SDK location not found` | `local.properties` missing/incorrect (`sdk.dir=...`). It is git-ignored and machine-specific; recreate it, never commit it. |
| `Could not resolve com.pedropathing:*` / `com.bylazar:*` | Needed Maven repos are in `build.dependencies.gradle` and `TeamCode/build.gradle` (`maven.pedropathing.com`, `mymaven.bylazar.com`, `repo.dairy.foundation`, `maven.brott.dev`). Check network/VPN, then `--refresh-dependencies`. |
| `generateDebugBuildConfig FAILED` during a parallel build | Another Gradle build is running in this folder. Wait for it, then rerun. |
| Sloth `@TeleOp` not picked up | Sloth 0.3.2 loaded via `dev.frozenmilk.sinister.sloth.load`; classes need Sloth annotations, not plain FTC ones. |
| Gradle daemon weirdness / stale outputs | `.\gradlew.bat --stop`, then rebuild; last resort `.\gradlew.bat clean` (slow: recompiles everything). |
| `adb devices` empty but Windows shows `Control Hub` / `ADB Interface` | Stale `adb.exe` server (check `Get-Process adb` start times). Kill all `adb` processes, then `adb start-server`; device appears. |
| Sloth crash `ClassNotFoundException: <uuid>.mtpmgr.tmp` on OpMode start | Stale MTP temp files on `/sdcard/FIRST`. Remove `/sdcard/FIRST/**/*.mtpmgr.tmp`, run `:TeamCode:removeSlothRemote`, reinstall the APK. |
| OpMode missing on Driver Station | Missing/`@Disabled` annotation, class not in `TeamCode`, wrong module installed, or the robot app wasn't restarted. |
| `source value 8 is obsolete` warnings | Expected — SDK compiles at Java 8 source level on JDK 21. Harmless. |
| Unit test fails only in CI-like shell | PowerShell treats stderr as errors; rely on the `BUILD SUCCESSFUL/FAILED` line and the JUnit XML, not the shell exit code. |

## Verification contract

Before saying "done":

1. `:TeamCode:compileDebugJavaWithJavac` → `BUILD SUCCESSFUL`.
2. `:TeamCode:testDebugUnitTest` → `BUILD SUCCESSFUL`, 0 failures (16 tests as of this writing).
3. `git status` shows only intended files (no `build/`, `.gradle/`, `local.properties`).
